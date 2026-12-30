# Tarefas: limite de 30 pedidos por mês no Free

Regras e decisões em `limite-pedidos-plan.md`.

## Código (feito)
- [x] Contagem e bloqueio no banco: `limite-pedidos.sql` (testado em Postgres local)
- [x] `src/consts/freeOrderLimit.js`, `listOrderUsage` em `src/lib/queries/orders.js`
- [x] Faixa de aviso: `FreeOrderLimitNotice.jsx` nas abas Cardápio e Pedidos
- [x] Pedido bloqueado na lista e no link do WhatsApp: `Orders.jsx`
- [x] Termos, privacidade, planos, FAQs, landings, guias, docs e `llms.txt`
- [x] `scripts/free-order-limit-email.mjs`

## Manual, em 30/12/2026 e nesta ordem
- [x] Rodar `limite-pedidos.sql` no SQL Editor do Supabase e a consulta de conferência do fim do arquivo
- [x] Pedido de teste pelo cardápio, sem estar logado como dono: `order_usage` sobe 1
- [ ] Pedido de mesa não pode subir a contagem
- [ ] Deploy
- [ ] `node --env-file=.env scripts/free-order-limit-email.mjs` (lista), depois `--test=<seu e-mail>` e por fim `--send`
- [ ] Atualizar Instagram, anúncios e respostas prontas que digam "pedidos ilimitados"

**Se passar de 30/12:** adiar a data nos mesmos dias em `limite-pedidos.sql` (`v_start`, rodar de novo),
`src/consts/freeOrderLimit.js`, no script de e-mail e nos textos: `grep -rnE "29/01|28/01|2027-01-29" src public scripts tasks`.

## Depois
- [ ] 29/01/2027: o bloqueio começa sozinho; conferir a consulta do SQL e o suporte
- [ ] 28/02/2027: medir assinaturas, saídas e mudanças para "Apenas no WhatsApp"
- [ ] Refazer o print da aba Pedidos nos docs, se quiser mostrar a faixa
