# Plano: limite de 30 pedidos por mês no Free

## Visão geral
No Free, os 30 primeiros pedidos do mês aparecem completos na aba Pedidos. Do 31º em diante, o cliente continua enviando o
pedido pelo WhatsApp, mas no painel os itens e o endereço ficam bloqueados até assinar o Plus. Planos pagos não têm limite.

- **Início: 29/01/2027**, 30 dias depois de 30/12/2026 (os termos exigem 30 dias de aviso aos usuários ativos).
- **Aviso:** no painel para todo o Free; por e-mail só para quem já chegou a 20 pedidos num mês (cerca de 67 contas).
- Passo a passo em `limite-pedidos-todo.md`. SQL em `limite-pedidos.sql` (rodar à mão, antes do deploy).

**Fora do escopo:** limite no Plus, bloquear o cliente no cardápio, pedidos avulsos, cupom no aviso (viraria marketing).

## Por que 30 (dados de 30/12/2026)
- 24 cardápios Free tiveram 30+ pedidos em 30 dias e somam cerca de 65% dos pedidos do Free; 21 passaram de 30.
- 14 desses 24 não encostam em nenhum limite de itens ou categorias.
- 91% dos cardápios Free com pedidos não seriam afetados.
- O número real pode ser menor que 21: pedidos de balcão não contam e não dá para separá-los no histórico.

## Regras
| Situação | Conta? | Pode bloquear? |
|---|---|---|
| Pedido do cliente pelo link (entrega, retirada, comer no local) | Sim | Sim |
| Mesa (QR Code), comanda, atendimento presencial | Não | Não |
| Balcão, registrado pelo dono | Não | Não |
| "Apenas no WhatsApp" (não salva no painel) | Não | Não |
| Conta Plus ou superior | Não | Não |

- **Mesa e balcão ficam de fora porque não geram mensagem no WhatsApp** (`finalizeTableOrder` no `CartDrawer.jsx`):
  bloqueados, o restaurante perderia o pedido.
- Mês do calendário, no horário de Brasília. Excluir ou finalizar um pedido não diminui a contagem.
- **Janeiro conta inteiro:** quem já passou de 30 no mês tem os pedidos novos bloqueados a partir de 29/01. Os recebidos
  antes disso nunca são bloqueados. Em 01/02 a contagem recomeça.
- Assinou o Plus: os bloqueados abrem na hora. Voltou ao Free: só pedidos novos contam.

## Decisões
- **Contagem no banco**, por trigger em `orders`. `menus.order_counter` não serve (o dono zera) e contar linhas também não
  (finalizar apaga o pedido).
- **O trigger marca `orders.over_free_limit`**; o painel bloqueia quando ela é true e o dono está no Free.
- **Erro na contagem nunca impede o pedido.** Sem o SQL rodado, o painel funciona e o aviso aparece sem o número.
- **O pedido bloqueado mostra** número, hora, nome, telefone (abre o WhatsApp), serviço, pagamento, total e etapas.
  **Esconde** itens, endereço, detalhes, impressão, Pagar e Finalizar. Excluir e chat continuam. O contato fica visível
  porque o cliente pode fechar a tela sem enviar a mensagem; as etapas, porque ele acompanha em `/conta`.
- **O bloqueio é visual**, como os outros limites de plano: pelo DevTools ainda dá para ler os dados.
- **Limite e data ficam no SQL e em `src/consts/freeOrderLimit.js`** (e no texto do script de e-mail).

## Aviso
| Quem | Painel | E-mail |
|---|---|---|
| Passou de 30 num dos últimos 4 meses (cerca de 43) | Faixa com o número dele, não fecha | Sim |
| Chegou a 20–30 (cerca de 24) | Faixa com o número dele, não fecha | Sim |
| Demais contas Free | Faixa geral; se fechar, volta em 7 dias | Não |

- Faixa: `FreeOrderLimitNotice.jsx`, nas abas Cardápio e Pedidos. Depois de 29/01, só aparece a partir de 20 no mês.
- Subir a versão da privacidade faz todos aceitarem de novo os termos no próximo acesso.
- E-mail: `scripts/free-order-limit-email.mjs`. `free_limit_notices` guarda quem recebeu e quando.
- Quem não abrir o painel em janeiro e não estiver no grupo do e-mail só verá o aviso quando voltar.

## Onde foi documentado
Termos (seção 4), política de privacidade (seção 3), `src/lib/privacy.js`, página de planos (`src/consts/Plans.jsx`), FAQs,
as duas landings, guias (`src/content/guias.js`), docs (`planos`, `assinatura`, `pedidos`, `mesas`, `pedido-balcao`) e
`public/llms.txt`.

**Fora do código (manual):** Instagram, anúncios, Google e respostas prontas do suporte que digam "pedidos ilimitados".

## Riscos
| Risco | Como tratar |
|---|---|
| Deploy ou e-mail sai depois de 30/12/2026 | Adiar o início na mesma quantidade de dias (lista de lugares no todo) |
| Trote ou teste consome os 30 pedidos | SQL de suporte no fim do `limite-pedidos.sql` |
| Dono muda para "Apenas no WhatsApp" | Aceitar: ele perde painel e vendas |
| Restaurantes grandes saem | Em 28/02, comparar os 67 avisados: assinaram, ficaram no Free ou pararam |
| Algo dá errado em 29/01 | SQL de desligar no fim do `limite-pedidos.sql`: volta ao normal sem deploy |
