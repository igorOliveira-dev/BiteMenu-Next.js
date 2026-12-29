-- Cardápio gerado pela IA a partir de foto/PDF (tasks/cardapio-ia/cardapio-ia-resumo.md)
-- Rodar à mão no SQL Editor ANTES do deploy. Pode rodar de novo (if not exists).
-- Sem a tabela nada quebra: o aviso do painel não aparece e a geração responde "indisponível".

-- Sem linha = o usuário nunca usou e AINDA TEM o direito. A linha nasce quando ele gera pela 1ª vez.
create table if not exists public.menu_ai_imports (
  user_id uuid primary key references auth.users(id) on delete cascade,
  can_generate boolean not null default false, -- true = pode gerar (de novo)
  attempts integer not null default 0,         -- tentativas que falharam (a partir da 3ª o direito não volta sozinho)
  draft jsonb,                                 -- cardápio lido pela IA
  applied_at timestamptz,                      -- quando virou cardápio; null com draft = esperando assinatura
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- RLS ligado e sem policies: anon e authenticated não acessam; o service role ignora RLS
alter table public.menu_ai_imports enable row level security;

-- Devolver o direito a um usuário (trocar o e-mail):
-- update public.menu_ai_imports set can_generate = true, attempts = 0
--   where user_id = (select id from auth.users where email = 'cliente@exemplo.com');
-- (apagar a linha dele tem o mesmo efeito)

-- Quem já usou e quem está esperando assinatura:
-- select u.email, i.can_generate, i.attempts, i.applied_at, (i.draft is not null and i.applied_at is null) as esperando_plano
--   from public.menu_ai_imports i join auth.users u on u.id = i.user_id order by i.updated_at desc;
