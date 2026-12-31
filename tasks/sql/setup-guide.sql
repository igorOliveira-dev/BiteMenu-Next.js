-- Guia inicial da aba Cardápio (SetupGuide.jsx): dispensa e passo "Compartilhe seu cardápio" valem para a conta toda.
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.

alter table public.profiles add column if not exists setup_guide_dismissed_at timestamptz;
alter table public.profiles add column if not exists setup_shared_at timestamptz;

-- profiles tem grant por coluna (security-2-policies.sql): sem isto o painel não consegue gravar
grant update (setup_guide_dismissed_at, setup_shared_at) on public.profiles to authenticated;

-- a API do Supabase passa a enxergar as colunas na hora
notify pgrst, 'reload schema';
