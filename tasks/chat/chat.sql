-- Chat entre estabelecimento e cliente + exigir conta para finalizar o pedido. Ver tasks/chat/chat-resumo.md.
-- Rodar à mão no SQL Editor do Supabase ANTES de publicar o código. Pode rodar de novo.
-- Sem ele: o chat não aparece, a conta não é exigida, e salvar uma dessas duas opções nas Configurações dá erro.

begin;

-- Configurações > Atendimento ao cliente. Tudo desligado até o dono ativar.
alter table public.menus add column if not exists chat_enabled boolean not null default false;
alter table public.menus add column if not exists require_account boolean not null default false;
-- Conta > Equipe: logins de caixa também leem e respondem o chat
alter table public.menus add column if not exists cashier_chat_enabled boolean not null default false;

-- Uma conversa por cliente em cada cardápio. Some junto com a conta do cliente ou com o cardápio.
create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  menu_id uuid not null references public.menus (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  customer_name text,
  last_message_at timestamptz not null default now(),
  store_unread integer not null default 0,
  customer_unread integer not null default 0,
  unique (menu_id, customer_id)
);

create index if not exists chat_conversations_customer_idx on public.chat_conversations (customer_id);
create index if not exists chat_conversations_last_message_idx on public.chat_conversations (last_message_at);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  sender text not null check (sender in ('customer', 'store')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_conversation_idx on public.chat_messages (conversation_id, id);

-- Quem fala pelo estabelecimento: o dono e, com a opção ligada, os logins de caixa.
-- staff_menu_id() já exige o Business do dono e a tela do caixa ativada.
create or replace function public.chat_is_store(p_menu_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from menus m
     where m.id = p_menu_id
       and (m.owner_id = auth.uid()
            or (m.cashier_chat_enabled
                and m.id = staff_menu_id()
                and exists (select 1 from menu_staff s
                             where s.user_id = auth.uid() and s.menu_id = m.id and s.role = 'caixa')))
  )
$$;

revoke execute on function public.chat_is_store(uuid) from public, anon;
grant execute on function public.chat_is_store(uuid) to authenticated;

-- Leitura: só o cliente da conversa e o estabelecimento (chat_is_store), com o chat ligado e dentro dos 7 dias.
-- Ninguém grava direto: só pelas funções abaixo.
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_conversations, public.chat_messages from anon, authenticated;
grant select on public.chat_conversations, public.chat_messages to authenticated;

drop policy if exists chat_conversations_select on public.chat_conversations;
create policy chat_conversations_select on public.chat_conversations
  for select to authenticated
  using (
    last_message_at > now() - interval '7 days'
    and exists (select 1 from public.menus m where m.id = chat_conversations.menu_id and m.chat_enabled)
    and (customer_id = auth.uid() or public.chat_is_store(menu_id))
  );

-- a consulta abaixo já passa pela policy de chat_conversations
drop policy if exists chat_messages_select on public.chat_messages;
create policy chat_messages_select on public.chat_messages
  for select to authenticated
  using (exists (select 1 from public.chat_conversations c where c.id = chat_messages.conversation_id));

-- Envia uma mensagem. O estabelecimento (chat_is_store) responde ao cliente p_customer_id; qualquer outra conta escreve como cliente.
-- Retorna o id da conversa. Erros: chat_disabled, chat_invalid, chat_not_found, chat_no_access, chat_rate_limit.
create or replace function public.chat_send(p_menu_id uuid, p_body text, p_customer_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''), E' \n\r\t');
  v_store boolean;
  v_enabled boolean;
  v_id uuid;
  v_sender text;
begin
  if v_uid is null then
    raise exception 'chat_not_found';
  end if;
  if char_length(v_body) not between 1 and 1000 then
    raise exception 'chat_invalid';
  end if;

  select m.chat_enabled into v_enabled from menus m where m.id = p_menu_id;
  if not found or not v_enabled then
    raise exception 'chat_disabled';
  end if;

  v_store := chat_is_store(p_menu_id);
  -- equipe sem acesso ao chat não vira cliente do próprio estabelecimento
  if not v_store and exists (select 1 from menu_staff s where s.user_id = v_uid and s.menu_id = p_menu_id) then
    raise exception 'chat_no_access';
  end if;

  -- vencida que a limpeza ainda não apagou: não pode voltar com as mensagens antigas
  delete from chat_conversations c
   where c.menu_id = p_menu_id
     and c.customer_id = case when v_store then p_customer_id else v_uid end
     and c.last_message_at <= now() - interval '7 days';

  if v_store then
    v_sender := 'store';
    update chat_conversations c
       set last_message_at = now(), customer_unread = c.customer_unread + 1, store_unread = 0
     where c.menu_id = p_menu_id and c.customer_id = p_customer_id
    returning c.id into v_id;
    if v_id is null then
      raise exception 'chat_not_found';
    end if;
  else
    v_sender := 'customer';
    insert into chat_conversations as c (menu_id, customer_id, customer_name, store_unread)
    values (p_menu_id, v_uid, (select p.display_name from profiles p where p.id = v_uid), 1)
    on conflict (menu_id, customer_id) do update
      set last_message_at = now(),
          customer_name = excluded.customer_name,
          store_unread = c.store_unread + 1,
          customer_unread = 0
    returning c.id into v_id;

    if (select count(*) from chat_messages x
         where x.conversation_id = v_id and x.sender = 'customer'
           and x.created_at > now() - interval '1 minute') >= 20 then
      raise exception 'chat_rate_limit';
    end if;
  end if;

  insert into chat_messages (conversation_id, sender, body) values (v_id, v_sender, v_body);
  return v_id;
end;
$$;

-- Zera as não lidas do lado de quem abriu a conversa
create or replace function public.chat_mark_read(p_conversation_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update chat_conversations c
     set customer_unread = case when c.customer_id = auth.uid() then 0 else c.customer_unread end,
         store_unread = case when c.customer_id = auth.uid() then c.store_unread else 0 end
   where c.id = p_conversation_id
     and (c.customer_id = auth.uid()
          or chat_is_store(c.menu_id));
$$;

revoke execute on function public.chat_send(uuid, text, uuid) from public, anon;
revoke execute on function public.chat_mark_read(uuid) from public, anon;
grant execute on function public.chat_send(uuid, text, uuid) to authenticated;
grant execute on function public.chat_mark_read(uuid) to authenticated;

commit;

-- Limpeza de hora em hora: 7 dias sem mensagem nova apagam a conversa e as mensagens dela (cascade).
-- Usa o pg_cron, já ativo no projeto. Rodar de novo só atualiza o agendamento.
select cron.schedule(
  'chat-cleanup',
  '17 * * * *',
  $$ delete from public.chat_conversations where last_message_at <= now() - interval '7 days' $$
);

-- Conferência:
-- select jobname, schedule, active from cron.job where jobname = 'chat-cleanup';
-- select polname, pg_get_expr(polqual, polrelid) from pg_policy where polrelid = 'public.chat_conversations'::regclass;
-- Simular vencimento de uma conversa de teste (some da tela na hora e do banco na próxima limpeza):
--   update public.chat_conversations set last_message_at = now() - interval '8 days' where id = '<id>';
