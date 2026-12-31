-- Ex-assinantes: marca quem saiu de um plano pago e cria a trilha R do remarketing.
-- Rodar uma vez no SQL Editor do Supabase, ANTES de publicar o código (o remarketing lê as colunas novas).
-- Pode rodar de novo sem duplicar nada. A trilha começa PAUSADA: nenhum e-mail sai até ligar no /admin/remarketing.

begin;

-- 1. Colunas: quando saiu do plano pago, qual era e por quê (unpaid = não pagou, canceled = cancelou, legacy = Stripe)
alter table public.profiles add column if not exists paid_ended_at timestamptz;
alter table public.profiles add column if not exists last_plan text;
alter table public.profiles add column if not exists paid_ended_reason text;

-- 2. Marca sozinho a cada mudança de plano, sem mexer no webhook da ValidaPay.
-- cancel_at_period_end ainda está true na linha antiga quando o cliente cancelou.
create or replace function public.track_paid_plan_end() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.role = 'free' and old.role in ('plus', 'pro', 'business', 'enterprise') then
    new.paid_ended_at := now();
    new.last_plan := old.role;
    new.paid_ended_reason := case
      when old.cancel_at_period_end then 'canceled'
      when old.legacy_plan_until is not null then 'legacy'
      else 'unpaid'
    end;
  elsif new.role in ('plus', 'pro', 'business', 'enterprise') and old.role = 'free' then
    new.paid_ended_at := null; -- reassinou
    new.paid_ended_reason := null;
  end if;
  return new;
end $$;

drop trigger if exists track_paid_plan_end on public.profiles;
create trigger track_paid_plan_end before update of role on public.profiles
  for each row execute function public.track_paid_plan_end();

-- 3. Quem já saiu. Os clientes da ValidaPay foram marcados por uma lista de IDs que não é versionada (repositório público):
-- está só na cópia local, tasks/sql/ex-assinantes.local.sql.

-- Stripe: planos encerrados em 28/10/2026 que não reassinaram (outras datas eram testes grátis).
-- O último plano não ficou salvo: o e-mail diz só "plano pago".
update public.profiles
set paid_ended_at = '2026-10-28 00:00:00-03', paid_ended_reason = 'legacy'
where role = 'free' and legacy_plan_until = '2026-10-28' and paid_ended_at is null;

-- 4. Trilha R no remarketing
alter table public.marketing_tracks drop constraint if exists marketing_tracks_id_check;
alter table public.marketing_tracks add constraint marketing_tracks_id_check check (id in ('R', 'A', 'B', 'C'));

insert into public.marketing_tracks (id, paused, daily_limit, conditions) values
  ('R', true, 10, '{"roles":["free"],"ended_max_days":90}')
on conflict (id) do nothing;

-- Cupom citado: VOLTE15 (15% no primeiro pagamento). Criar na ValidaPay antes de ligar a trilha.
insert into public.marketing_steps (track, name, position, delay_days, subject, preview, title, body, cta_label, cta_path)
select 'R', s.* from (values
('R1 · Plano encerrado', 1, 2,
 'Seu plano do Bite Menu foi encerrado. Quer voltar?',
 'Seu cardápio continua salvo.',
 'Aconteceu alguma coisa com seu plano?',
 $$Aqui é o Igor, do Bite Menu. Vi que seu {{plano}} não está mais ativo.

**Se foi problema com o pagamento**, é só assinar de novo e escolher outra forma: Pix Automático, cartão ou boleto. Seu cardápio e seus dados continuam salvos.

**Se faltou alguma coisa no sistema**, responda este e-mail contando o que foi. Eu leio todas as respostas.

Igor, do Bite Menu$$,
 'Reativar meu plano', '/dashboard/pricing?plan={{plano_id}}'),

('R2 · O que ficou de fora', 2, 10,
 'O que seu cardápio perdeu no Free',
 'O Free tem limite de 30 pedidos por mês no painel.',
 'O que muda sem o plano pago',
 $$No Free, o {{restaurante}} fica com até 20 itens, 4 categorias e 30 pedidos por mês no painel.

Nos planos pagos você volta a ter:
• Pedidos sem limite
• Taxa de entrega por bairro e por raio
• Mais itens, categorias e personalização
• No Pro: impressão de pedidos, relatório de vendas, cupons e fidelidade

Seu cardápio continua salvo. É só reativar.$$,
 'Ver os planos', '/dashboard/pricing?plan={{plano_id}}'),

('R3 · Cupom', 3, 25,
 'Volte para o Bite Menu com 15% de desconto',
 'Use o cupom VOLTE15 no pagamento.',
 '15% de desconto para voltar',
 $$Quero te convidar para voltar ao Bite Menu.

Use o cupom **VOLTE15** na tela de pagamento e ganhe **15% de desconto no primeiro pagamento**.

Seu cardápio continua salvo, e você pode pagar com Pix Automático, cartão ou boleto.

Igor, do Bite Menu$$,
 'Voltar com desconto', '/dashboard/pricing?plan={{plano_id}}'),

('R4 · Último convite', 4, 60,
 'Ainda dá tempo de voltar ao Bite Menu',
 'O cupom VOLTE15 continua valendo para você.',
 'Um último convite',
 $$Este é o último convite que mando sobre o seu {{plano}}.

Se quiser voltar, o cupom **VOLTE15** dá **15% de desconto no primeiro pagamento**. Seu cardápio continua salvo.

Se decidiu não voltar, tudo bem. Só me ajudaria muito saber o motivo: é só responder este e-mail.

Igor, do Bite Menu$$,
 'Reativar meu plano', '/dashboard/pricing?plan={{plano_id}}')
) as s
where not exists (select 1 from public.marketing_steps where track = 'R');

commit;

-- Conferência: quantos foram marcados, por motivo
select paid_ended_reason, count(*) from public.profiles
where role = 'free' and paid_ended_at is not null group by 1 order by 1;
