# tasks/

Planos, tarefas e SQL manual do Supabase, separados por funcionalidade. O SQL daqui é rodado à mão no SQL Editor
(regra do `CLAUDE.md`: integrações com o Supabase não são alteradas direto pelo código).

| Pasta | O que tem |
|---|---|
| `descobrir/` | Tela Descobrir, endereço e histórico do cliente no banco: plano, tarefas, avaliações, registro de mudanças, status de Descobrir no banner do painel (`descobrir-status-*`) e SQL (`descobrir.sql`, `profile-address.sql`, `orders-customer.sql`) |
| `login-usuario/` | Conta de cliente separada da de dono: plano, tarefas e SQL (`account-type.sql`, `account-type-menu-guard.sql`, `profile-cep.sql`) |
| `identidade-visual/` | Nova identidade visual (em andamento): `plan.md`, `todo.md` e o resumo |
| `fluidez/` | Movimento e curvas G2 do painel e do cardápio (modais, abas, compra, edição): resumo de como usar |
| `landing-login/` | Botão "Entrar" no navbar da landing e fechamento da identidade visual: plano e tarefas |
| `cardapio-visual/` | Identidade visual nos elementos do cardápio público (3 layouts e carrinho): plano, tarefas e resumo |
| `cta-conta/` | Convite para o visitante criar conta de cliente no checkout do cardápio: plano e tarefas |
| `fidelidade/` | Programa de fidelidade (item grátis ou desconto após N compras; faixa no cardápio, aba Fidelidades em `/conta`) e quantidade no carrinho: plano, tarefas e SQL (`fidelidade.sql`) |
| `landing-ia/` | Landing page do estabelecimento gerada pela IA (`/site/[slug]`, aba Landing page; só admin por enquanto): plano, tarefas e SQL (`landing-ia.sql`); opção de o Descobrir abrir a landing ou o cardápio (`landing-descobrir-*`) |
| `dropdown/` | Todos os `<select>` nativos trocados pelo `Select` (`src/components/Select.jsx`) no visual do Bite Menu: resumo |
| `landing-ia/` | Landing page do estabelecimento gerada pela IA (`/site/[slug]`, aba Landing page; só admin por enquanto): plano, tarefas e SQL (`landing-ia.sql`) |
| `cardapio-ia/` | Cardápio criado pela IA a partir de foto/PDF, uma vez por usuário (passo 3 do `/getstart` e aviso no painel): resumo e SQL (`cardapio-ia.sql`, rodar antes do deploy) |
| `atendente-ia/` | Atendente IA no cardápio (pedido por conversa, Enterprise; só admin por enquanto): plano, custos, testes e SQL (`atendente-ia.sql`) |
| `layout-personalizado/` | Layout do cardápio montado por blocos, com HTML/CSS por IA e painel (Enterprise; só admin por enquanto): plano, tarefas e SQL (`layout-personalizado.sql`) |
| `linktree/` | Linktree do estabelecimento (`/links/[slug]`, aba Links, opção no Descobrir; só admin por enquanto): plano, tarefas, resumo e SQL (`linktree.sql`, rodar antes do deploy) |
| `insights-ia/` | Insights com IA no Dashboard de vendas completo (sugestões para vender mais; Enterprise e admin): plano e tarefas (sem SQL) |
| `limite-pedidos/` | Limite de 30 pedidos por mês no Free a partir de 29/01/2027, com aviso de 30 dias no painel e alguns por e-mail: plano, tarefas e SQL (`limite-pedidos.sql`, rodar antes do deploy) |
| `chat/` | Chat de cada pedido entre estabelecimento e cliente (apagado após 7 dias sem mensagens) e opção de exigir conta para finalizar o pedido: resumo e SQL (`chat.sql` e depois `chat-pedidos.sql`, rodar antes do deploy) |
| `acompanhar-pedido/` | Cliente acompanha o pedido em `/conta` e link `/pedido/<id>` na mensagem do WhatsApp: SQL (`acompanhar-pedido.sql`); pedido excluído pelo dono continua no histórico do cliente (`pedidos-excluidos.sql`, rodar antes do deploy) |
| `seguranca/` | Auditoria, funções e policies de segurança (`security-0` a `security-2`, nessa ordem) |
| `sql/` | SQL avulso de funcionalidades sem plano aqui: exclusão de conta, lembrete de boleto, NFS-e, resumo de pedidos, remarketing, tempo de entrega |
| `docs/` | Central de ajuda `/docs` (guias, busca, prints) e edição/revisão em `/admin/docs`: resumo e SQL (`docs.sql`, rodar à mão) |
| `archive/` | Planos concluídos |
| `brand-bite-menu/` | Imagens da marca (logo e banners); fica na raiz por não ser `.md` nem `.sql` |

Só `.md` e `.sql` vão para as pastas de funcionalidade; outros arquivos e pastas ficam na raiz de `tasks/`.
Plano novo: criar uma pasta para a funcionalidade, com `<nome>-plan.md`, `<nome>-todo.md` e os `.sql` dela.
