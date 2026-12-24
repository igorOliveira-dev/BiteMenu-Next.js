// Guias para clientes (quem pede pelo cardápio). Formato do texto: src/lib/docsMarkdown.js.
const CART = "src/app/menu/[slug]/components/CartDrawer.jsx";

const docs = [
  {
    slug: "fazer-pedido",
    title: "Como fazer um pedido pelo cardápio",
    summary: "Escolha os itens, monte o carrinho, informe entrega ou retirada, pague e confirme pelo WhatsApp.",
    category: "cliente-pedidos",
    audience: "cliente",
    plan: null,
    position: 1,
    keywords: "como pedir, fazer pedido, comprar, carrinho, finalizar pedido, delivery, retirada, endereço, troco, pagar, confirmar no whatsapp, cupom, não consigo pedir, loja fechada",
    sources: [CART, "src/app/menu/[slug]/components/MenuShell.jsx", "src/app/menu/[slug]/components/VariationPicker.jsx"],
    body: `
Você não precisa baixar aplicativo: é só abrir o link ou o QR Code do estabelecimento. Alguns estabelecimentos pedem uma [conta de cliente](/docs/conta-de-cliente), que é grátis, para finalizar o pedido.

## 1. Escolha os itens

1. Navegue pelas categorias no topo ou use a busca **Buscar item do cardápio**.
2. Toque no item para ver a foto, a descrição e as opções.
3. Escolha as opções (tamanho, adicionais) e, se quiser, escreva um **Comentário** (ex.: “sem cebola”).
4. Ajuste a quantidade e toque em [[Adicionar ao carrinho]].

![Escolhendo o item e os adicionais|celular](/docs-img/cel-item-opcoes.png)

## 2. Confira o carrinho

Toque em [[Carrinho]], no canto da tela. Lá você muda quantidades, remove itens e aplica um **Cupom de desconto**, se tiver. Depois, toque em [[Continuar compra]].

![Carrinho com os itens escolhidos|celular](/docs-img/cel-carrinho.png)

Se o estabelecimento exigir conta, aparece o login: entre ou toque em **Registre-se**. Depois você volta ao pedido, com o carrinho guardado.

## 3. Escolha como receber

Escolha **Entrega**, **Retirada** ou **Comer no local** (as opções dependem do estabelecimento).

![Escolha do serviço|celular](/docs-img/cel-servico.png)

Na entrega, informe o endereço:

- Se o estabelecimento cobra por bairro, escolha o seu bairro na lista.
- Se cobra por distância, digite o endereço e toque em [[Calcular taxa de entrega]] ou em [[Usar minha localização]].

## 4. Seus dados e o pagamento

1. Informe seu **nome** e **telefone** de contato.
2. Escolha a **forma de pagamento**. No dinheiro, diga se precisa de troco e para quanto.
3. Toque em [[Confirmar]].

![Dados e forma de pagamento|celular](/docs-img/cel-dados.png)

- **PIX com chave**: aparece a chave do estabelecimento para copiar e pagar no app do banco.
- **Pix online**: aparece um QR Code e o código copia e cola. Pague e aguarde a confirmação na tela, sem fechá-la. Se o Pix expirar, toque em [[Gerar novo Pix]].

## 5. Confirme no WhatsApp

Na última tela, toque em [[Enviar confirmação]]. O WhatsApp abre com a mensagem do pedido pronta para o estabelecimento: é só enviar. A mensagem traz um link para você acompanhar o pedido.

![Confirmação no WhatsApp|celular](/docs-img/cel-whatsapp.png)

> [!dica] Crie uma [conta de cliente](/docs/conta-de-cliente) para seus dados virem preenchidos nos próximos pedidos e para acompanhar o andamento.

## Falar com o estabelecimento

Se o estabelecimento usa o chat, o botão [[Conversar]] aparece no seu pedido, em **Meus pedidos**. Veja [como conversar sobre um pedido](/docs/conversar-com-estabelecimento).

## Não consigo finalizar. E agora?

- **“Está fechado no momento”**: o pedido só pode ser feito no horário de funcionamento, que aparece no topo do cardápio.
- **Valor mínimo**: alguns estabelecimentos têm um valor mínimo de pedido.
- **Bairro ou endereço fora da área de entrega**: escolha retirada ou fale com o estabelecimento.
- **Estoque insuficiente**: algum item acabou; diminua a quantidade ou escolha outro.
- **Cupom inválido ou expirado**: confira o código, a validade e o valor mínimo.
- **“O cardápio foi atualizado”**: um item do seu carrinho mudou de preço ou saiu do cardápio. O carrinho já fica corrigido: confira o novo total e toque em [[Continuar compra]] de novo.
- **Não foi possível conferir os preços**: verifique sua internet e toque em [[Confirmar]] outra vez.
`,
  },
  {
    slug: "pedir-na-mesa",
    title: "Pedir na mesa com QR Code e comanda",
    summary: "Escaneie o QR Code da mesa, faça o pedido sem esperar o garçom e acompanhe a conta da sua comanda.",
    category: "cliente-pedidos",
    audience: "cliente",
    plan: null,
    position: 2,
    keywords: "mesa, qr code da mesa, pedir no restaurante, comanda, ver conta, minha conta, fechar conta, tablet",
    sources: [CART, "src/app/menu/[slug]/components/ComandaBillModal.jsx"],
    body: `
Em estabelecimentos com QR Code nas mesas, você faz o pedido pelo celular e ele chega direto na cozinha, já com o número da sua mesa.

## Pedir pela mesa

1. Aponte a câmera do celular para o QR Code da mesa e abra o link.
2. Escolha os itens e monte o carrinho, como em [qualquer pedido](/docs/fazer-pedido).
3. Confirme o pedido. Ele vai direto para o estabelecimento, sem precisar de WhatsApp.

## Se o estabelecimento usa comandas

Algumas casas entregam uma **comanda com QR Code** na chegada. Ela identifica a sua conta.

1. Ao confirmar o pedido, aparece a câmera: **aponte o QR Code da comanda**. A leitura é automática.
2. Para ver o que já pediu, abra o carrinho e toque em [[Ver conta da comanda]]. Mostre a comanda para a câmera e veja os pedidos, os descontos e o total.
3. Para pagar, chame um atendente e apresente a comanda.

> [!atencao] Guarde a comanda até o fim: é ela que identifica o que você consumiu.
`,
  },
  {
    slug: "conversar-com-estabelecimento",
    title: "Conversar com o estabelecimento sobre um pedido",
    summary: "Envie mensagens sobre o seu pedido e leia as respostas em Meus pedidos.",
    category: "cliente-pedidos",
    audience: "cliente",
    plan: null,
    position: 3,
    keywords: "chat, conversa, mensagem, falar com o restaurante, falar com a loja, tirar dúvida, problema no pedido, mudar pedido, contato, resposta, conversa sumiu, conversa apagada",
    sources: ["src/app/conta/components/OrdersHistory.jsx", "src/components/OrderChat.jsx", "src/components/ChatThread.jsx", "src/lib/chat.js"],
    body: `
Alguns estabelecimentos respondem pelo chat do Bite Menu. Quando ele está ativo, cada pedido feito com a sua [conta de cliente](/docs/conta-de-cliente) tem o botão [[Conversar]].

## Enviar uma mensagem

1. Entre em [bitemenu.com.br/conta](/conta) e abra **Meus pedidos**.
2. No pedido, toque em [[Conversar]].
3. Escreva a mensagem e envie.

![Conversa sobre um pedido|celular](/docs-img/cel-chat.png)

Cada pedido tem a própria conversa, e o estabelecimento também pode começar.

## Ver a resposta

A resposta aparece na mesma conversa. Um número vermelho no ícone de **Meus pedidos** e no botão [[Conversar]] mostra as mensagens novas.

O Bite Menu não avisa por e-mail nem por notificação no celular: volte a **Meus pedidos** para conferir.

> [!atencao] Cada conversa é apagada depois de **7 dias sem mensagens**. Ela também deixa de aparecer se o estabelecimento desativar o chat.

## Não encontrei o botão

- O estabelecimento não ativou o chat.
- O pedido foi feito sem entrar na conta, foi pago com Pix online ou foi enviado só pelo WhatsApp.
- O pedido foi feito há mais de 7 dias e já foi finalizado, ou foi excluído pelo estabelecimento.

Nesses casos, use os contatos que aparecem no cardápio, como o WhatsApp.
`,
  },
  {
    slug: "conta-de-cliente",
    title: "Conta de cliente: cadastro e acompanhamento de pedidos",
    summary: "Crie sua conta grátis para acompanhar pedidos em tempo real, ver o histórico e não digitar seus dados de novo.",
    category: "cliente-conta",
    audience: "cliente",
    plan: null,
    position: 1,
    keywords: "conta de cliente, cadastro, criar conta, entrar, login, acompanhar pedido, status do pedido, onde está meu pedido, histórico, meus pedidos, dados pessoais, endereço salvo",
    sources: ["src/app/register/page.jsx", "src/app/conta/page.jsx", "src/app/conta/components/OrdersHistory.jsx", "src/app/conta/components/PersonalInfo.jsx", "src/app/pedido/[id]/page.jsx"],
    body: `
A conta de cliente é gratuita e serve para qualquer cardápio do Bite Menu.

## Criar a conta

1. Em qualquer cardápio, toque em [[Entrar]], no topo, e depois em **Registre-se**. Ou acesse [bitemenu.com.br/register?tipo=cliente](/register?tipo=cliente).
2. Confira se a opção **Cliente** está selecionada no topo do formulário.
3. Preencha nome, telefone, CEP, e-mail e senha e aceite os termos.

![Cadastro de cliente](/docs-img/cadastro-cliente.png)

Depois do cadastro você volta para o cardápio em que estava. No fim de um pedido, o cardápio também oferece **Guarde este pedido**: crie a conta ali e o pedido já entra no seu histórico.

## Acompanhar um pedido

- Pelo link **Acompanhe o pedido** que vai na mensagem do WhatsApp.
- No cardápio, em [[Carrinho]] › [[Meus pedidos]], com os pedidos recentes naquele estabelecimento e o botão [[Acompanhar pedido]].
- Na sua conta, em [bitemenu.com.br/conta](/conta), aba **Meus pedidos**.

Os pedidos **Em andamento** mostram a etapa atual (recebido, preparando, pronto, saiu para entrega, entregue) e se atualizam sozinhos.

Os anteriores ficam no histórico. Se o estabelecimento remover um pedido do painel dele, você continua vendo esse pedido, como **Encerrado**.

![Meus pedidos na conta de cliente|celular](/docs-img/cel-conta-cliente.png)

## Conversar sobre um pedido

Se o estabelecimento usa o chat, o pedido tem o botão [[Conversar]]. Veja [como funciona](/docs/conversar-com-estabelecimento).

## Seus dados

Em [[Dados pessoais]] você salva nome, telefone e endereço de entrega. Eles preenchem os próximos pedidos automaticamente.

## Excluir a conta

Em [bitemenu.com.br/conta](/conta), use [[Excluir minha conta]]. Os dados são apagados em até 15 dias.
`,
  },
  {
    slug: "fidelidade-cliente",
    title: "Juntar compras na fidelidade",
    summary: "Como participar do programa de fidelidade de um estabelecimento e usar o prêmio.",
    category: "cliente-conta",
    audience: "cliente",
    plan: null,
    position: 2,
    keywords: "fidelidade, cartão fidelidade, pontos, prêmio, ganhar item grátis, desconto, compras, progresso",
    sources: ["src/app/menu/[slug]/components/LoyaltyBanner.jsx", "src/app/conta/components/LoyaltyCards.jsx", "src/lib/loyalty.js"],
    body: `
Alguns estabelecimentos têm programa de fidelidade: a cada tantas compras, a próxima sai com um prêmio (um item grátis ou um desconto). O cardápio mostra uma faixa **Programa de fidelidade** com a regra.

## Participar

1. No cardápio, toque em [[Entre para participar]] e entre na sua [conta de cliente](/docs/conta-de-cliente) (ou crie uma).
2. Faça os pedidos logado. Cada compra **finalizada pelo estabelecimento** enche um traço da barra de progresso.

## Usar o prêmio

Quando a barra completa, a próxima compra sai com o prêmio:

- **Item grátis**: ao colocar o item no carrinho, uma unidade sai de graça.
- **Desconto**: entra sozinho no carrinho. Pode exigir um valor mínimo de compra.

Em [bitemenu.com.br/conta](/conta), aba **Fidelidades**, você vê o progresso em todos os estabelecimentos.

> [!info] Se aparecer **Bloqueada**, o estabelecimento está sem acesso ao programa no momento. Seu progresso fica guardado e volta a valer quando ele for liberado.
`,
  },
  {
    slug: "descobrir",
    title: "Encontrar estabelecimentos no Descobrir",
    summary: "Procure restaurantes, lanchonetes e deliveries perto de você e abra o cardápio direto.",
    category: "cliente-conta",
    audience: "cliente",
    plan: null,
    position: 3,
    keywords: "descobrir, restaurantes perto de mim, buscar restaurante, delivery perto, encontrar lanchonete, cidade, bairro, distância",
    sources: ["src/app/descobrir/page.jsx", "src/lib/discover.js"],
    body: `
O [Descobrir](/descobrir) reúne os estabelecimentos que usam o Bite Menu.

1. Abra [bitemenu.com.br/descobrir](/descobrir).
2. Na primeira vez, informe onde você está em [[Informar meu endereço]] (ou use a localização do celular). Os estabelecimentos da sua cidade aparecem primeiro, por distância.
3. Busque por **comida ou nome do estabelecimento** e por **cidade ou bairro**.
4. Ajuste a **Distância máxima**, se quiser.
5. Toque num estabelecimento para abrir o cardápio e fazer o pedido.

![Descobrir estabelecimentos|celular](/docs-img/cel-descobrir.png)

O endereço informado também preenche seus pedidos e, se você tiver conta, fica salvo nela. Para mudar, toque em **trocar** ao lado de **Perto de**.

> [!info] É dono de um estabelecimento e quer aparecer aqui? Veja [Aparecer no Descobrir](/docs/descobrir-estabelecimento).
`,
  },
];

export default docs;
