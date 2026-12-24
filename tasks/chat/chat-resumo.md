# Chat dos pedidos e conta obrigatória — resumo

As duas opções ficam em Configurações do cardápio › Atendimento ao cliente, desligadas por padrão e em todos os planos.

## Chat (`menus.chat_enabled`)

- Uma conversa por pedido (`chat_conversations.order_id`), aberta pelo botão Conversar do próprio pedido. O cardápio não tem chat.
- Cliente: em `/conta?aba=pedidos`. Dono: no cartão da aba Pedidos. Qualquer um dos dois começa.
- A aba Chat do painel lista as conversas de todos os pedidos: é o acesso às dos finalizados, que saem da aba Pedidos.
- Caixa: igual ao dono, só com `menus.cashier_chat_enabled` (Conta › Equipe › Chat no caixa, desligado por padrão; exige Business e a tela do caixa ativada). Cozinha e entregador não têm acesso.
- Só em pedido com `customer_id`. Ficam sem chat: pedido sem conta, balcão, Pix online (o checkout da ValidaPay não grava `customer_id`) e cardápio "só WhatsApp" (pedido não é salvo).
- Finalizar não apaga a conversa. Conversa nova em pedido finalizado só até 7 dias depois da data do pedido.
- 7 dias sem mensagem nova: a conversa some das telas na hora (RLS) e do banco em até 1 hora (`pg_cron`, `chat-cleanup`).
- Desativar esconde tudo dos dois lados; o que já existe é apagado pelo mesmo prazo de 7 dias.
- Gravação só pelas funções `chat_send` e `chat_mark_read`. Limite de 20 mensagens por minuto por cliente.
- Atualização por consulta periódica (5 s com a conversa aberta), como os pedidos. Sem Realtime.

## Conta obrigatória (`menus.require_account`)

- "Continuar compra" sem login leva a `/login?next=/menu/<slug>?finalizar=1`; login ou cadastro voltam com a compra aberta.
- Não vale para balcão nem comanda (tablet compartilhado). Conferida só no navegador, como cupom e fidelidade.

## Manual (não é código)

1. Rodar `chat.sql` e depois `chat-pedidos.sql` no SQL Editor do Supabase, **antes** do deploy. O segundo apaga as conversas do formato antigo (uma por cliente, sem pedido).
2. Avaliar incluir o prazo de 7 dias das conversas na seção 10 da Política de Privacidade.
