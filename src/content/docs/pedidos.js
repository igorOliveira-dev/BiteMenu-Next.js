// Guias de "Pedidos e atendimento". Formato do texto: src/lib/docsMarkdown.js.
const ORDERS = "src/app/dashboard/tabs/Orders.jsx";

const docs = [
  {
    slug: "pedidos",
    title: "Receber e gerenciar pedidos",
    summary: "Acompanhe os pedidos que chegam pelo cardápio, avance as etapas, marque como pago, edite e finalize.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: null,
    position: 1,
    keywords: "aba pedidos, pedido novo, receber pedido, status do pedido, preparando, pronto, saiu para entrega, pago, pendente, finalizar pedido, excluir pedido, excluir todos os pedidos, limite de pedidos, 30 pedidos, pedido bloqueado, filtros, som de pedido, não estou recebendo pedidos",
    sources: [ORDERS, "src/app/dashboard/tabs/components/orders/OrdersFilter.jsx", "src/lib/staff.js", "src/app/dashboard/Dashboard.jsx", "src/consts/freeOrderLimit.js", "src/app/dashboard/components/FreeOrderLimitNotice.jsx"],
    body: `
Todo pedido feito no seu cardápio aparece na aba [[Pedidos]]. Quando chega um novo, o painel mostra o aviso **Novo pedido recebido!**, o número da aba sobe e, se ligado, toca um som.

![Aba Pedidos com um pedido recebido](/docs-img/pedidos.png)

## O que cada pedido mostra

- Número do pedido (Nº 1, Nº 2...), nome do cliente e horário.
- Valor total e a situação do pagamento: **Pendente** ou **Pago**.
- Serviço (entrega, retirada, no local, mesa) e forma de pagamento.
- Itens com quantidades. Opções e observações aparecem em [[Ver detalhes]].
- A barra de etapas do pedido.

## O caminho de um pedido

1. **Recebido**: o pedido acabou de chegar.
2. **Preparando**: clique na seta para avançar quando começar o preparo ([[Começar preparo]]).
3. **Pronto**: o pedido está pronto para retirar ou entregar.
4. **Saiu para entrega** e **Entregue**: só para pedidos de entrega.
5. Recebeu o dinheiro? Clique em [[Pagar]] para marcar como pago (e em [[Desfazer pagamento]] se marcou errado).
6. Por fim, [[Finalizar]]: o pedido sai da lista e vira uma venda na aba [[Vendas]].

> [!info] Só pedidos finalizados entram nas vendas e nos relatórios. Finalize todos os pedidos concluídos para o seu faturamento ficar certo.

## Ver e editar um pedido

[[Ver detalhes]] abre o pedido completo: dados do cliente, endereço com [[Ver no mapa]], serviço, pagamento, itens, opções e observações. Dá para corrigir qualquer informação, adicionar ou remover itens e opções, e clicar em [[Salvar alterações]].

![Detalhes do pedido](/docs-img/pedido-detalhes.png)

Também na barra de cada pedido: o botão de impressora para [imprimir](/docs/imprimir-pedidos) e a lixeira para [[Excluir pedido]] (pedido de teste ou desistência; não vira venda).

Para limpar a lista de uma vez, o dono clica em [[Excluir todos]], no topo da aba, e confirma (o botão [[Confirmar]] só libera depois de 5 segundos). Isso apaga todos os pedidos, mesmo com filtros ativos, incluindo os pagos, os agendados e os de comandas abertas.

> [!atencao] Pedidos excluídos não viram vendas e não podem ser recuperados no painel. O cliente que pediu com conta continua vendo o pedido no histórico dele, como **Encerrado**. Finalize os concluídos antes de usar [[Excluir todos]].

## Limite de pedidos no Free

A partir de **29/01/2027**, o plano Free inclui **30 pedidos por mês** no painel. Do Plus para cima, não há limite.

- **Passou de 30?** Seus clientes continuam pedindo normalmente e enviando o pedido para o seu WhatsApp.
- **No painel**, o pedido mostra o cliente, o telefone, o total e as etapas. Os itens, o endereço, [[Ver detalhes]], [[Pagar]] e [[Finalizar]] ficam bloqueados.
- **Ao assinar o Plus**, os pedidos bloqueados são liberados na hora.
- **Não entram na conta**: pedidos de [mesa](/docs/mesas), de comanda e os que você registra no [balcão](/docs/pedido-balcao).

A contagem recomeça no dia 1º de cada mês. Excluir ou finalizar um pedido não diminui a contagem. Pedidos recebidos antes de 29/01/2027 não são bloqueados, mas os de janeiro entram na contagem do mês.

> [!dica] O cliente não enviou a mensagem? Clique no telefone dele no pedido bloqueado para chamar no WhatsApp.

## Filtros e resumo

Em [[Filtros]] você busca por nome, telefone ou número do pedido e filtra por serviço, pagamento (pagos / não pagos), status e origem (só mesas). O painel **Resumo** mostra quantos pedidos foram encontrados, o total pago, o total pendente e o ticket médio dos filtros atuais.

## Configurar pedidos

Clique em [[Configurar pedidos]], no topo da aba:

- **Receber pedidos**: [[No site e no WhatsApp]] (padrão: o pedido fica salvo no painel e o cliente confirma pelo WhatsApp), [[Apenas no WhatsApp]] (o pedido não fica salvo no painel) ou [[Não receber pedidos]] (o cardápio vira só vitrine).
- **Taxa de entrega**: decide se a taxa conta como venda.
- **Som de novos pedidos**: toca um som a cada pedido novo.
- **Impressão automática**: imprime cada pedido que chega (plano Pro ou superior).

![Configurar pedidos](/docs-img/configurar-pedidos.png)

> [!atencao] Não está recebendo pedidos? Confira se **Receber pedidos** não está em “Não receber pedidos”, se a loja está aberta ([horários](/docs/horarios)) e se o cliente concluiu o pedido no cardápio.

## Confirmação pelo WhatsApp

Ao finalizar, o cliente envia uma mensagem pronta para o WhatsApp cadastrado em [[Conta]] › **Telefone**, com os itens, o total e um link para acompanhar o pedido. No plano Business você [personaliza essa mensagem](/docs/mensagem-whatsapp).
`,
  },
  {
    slug: "pedido-balcao",
    title: "Lançar um pedido de balcão ou telefone",
    summary: "Registre pedidos feitos no balcão, por telefone ou WhatsApp usando o próprio cardápio, sem digitar item por item.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: null,
    position: 2,
    keywords: "novo pedido, pedido manual, balcão, pedido por telefone, lançar pedido, anotar pedido, registrar pedido do whatsapp",
    sources: [ORDERS, "src/app/menu/[slug]/components/CartDrawer.jsx"],
    body: `
Nem todo pedido vem pelo link. Para registrar um pedido feito no balcão, por telefone ou por mensagem, use o botão [[Novo pedido]] da aba [[Pedidos]].

1. Na aba [[Pedidos]], clique em [[+ Novo pedido]]. O seu cardápio abre numa nova aba, no **modo balcão**.
2. Adicione os itens ao carrinho, com opções e observações, como o cliente faria.
3. Em [[Continuar compra]], escolha o serviço e a forma de pagamento.
4. Nome e telefone são opcionais no modo balcão.
5. Confirme. O pedido vai direto para **Pedidos recebidos**, sem passar pelo WhatsApp.

> [!info] O modo balcão só funciona logado na conta do estabelecimento ou com um login da equipe. Combos, cupons e estoque são aplicados normalmente.

Pedidos registrados no balcão pelo dono não contam para o [limite mensal do Free](/docs/pedidos).

Depois disso, o pedido segue o mesmo caminho dos outros: preparo, pagamento e finalização. Veja [Receber e gerenciar pedidos](/docs/pedidos).
`,
  },
  {
    slug: "imprimir-pedidos",
    title: "Imprimir pedidos",
    summary: "Imprima o pedido completo, a via da cozinha ou a comanda de balcão, em bobina 80 mm, 58 mm ou A4, inclusive automaticamente.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: "pro",
    position: 3,
    keywords: "imprimir, impressora, impressão, térmica, bobina, 80mm, 58mm, a4, bluetooth, rawbt, via da cozinha, cupom do pedido, impressão automática",
    sources: ["src/app/dashboard/tabs/components/print/PrintDocumentButton.jsx", "src/app/dashboard/tabs/components/print/PrintOrderModal.jsx", "src/app/dashboard/tabs/components/print/escpos.js", ORDERS],
    body: `
Com a impressão, cada pedido vira um cupom para a cozinha ou para o entregador, com um clique.

## Imprimir um pedido

1. Na aba [[Pedidos]], clique no ícone de impressora do pedido.
2. Escolha o **Tipo da impressão**: [[Completo]], [[Via da cozinha]] (só itens, opções e observações) ou [[Comanda de balcão]].
3. Escolha o **Formato do papel**: [[Bobina 80mm]], [[Bobina 58mm]] ou [[Folha A4]].
4. Escolha a **Impressora**: [[Navegador (padrão)]], [[Impressora Bluetooth]] ou [[App RawBT (Android)]].
5. Confira a **Prévia do cupom** e clique em [[Imprimir]].

![Janela de impressão do pedido](/docs-img/imprimir.png)

As escolhas ficam salvas para as próximas impressões.

> [!info] Em pedidos em dinheiro com troco, o cupom [[Completo]] mostra **Troco para** (com quanto o cliente vai pagar) e **Levar de troco** (quanto devolver).

## Qual impressora usar

- **Navegador**: funciona com qualquer impressora instalada no computador, inclusive térmicas USB. Abre a janela de impressão do navegador.
- **Impressora Bluetooth**: imprime direto em impressoras térmicas Bluetooth, pelo Chrome no computador ou no Android.
- **App RawBT (Android)**: para celulares Android, com o app RawBT instalado e pareado com a impressora.

## Impressão automática

Em [[Configurar pedidos]], ligue **Imprimir pedidos automaticamente**. Cada pedido novo é impresso assim que chega, com as últimas opções usadas. Deixe o painel aberto no aparelho ligado à impressora.

> [!plano] Impressão de pedidos e impressão automática estão no plano Pro ou superior. No Business, em [[Configurar pedidos]] › [[Ordem da impressão]], você escolhe a ordem das informações no cupom.
`,
  },
  {
    slug: "mensagem-whatsapp",
    title: "Personalizar a mensagem do WhatsApp",
    summary: "Edite o texto que o cliente envia para confirmar o pedido, com tags que inserem itens, total, endereço e mais.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: "business",
    position: 4,
    keywords: "mensagem do whatsapp, texto do pedido, confirmação, personalizar mensagem, tags, emoji, modelo de mensagem",
    sources: ["src/app/dashboard/tabs/WhatsappMessage.jsx", "src/lib/whatsappMessage.js"],
    body: `
Ao finalizar o pedido, o cliente envia uma mensagem de confirmação para o seu WhatsApp. Você pode mudar o texto, os rótulos, a ordem e colocar emojis.

1. Na aba [[Pedidos]], abra [[Configurar pedidos]] e clique em [[Mensagem do WhatsApp]].
2. Em [[Editar]], escreva o texto. Para inserir dados do pedido, use as tags entre chaves.
3. Acompanhe em [[Prévia]] como fica, com um exemplo de pedido de entrega pago no Pix.
4. Salve. Para voltar ao texto original, use [[Restaurar padrão]].

![Editor da mensagem do WhatsApp](/docs-img/mensagem-whatsapp.png)

## Tags disponíveis

- **{itens}**: itens do pedido, com opções e observações
- **{subtotal}**, **{desconto}**, **{cupom}**, **{fidelidade}**, **{frete}** e **{total}**
- **{nome}** e **{telefone}** do cliente
- **{bairro}** e **{endereco}** (só entrega)
- **{pagamento}** e **{troco}**
- **{servico}** e **{agendamento}**
- **{link}**: link para o cliente acompanhar o pedido
- **{estabelecimento}**: o nome da sua loja

As tags são obrigatórias, menos {estabelecimento}: se você apagar uma, a linha padrão dela entra no fim da mensagem, para nenhum dado do pedido se perder. Linhas com tags que ficam vazias (como o frete numa retirada) somem sozinhas.

> [!plano] Disponível no plano Business. Nos outros planos, os pedidos usam a mensagem padrão.
`,
  },
  {
    slug: "mesas",
    title: "Mesas com QR Code",
    summary: "Crie mesas, baixe o QR Code de cada uma e receba pedidos já identificados com o número da mesa.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: null,
    position: 5,
    keywords: "mesa, qr code da mesa, pedido na mesa, salão, garçom, comer no local, limite de mesas, renomear mesa",
    sources: ["src/app/dashboard/tabs/Tables.jsx", "src/app/menu/[slug]/components/CartDrawer.jsx"],
    body: `
Na aba [[Mesas]], cada mesa ganha um QR Code próprio. O cliente escaneia, faz o pedido pelo cardápio e o pedido cai na aba [[Pedidos]] já com o número da mesa, sem precisar de WhatsApp.

![Aba Mesas](/docs-img/mesas.png)

## Criar mesas

1. Abra a aba [[Mesas]] (no topo, deixe selecionado [[Mesas]]) e clique em [[Nova mesa]].
2. Dê um **Nome da mesa** (ex.: “Mesa 1”) ou informe **Quantas mesas criar de uma vez**: elas são numeradas em sequência.
3. Confirme.

## Imprimir o QR Code

Em cada mesa, clique em [[Ver QR Code]] e baixe a imagem. Imprima e cole na mesa, num display ou num adesivo. Também dá para [[Renomear mesa]] e [[Remover mesa]].

> [!plano] Limite de mesas: Free 5, Plus 15, Pro 100 e Business sem limite. Mesas acima do limite do plano ficam desabilitadas até você mudar de plano.

## Como chegam os pedidos de mesa

Pedidos de mesa aparecem em [[Pedidos]] com a mesa indicada. Use o filtro **Origem** › **Somente pedidos em mesas** para ver só eles. O pagamento costuma ser feito no fim: marque [[Pagar]] e [[Finalizar]] quando o cliente fechar a conta.

Pedidos de mesa não contam para o [limite mensal do Free](/docs/pedidos).

Quer uma conta separada por cliente, mesmo na mesma mesa? Veja [Comandas com QR Code](/docs/comandas).
`,
  },
  {
    slug: "comandas",
    title: "Comandas com QR Code",
    summary: "Entregue uma comanda a cada cliente: ele pede e vê a conta pela câmera, e você fecha cada conta no painel.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: "business",
    position: 6,
    keywords: "comanda, cartão comanda, conta individual, fechar conta, consumo, bar, pedido na mesa, qr code comanda, tablet",
    sources: ["src/app/dashboard/tabs/Comandas.jsx", "src/app/menu/[slug]/components/ComandaBillModal.jsx"],
    body: `
Com as comandas, cada cliente recebe um cartão com QR Code na chegada. Para pedir ou ver a conta, ele mostra a comanda para a câmera (no próprio celular ou num tablet da mesa). Cada comanda tem a sua conta, que você fecha no painel.

## Criar e imprimir as comandas

1. Abra a aba [[Mesas]] e, no topo, troque para [[Comandas]].
2. Ligue **Usar comandas**. Com ela ligada, quem pede pelo QR Code da mesa precisa ler a comanda; desligada, a mesa funciona como antes.
3. Clique em [[+ Comandas]], escolha a **Quantidade** e clique em criar. Cada comanda ganha um número e um QR Code.
4. Clique em [[Imprimir todas]], recorte e entregue uma a cada cliente na chegada.

![Comandas no painel](/docs-img/comandas.png)

## Ativar o uso das comandas

Ligue **Usar comandas**. Com a opção ligada, pedidos feitos pelo QR Code da mesa (ou por um tablet) só são enviados depois que o cliente lê a comanda. Desligada, a mesa funciona como antes.

## Como o cliente usa

1. Escaneia o QR Code da mesa e monta o pedido no cardápio.
2. Ao confirmar, aponta a comanda para a câmera. O pedido vai para a conta daquela comanda.
3. A qualquer momento, em [[Ver conta da comanda]], mostra a comanda e vê o que já consumiu e o total.

## Fechar a conta

1. Na lista de comandas, veja o total **Em consumo** de cada uma. Use [[Atualizar contas]] para ver os últimos pedidos.
2. Clique na conta da comanda, confira os pedidos e os descontos e escolha a **Forma de pagamento**.
3. Confirme o fechamento: os pedidos ficam como pagos e a comanda fica livre para o próximo cliente.

> [!dica] Precisa corrigir um pedido da conta (item, quantidade, preço)? Clique em [[Editar]] no pedido: ele abre em [[Pedidos]]. Ao salvar, a conta da comanda já mostra os valores novos.

> [!atencao] Uma comanda com conta aberta não pode ser removida. Feche a conta antes.
`,
  },
  {
    slug: "agendamento",
    title: "Pedidos agendados e a Agenda",
    summary: "Deixe o cliente escolher dia e horário da entrega ou retirada e acompanhe tudo num calendário.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: "business",
    position: 7,
    keywords: "agendar pedido, agendamento, encomenda, pedido para outro dia, data e hora, antecedência, agenda, calendário, bolo por encomenda",
    sources: ["src/app/dashboard/tabs/Schedule.jsx", "src/app/dashboard/tabs/ConfigMenu.jsx", "src/lib/schedule.js"],
    body: `
Com o agendamento, o cliente escolhe o dia e o horário em que quer receber ou retirar o pedido, sempre dentro do seu horário de funcionamento. Ideal para encomendas, bolos e marmitas.

## Ativar

1. Em [[Configurar cardápio]] › **Serviços e entrega**, encontre **Agendamento de pedidos**.
2. Escolha o modo:
- **Desativado**: pedidos só para agora.
- **Opcional**: o cliente escolhe entre pedir para agora ou agendar.
- **Só agendamento**: todo pedido precisa de dia e horário.
3. Defina a **Antecedência mínima** (em minutos, horas ou dias): o tempo que você precisa para preparar.
4. Clique em [[Salvar tudo]].

> [!atencao] Pedidos agendados são pagos com **PIX com chave** ou na entrega, não com o Pix online (a cobrança online expira antes do horário). Cadastre a sua chave em [Formas de pagamento](/docs/formas-de-pagamento).

## Acompanhar na Agenda

Com o agendamento ligado, aparece a aba [[Agenda]] (no computador). Ela mostra um calendário com a quantidade de pedidos em cada dia e a lista **Próximos agendamentos**. Clique num dia para ver os pedidos e em [[Abrir em Pedidos]] para tratar o pedido normalmente.

O horário agendado também aparece no pedido, na mensagem do WhatsApp e na impressão.
`,
  },
  {
    slug: "chat-com-clientes",
    title: "Chat com clientes",
    summary: "Converse com o cliente sobre cada pedido, direto pelo pedido, e escolha se o caixa também pode responder.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: null,
    position: 8,
    keywords: "chat, conversa, mensagem, falar com cliente, responder cliente, atendimento, ativar chat, chat no caixa, chat do pedido, botão conversar, mensagens não lidas, conversa sumiu, conversa apagada",
    sources: ["src/app/dashboard/tabs/Chat.jsx", "src/app/dashboard/tabs/Orders.jsx", "src/components/OrderChat.jsx", "src/components/ChatThread.jsx", "src/app/dashboard/tabs/ConfigMenu.jsx", "src/app/dashboard/tabs/Team.jsx", "src/app/equipe/page.jsx", "src/lib/chat.js"],
    body: `
Com o chat, você e o cliente conversam sobre um pedido sem sair do Bite Menu: avisar que um item acabou, confirmar o endereço, tirar uma dúvida. Cada pedido tem a própria conversa. O chat começa desligado e está disponível em todos os planos.

## Ativar o chat

1. Abra [[Configurar cardápio]] › **Atendimento ao cliente**.
2. Em **Chat do Bite Menu**, marque **Ativado**.
3. Clique em [[Salvar tudo]] e confirme.

![Seção Atendimento ao cliente](/docs-img/config-atendimento.png)

Os pedidos feitos com conta ganham o botão [[Conversar]], para você e para o cliente, e o painel ganha a aba [[Chat]]. No cardápio nada muda: a conversa só existe depois do pedido.

## Conversar pelo pedido

1. Abra a aba [[Pedidos]] e encontre o pedido.
2. Toque em [[Conversar]]. Um número vermelho no botão mostra as mensagens que você ainda não leu.
3. Escreva a mensagem e envie.

![Conversa aberta a partir do pedido](/docs-img/chat-pedido.png)

Você ou o cliente podem começar. O cliente lê e responde em [bitemenu.com.br/conta](/conta), aba **Meus pedidos**, no próprio pedido.

> [!atencao] O cliente não recebe notificação no celular nem e-mail. Para algo urgente, use o WhatsApp ou o telefone do pedido.

## Ver todas as conversas

A aba [[Chat]] reúne as conversas de todos os pedidos, com o número do pedido e o nome do cliente. É por ela que você continua a conversa de um pedido já finalizado, que saiu da aba [[Pedidos]]. No celular, ela fica em [[Mais opções]], o último botão da barra de baixo.

![Aba Chat com as conversas dos pedidos](/docs-img/chat.png)

Quando chega mensagem e você está em outra aba do painel, aparece o aviso **Nova mensagem no chat!**. Ele toca um som se o **Som de novos pedidos** estiver ligado em [[Configurar pedidos]].

## Quais pedidos têm chat

O pedido precisa estar ligado à [conta do cliente](/docs/conta-de-cliente). Por isso, não têm chat:

- pedidos feitos sem entrar na conta e pedidos de balcão;
- pedidos pagos com Pix online;
- pedidos de cardápios que recebem só pelo WhatsApp.

> [!dica] Para que mais pedidos tenham chat, [exija a conta para finalizar](/docs/conta-obrigatoria).

## Deixar o caixa responder

1. Abra [[Conta]] › [[Equipe]].
2. Confira se a **Tela do caixa** está ligada.
3. Ligue **Chat no caixa**.

Os logins de caixa ganham o botão [[Conversar]] nos pedidos e a aba [[Chat]]. A opção vale para todos os caixas; cozinha e entregador não veem o chat. O cliente vê as respostas em nome do estabelecimento, sem o nome de quem respondeu.

Quando o caixa abre uma conversa, ela também fica lida para você. Para tirar o acesso, desligue a opção.

> [!plano] Os logins da equipe, incluindo o chat no caixa, pedem o plano Business. Veja [Logins da equipe](/docs/equipe).

## Quando as conversas são apagadas

Cada conversa é apagada sozinha depois de **7 dias sem mensagens**. Uma mensagem nova, sua ou do cliente, reinicia o prazo.

> [!atencao] Conversas apagadas não podem ser recuperadas. Anote fora do chat o que precisar guardar.

## Desativar o chat

Em **Atendimento ao cliente**, marque **Desativado** e salve. O botão sai dos pedidos e as conversas deixam de aparecer para você e para o cliente. Se você reativar antes dos 7 dias, elas voltam.

## Problemas comuns

- **Um pedido não tem o botão Conversar**: confira se você salvou a opção e veja [quais pedidos têm chat](#quais-pedidos-tem-chat).
- **Aparece “Este pedido não aceita mais mensagens”**: o pedido foi excluído ou finalizado há muito tempo. Uma conversa nova só pode começar até 7 dias depois da data do pedido.
- **O caixa não vê o chat**: precisam estar ligados o chat, a **Tela do caixa** e o **Chat no caixa**.
- **Uma conversa sumiu**: ela passou 7 dias sem mensagens.
`,
  },
  {
    slug: "conta-obrigatoria",
    title: "Exigir conta para finalizar o pedido",
    summary: "Escolha se qualquer pessoa pode pedir ou se o cliente precisa entrar na conta do Bite Menu antes de finalizar.",
    category: "pedidos",
    audience: "estabelecimento",
    plan: null,
    position: 9,
    keywords: "exigir conta, conta obrigatória, login obrigatório, login para pedir, cadastro do cliente, pedido falso, trote, cliente sem conta, identificar cliente",
    sources: ["src/app/dashboard/tabs/ConfigMenu.jsx", "src/app/menu/[slug]/components/CartDrawer.jsx", "src/app/login/page.jsx"],
    body: `
Por padrão, qualquer pessoa faz pedidos no seu cardápio sem se cadastrar. Se preferir, você pode exigir que o cliente tenha uma conta no Bite Menu, que é grátis. Disponível em todos os planos.

## Ativar

1. Abra [[Configurar cardápio]] › **Atendimento ao cliente**.
2. Em **Conta do cliente para finalizar o pedido**, marque **Obrigatória**.
3. Clique em [[Salvar tudo]] e confirme.

![Opções de chat e de conta do cliente](/docs-img/config-atendimento.png)

## O que muda para o cliente

1. Ele vê o cardápio e monta o carrinho normalmente, sem entrar.
2. Ao tocar em [[Continuar compra]], vai para o login. Quem ainda não tem conta toca em **Registre-se**.
3. Depois de entrar, volta ao cardápio com o carrinho guardado e a compra aberta para terminar.

Quem já está na conta não percebe diferença.

## Onde a conta não é exigida

- **Pedidos de balcão**, lançados por você ou pela equipe ([veja como](/docs/pedido-balcao)).
- **Pedidos com comanda**, já que o tablet da mesa pode ser usado por várias pessoas ([veja como](/docs/comandas)).

Nas [mesas com QR Code](/docs/mesas) sem comanda, a conta é exigida.

## Vale a pena?

- **Vantagens**: você pode [conversar com o cliente](/docs/chat-com-clientes) sobre o pedido, ele fica no histórico do cliente, os dados dele vêm preenchidos nas próximas compras e as compras contam para a [fidelidade](/docs/fidelidade).
- **Cuidado**: é uma etapa a mais para quem pede pela primeira vez, e alguns clientes podem desistir.

> [!dica] Teste em uma janela anônima: coloque um item no carrinho e toque em [[Continuar compra]].
`,
  },
];

export default docs;
