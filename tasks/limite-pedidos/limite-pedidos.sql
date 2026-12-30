-- Limite de 30 pedidos por mês no plano Free (tasks/limite-pedidos/limite-pedidos-plan.md).
-- Rodar no SQL Editor do Supabase ANTES do deploy. Pode rodar de novo sem problema.
-- Até a data de início (v_start) nada é bloqueado: só conta.
-- Limite e data também estão em src/consts/freeOrderLimit.js: mudar nos dois lugares.

begin;

-- true = pedido recebido acima do limite com o dono no Free. O painel só esconde enquanto o dono estiver no Free.
alter table public.orders add column if not exists over_free_limit boolean not null default false;

-- Pedidos contados por cardápio e mês (horário de Brasília). Excluir ou finalizar pedido não diminui.
create table if not exists public.order_usage (
  menu_id uuid not null references public.menus (id) on delete cascade,
  month date not null, -- primeiro dia do mês
  count int not null default 0,
  primary key (menu_id, month)
);
alter table public.order_usage enable row level security;
drop policy if exists "dono le o proprio uso" on public.order_usage;
create policy "dono le o proprio uso" on public.order_usage for select to authenticated
  using (exists (select 1 from public.menus m where m.id = menu_id and m.owner_id = (select auth.uid())));
revoke all on public.order_usage from anon, authenticated;
grant select on public.order_usage to authenticated;

-- Quem já recebeu o aviso por e-mail (scripts/free-order-limit-email.mjs): evita repetir e comprova a data. Só service role.
create table if not exists public.free_limit_notices (
  profile_id uuid primary key references public.profiles (id) on delete cascade,
  audience text not null check (audience in ('over', 'near')),
  sent_at timestamptz not null default now()
);
alter table public.free_limit_notices enable row level security;
revoke all on public.free_limit_notices from anon, authenticated;

create or replace function public.count_free_order()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit constant int := 30;
  v_start constant timestamptz := '2027-01-29 00:00:00-03';
  v_owner uuid;
  v_role text;
  v_count int;
begin
  new.over_free_limit := false; -- nunca aceita o valor enviado pelo navegador

  -- Mesa, comanda e presencial não passam pelo WhatsApp: se fossem bloqueados, o pedido se perderia
  if new.table_id is not null or new.comanda_id is not null or new.service::text = 'faceToFace' then
    return new;
  end if;

  select m.owner_id, p.role::text into v_owner, v_role
  from menus m join profiles p on p.id = m.owner_id
  where m.id = new.menu_id;

  -- Balcão: registrado pelo próprio dono, também sem WhatsApp
  if v_role is distinct from 'free' or auth.uid() = v_owner then
    return new;
  end if;

  insert into order_usage as u (menu_id, month, count)
  values (new.menu_id, date_trunc('month', now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (menu_id, month) do update set count = u.count + 1
  returning u.count into v_count;

  new.over_free_limit := now() >= v_start and v_count > v_limit;
  return new;
exception when others then
  -- um erro na contagem nunca pode impedir o pedido
  raise warning '[limite free] %', sqlerrm;
  new.over_free_limit := false;
  return new;
end;
$$;
revoke execute on function public.count_free_order() from public, anon, authenticated;

drop trigger if exists count_free_order on public.orders;
create trigger count_free_order before insert on public.orders
  for each row execute function public.count_free_order();

-- O dono pode editar o pedido, mas não a marca do limite
create or replace function public.keep_over_free_limit()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') in ('anon', 'authenticated') then
    new.over_free_limit := old.over_free_limit;
  end if;
  return new;
end;
$$;

drop trigger if exists keep_over_free_limit on public.orders;
create trigger keep_over_free_limit before update on public.orders
  for each row execute function public.keep_over_free_limit();

-- Carga inicial (só cardápios de donos no Free): 3 meses antes do atual + o atual.
-- Vendas antigas não guardam mesa nem balcão, então aqui o número pode sair um pouco maior que o real.
-- "do nothing" no conflito: rodar de novo não mexe no que o trigger já contou.
insert into public.order_usage (menu_id, month, count)
select x.menu_id, date_trunc('month', x.created_at at time zone 'America/Sao_Paulo')::date, count(*)
from (
  select menu_id, created_at from public.orders
  where table_id is null and comanda_id is null and service::text is distinct from 'faceToFace'
  union all
  select menu_id, created_at from public.sales where service::text is distinct from 'faceToFace'
) x
join public.menus m on m.id = x.menu_id
join public.profiles p on p.id = m.owner_id
where p.role::text = 'free'
  and x.created_at >= (date_trunc('month', now() at time zone 'America/Sao_Paulo') - interval '3 months') at time zone 'America/Sao_Paulo'
group by 1, 2
on conflict (menu_id, month) do nothing;

commit;

-- Conferência (cardápios por faixa em cada mês):
-- select month, count(*) filter (where count > 30) as acima, count(*) filter (where count between 20 and 30) as perto
-- from public.order_usage group by month order by month;

-- Suporte: devolver pedidos a um cardápio (trote, pedidos de teste) e liberar os que ficaram bloqueados
-- update public.order_usage set count = 0 where menu_id = '<id>' and month = date_trunc('month', now() at time zone 'America/Sao_Paulo')::date;
-- update public.orders set over_free_limit = false where menu_id = '<id>';

-- Desligar tudo (volta ao comportamento de antes):
-- drop trigger if exists count_free_order on public.orders;
-- update public.orders set over_free_limit = false where over_free_limit;
