-- Documentação editável pelo /admin/docs (tasks/docs/docs-resumo.md). Rodar à mão no SQL Editor do Supabase.
-- Sem esta tabela o /docs funciona com o texto padrão do código (src/content/docs); o painel só não salva.

create table if not exists public.docs (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- conteúdo: null = usa o texto padrão do código para aquele campo
  title text,
  summary text,
  category text,
  audience text check (audience in ('estabelecimento', 'cliente')),
  plan text check (plan in ('free', 'plus', 'pro', 'business', 'enterprise')),
  keywords text,
  sources text[],
  position int,
  body text check (char_length(body) <= 200000),
  published boolean not null default true,
  -- revisão: hash de cada arquivo de "sources" quando o guia foi revisado (o painel compara com o código atual)
  reviewed_hashes jsonb,
  reviewed_at timestamptz,
  review_note text,
  -- hash do texto padrão do código quando o admin editou (avisa se o padrão mudou depois)
  base_hash text,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.docs enable row level security;

-- Leitura pública (o /docs é público e lê com a chave anon). Escrita só pela API /api/admin/docs (service role).
drop policy if exists "docs leitura publica" on public.docs;
create policy "docs leitura publica" on public.docs for select using (true);

-- Imagens enviadas pelo editor: bucket público "docs" (upload pela service role na API)
insert into storage.buckets (id, name, public)
values ('docs', 'docs', true)
on conflict (id) do nothing;
