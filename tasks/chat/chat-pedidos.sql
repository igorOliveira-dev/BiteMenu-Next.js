-- Chat por pedido: cada conversa passa a pertencer a um pedido (antes era uma por cliente em cada cardápio).
-- Rodar à mão no SQL Editor do Supabase DEPOIS de chat.sql (qualquer versão dele) e ANTES de publicar o código.
-- Usa orders.customer_id, sales.customer_id e sales.order_id (descobrir/orders-customer.sql, fidelidade/fidelidade.sql e
-- acompanhar-pedido/acompanhar-pedido.sql). Pode rodar de novo.
-- ATENÇÃO: apaga as conversas do formato antigo, que não têm pedido. O chat antigo não chegou a ser publicado, então só
-- devem existir testes. Conferir antes, se quiser: select count(*) from public.chat_conversations;

begin;

do $$
begin
  if to_regclass('public.chat_conversations') is null then
    raise exception 'Rode antes tasks/chat/chat.sql';
  end if;
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'sales' and column_name = 'order_id')
     or (select count(*) from information_schema.columns
          where table_schema = 'public' and table_name in ('orders', 'sales') and column_name = 'customer_id') < 2 then
    raise exception 'Faltam orders.customer_id, sales.customer_id ou sales.order_id (ver o topo deste arquivo)';
  end if;
end $$;

-- já existe em quem rodou o chat.sql com o acesso do caixa
alter table public.menus add column if not exists cashier_chat_enabled boolean not null default false;

-- order_id sem FK: finalizar apaga o pedido (vira venda) e a conversa continua até vencer; por isso o número do pedido
-- (order_number) e o nome ficam copiados aqui
alter table public.chat_conversations add column if not exists order_id uuid;
alter table public.chat_conversations add column if not exists order_number integer;
delete from public.chat_conversations where order_id is null;
alter table public.chat_conversations alter column order_id set not null;
alter table public.chat_conversations drop constraint if exists chat_conversations_menu_id_customer_id_key;
create unique index if not exists chat_conversations_order_id_key on public.chat_conversations (order_id);
create index if not exists chat_conversations_menu_idx on public.chat_conversations (menu_id);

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

-- Leitura: só o cliente do pedido e o estabelecimento, com o chat ligado e dentro dos 7 dias
drop policy if exists chat_conversations_select on public.chat_conversations;
create policy chat_conversations_select on public.chat_conversations
  for select to authenticated
  using (
    last_message_at > now() - interval '7 days'
    and exists (select 1 from public.menus m where m.id = chat_conversations.menu_id and m.chat_enabled)
    and (customer_id = auth.uid() or public.chat_is_store(menu_id))
  );

drop function if exists public.chat_send(uuid, text, uuid);

-- Envia uma mensagem sobre um pedido. Escrevem: o cliente dono do pedido e o estabelecimento (chat_is_store); qualquer
-- um dos dois começa. Pedido feito sem conta não tem chat. Finalizado: começa conversa até 7 dias depois do pedido.
-- Retorna o id da conversa. Erros: chat_invalid, chat_not_found, chat_no_account, chat_disabled, chat_no_access,
-- chat_rate_limit.
create or replace function public.chat_send(p_order_id uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''), E' \n\r\t');
  v_menu uuid;
  v_customer uuid;
  v_number integer;
  v_name text;
  v_id uuid;
  v_sender text;
begin
  if char_length(v_body) not between 1 and 1000 then
    raise exception 'chat_invalid';
  end if;

  -- em aberto; senão, conversa que já existe (pedido finalizado ou excluído); senão, venda recente
  select o.menu_id, o.customer_id, o.order_number, o.costumer_name
    into v_menu, v_customer, v_number, v_name
    from orders o where o.id = p_order_id;
  if not found then
    select c.menu_id, c.customer_id, c.order_number, c.customer_name
      into v_menu, v_customer, v_number, v_name
      from chat_conversations c
     where c.order_id = p_order_id and c.last_message_at > now() - interval '7 days';
  end if;
  if v_menu is null then
    select s.menu_id, s.customer_id, s.costumer_name
      into v_menu, v_customer, v_name
      from sales s
     where s.order_id = p_order_id and s.created_at > now() - interval '7 days'
     limit 1;
  end if;
  if v_menu is null then
    raise exception 'chat_not_found';
  end if;

  if chat_is_store(v_menu) then
    v_sender := 'store';
  elsif v_customer = v_uid then
    v_sender := 'customer';
  else
    raise exception 'chat_no_access';
  end if;
  if v_customer is null then
    raise exception 'chat_no_account';
  end if;
  if not exists (select 1 from menus m where m.id = v_menu and m.chat_enabled) then
    raise exception 'chat_disabled';
  end if;

  -- vencida que a limpeza ainda não apagou: não pode voltar com as mensagens antigas
  delete from chat_conversations c
   where c.order_id = p_order_id and c.last_message_at <= now() - interval '7 days';

  insert into chat_conversations as c (order_id, menu_id, customer_id, order_number, customer_name, store_unread, customer_unread)
  values (p_order_id, v_menu, v_customer, v_number,
          coalesce(nullif(btrim(v_name), ''), (select p.display_name from profiles p where p.id = v_customer)),
          case when v_sender = 'customer' then 1 else 0 end,
          case when v_sender = 'store' then 1 else 0 end)
  on conflict (order_id) do update
    set last_message_at = now(),
        store_unread = case when v_sender = 'customer' then c.store_unread + 1 else 0 end,
        customer_unread = case when v_sender = 'store' then c.customer_unread + 1 else 0 end
  returning c.id into v_id;

  if v_sender = 'customer' and
     (select count(*) from chat_messages x
       where x.conversation_id = v_id and x.sender = 'customer'
         and x.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'chat_rate_limit';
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

revoke execute on function public.chat_send(uuid, text) from public, anon;
revoke execute on function public.chat_mark_read(uuid) from public, anon;
grant execute on function public.chat_send(uuid, text) to authenticated;
grant execute on function public.chat_mark_read(uuid) to authenticated;

commit;

-- A limpeza de hora em hora (chat-cleanup, criada em chat.sql) continua valendo sem mudança.

-- Conferência:
-- select column_name from information_schema.columns where table_name = 'chat_conversations' and column_name like 'order%';
-- select proname, pg_get_function_arguments(oid) from pg_proc where proname = 'chat_send'; -> só (p_order_id, p_body)
