-- Comandas: cartão físico com QR. O cliente mostra a comanda na câmera para
-- confirmar o pedido ou ver a conta. Rodar MANUALMENTE no SQL Editor do Supabase.
begin;

create table if not exists public.comandas (
  id uuid primary key default gen_random_uuid(), -- vai no QR: funciona como senha da comanda
  menu_id uuid not null references public.menus(id) on delete cascade,
  label text not null,
  created_at timestamptz not null default now()
);
create index if not exists comandas_menu_id_idx on public.comandas(menu_id);

alter table public.comandas enable row level security;

-- só o dono vê/gerencia. Sem select público: o cliente lê a conta por /api/comandas/[id] (service role),
-- assim ninguém lista os ids (QRs) das comandas.
drop policy if exists comandas_owner_all on public.comandas;
create policy comandas_owner_all on public.comandas
  for all to authenticated
  using (exists (select 1 from public.menus m where m.id = menu_id and m.owner_id = auth.uid()))
  with check (exists (select 1 from public.menus m where m.id = menu_id and m.owner_id = auth.uid()));

-- conta em aberto da comanda = pedidos com comanda_id e is_paid = false.
-- Fechar a comanda marca esses pedidos como pagos e ela fica livre para o próximo cliente.
alter table public.orders add column if not exists comanda_id uuid references public.comandas(id) on delete set null;
create index if not exists orders_comanda_open_idx on public.orders(comanda_id) where is_paid = false;

-- liga/desliga: com true, pedidos de mesa exigem ler a comanda na câmera
alter table public.menus add column if not exists comandas_enabled boolean not null default false;

commit;
