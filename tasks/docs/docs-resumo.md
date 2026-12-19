# Documentação (/docs) — resumo

Central de ajuda com guias passo a passo para estabelecimentos e clientes, busca e prints reais do sistema.
Administradores editam e revisam tudo em `/admin/docs`.

## Onde fica cada coisa

| O quê | Onde |
|---|---|
| Texto padrão dos guias (Markdown simples) | `src/content/docs/*.js` (categorias em `categories.js`) |
| Páginas públicas | `src/app/docs/` (`/docs`, `/docs/[slug]`, índice de busca em `/docs/indice.json`) |
| Busca (sem acento, sinônimos, erro de digitação, trecho da seção) | `src/lib/docsSearch.js` — testes: `node scripts/docs-search-check.mjs` |
| Edições feitas no painel | tabela `docs` no Supabase (`docs.sql`); campo vazio = usa o texto do código |
| Imagens | `public/docs-img/` (geradas pelo script) e bucket `docs` (enviadas pelo painel) |
| Painel | `/admin/docs` + `src/app/api/admin/docs/route.js` |

## Como o painel aponta o que revisar

Cada guia tem `sources`: os arquivos do código da tela que ele descreve. No build, o hash de cada arquivo é
comparado com o da última revisão (a do banco, se o guia foi marcado como revisado no painel; senão
`src/content/docs/baseline.json`). Mudou → o guia aparece em **Precisam de revisão**, com os arquivos e link
para os commits. Também aparecem: pendência anotada, imagem que não existe e texto padrão do código alterado
depois de uma edição no painel.

Fluxo: abrir o guia, editar se precisar (prévia ao vivo, botões para passo, dica, imagem com upload) e
**Marcar como revisado**. Pelo terminal: `npm run docs:check` lista o mesmo; depois de revisar os textos do
código, `npm run docs:baseline`.

Ao mudar uma tela listada em `sources`: atualizar o guia (código ou painel) e, se a tela mudou visualmente,
refazer o print.

## Prints

`npm run docs:screenshots` (precisa do Google Chrome) entra no site com contas de exemplo e gera
`public/docs-img/*.png`:

```bash
DOCS_OWNER_EMAIL=... DOCS_CUSTOMER_EMAIL=... DOCS_PASSWORD=... npm run docs:screenshots -- --only pedidos,cel-carrinho
```

Contas de exemplo: estabelecimento com o cardápio "Ferro & Brasa Burger House" (`/menu/lanchoneteexemplo`) e um
cliente. `cadastro-passo-1..4.png` são do assistente de criação e só saem de uma conta nova (não estão no
script). Imagens de recurso pago (`plan` no script) são puladas enquanto a conta for Free.

## Manual (não é código)

1. Rodar `tasks/docs/docs.sql` no SQL Editor do Supabase (tabela `docs`, RLS de leitura pública, bucket `docs`).
   Sem isso o `/docs` funciona com o texto do código, mas o painel não salva edições.
2. Prints de recurso pago (`plan` no script) só saem com a conta de exemplo num plano que tenha o recurso
   (foram tirados com ela em Enterprise; o script esconde o que é só do Enterprise). Se a conta voltar para
   Free, essas imagens ficam como estão até a próxima captura.
