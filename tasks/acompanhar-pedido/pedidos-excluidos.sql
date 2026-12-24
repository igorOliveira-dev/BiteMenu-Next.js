-- Excluir pedido no painel não apaga o histórico do cliente. Ver tasks/README.md.
-- Rodar no SQL Editor do Supabase ANTES de publicar o código e DEPOIS de acompanhar-pedido.sql (usa sales.order_id).
-- Sem ele: "Excluir todos" fica bloqueado no painel, e excluir um pedido só ainda o tira da conta do cliente.
-- Não recupera pedidos excluídos antes de rodar.

begin;

-- sem sales.order_id o gatilho falharia e travaria o Finalizar: para aqui
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'sales' and column_name = 'order_id') then
    raise exception 'Rode antes tasks/acompanhar-pedido/acompanhar-pedido.sql (falta sales.order_id)';
  end if;
end $$;

-- Cópia do que o cliente vê em /conta (sem nome, telefone e endereço).
-- Some junto com a conta do cliente ou com o cardápio.
create table if not exists public.customer_deleted_orders (
  id uuid primary key, -- mesmo id do pedido
  menu_id uuid not null references public.menus (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null,
  data jsonb not null
);

create index if not exists customer_deleted_orders_customer_idx
  on public.customer_deleted_orders (customer_id, created_at desc);
create index if not exists customer_deleted_orders_menu_idx
  on public.customer_deleted_orders (menu_id);

-- O cliente só lê os próprios; quem grava é o gatilho
alter table public.customer_deleted_orders enable row level security;
revoke all on public.customer_deleted_orders from anon, authenticated;
grant select on public.customer_deleted_orders to authenticated;

drop policy if exists customer_deleted_orders_select_own on public.customer_deleted_orders;
create policy customer_deleted_orders_select_own on public.customer_deleted_orders
  for select to authenticated
  using (customer_id = auth.uid());

-- Se a cópia falhar, a exclusão também falha: o pedido nunca some sem ficar guardado
create or replace function public.keep_deleted_order_for_customer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- pedido sem conta de cliente não tem histórico no banco
  if old.customer_id is null then
    return old;
  end if;
  -- finalizado: a venda já é o histórico
  if exists (select 1 from sales s where s.order_id = old.id) then
    return old;
  end if;
  -- cardápio ou conta sendo excluídos: os dados devem sumir mesmo
  if not exists (select 1 from menus m where m.id = old.menu_id)
     or not exists (select 1 from auth.users u where u.id = old.customer_id) then
    return old;
  end if;

  insert into customer_deleted_orders (id, menu_id, customer_id, created_at, data)
  values (old.id, old.menu_id, old.customer_id, old.created_at, jsonb_build_object(
    'payment_method', old.payment_method,
    'service', old.service,
    'table_label', old.table_label,
    'items_list', old.items_list,
    'total', old.total,
    'is_paid', old.is_paid,
    'scheduled_for', old.scheduled_for
  ))
  on conflict (id) do nothing;
  return old;
end;
$$;

revoke execute on function public.keep_deleted_order_for_customer() from public, anon, authenticated;

drop trigger if exists keep_deleted_order_for_customer on public.orders;
create trigger keep_deleted_order_for_customer
  before delete on public.orders
  for each row execute function public.keep_deleted_order_for_customer();

commit;

-- Conferência: excluir no painel um pedido de teste feito com conta de cliente e ver em /conta como "Encerrado".
-- select id, customer_id, created_at from public.customer_deleted_orders order by created_at desc limit 5;
