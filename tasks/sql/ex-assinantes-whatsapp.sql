-- Ex-assinantes: quando a mensagem de WhatsApp foi marcada como enviada no /admin/ex-assinantes.
-- Rodar uma vez no SQL Editor do Supabase, ANTES de publicar o código.
alter table public.profiles add column if not exists winback_contacted_at timestamptz;
