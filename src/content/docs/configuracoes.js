// Guias de "Configurações da loja". Formato do texto: src/lib/docsMarkdown.js.
const CONFIG = "src/app/dashboard/tabs/ConfigMenu.jsx";
const STATES = "src/app/dashboard/StatesManager.jsx";

const docs = [
  {
    slug: "configuracoes-basicas",
    title: "Configurações básicas do cardápio",
    summary: "Nome, descrição, endereço, link do cardápio e moeda: o essencial que o cliente vê no topo da sua página.",
    category: "configuracoes",
    audience: "estabelecimento",
    plan: null,
    position: 1,
    keywords: "configurar cardápio, informações básicas, nome da loja, descrição, endereço, cep, link, slug, url, moeda, dados da loja",
    sources: [CONFIG, STATES, "src/components/AddressFields.jsx"],
    body: `
Todas as configurações da loja ficam num só lugar: [[Configurar cardápio]], no painel da direita da aba Cardápio (no celular, no botão flutuante). A tela é dividida em seções que abrem com um clique: **Informações básicas**, **Serviços e entrega**, **Atendimento ao cliente**, **Pagamentos**, **Aparência** e **Horários**. Cada uma mostra um resumo do que está configurado (ex.: “3 serviços · frete fixo”).

![Tela Configurações do cardápio](/docs-img/config-basico.png)

> [!dica] Use o campo **Pesquisar configuração** no topo: digite “pix”, “horário” ou “taxa de entrega” e só a seção certa aparece.

## Informações básicas

- **Nome do estabelecimento**: aparece em destaque no topo do cardápio.
- **Descrição**: uma frase sobre o negócio, logo abaixo do nome (ex.: “Lanches, porções e bebidas”).
- **Endereço**: digite o CEP e rua, bairro, cidade e UF se preenchem; complete com o número. O campo mostra **Como aparece no cardápio** e permite [[Abrir no Google Maps]] para conferir.
- **Aparecer em Descobrir**: coloca a loja na vitrine de estabelecimentos do Bite Menu ([saiba mais](/docs/descobrir-estabelecimento)).
- **Link do cardápio**: a parte final do endereço, em bitemenu.com.br/menu/**seu-link**. Use letras minúsculas, números e hífen.
- **Moeda**: a moeda dos preços do cardápio.

## Salvar

As mudanças desta tela não são gravadas campo a campo. Quando terminar, use [[Salvar tudo]] no quadro **Alterações não salvas**. Antes de salvar, [[Ver alterações]] lista tudo o que mudou e deixa reverter item por item.

> [!atencao] Se você mudar o **Link do cardápio**, o link antigo para de funcionar. QR Codes já impressos com o link antigo também. Gere e imprima o [QR Code](/docs/compartilhar-cardapio) de novo.

## Próximas configurações

- [Aparência: logo, banner, cores e estilo](/docs/aparencia)
- [Horários de funcionamento e abertura da loja](/docs/horarios)
- [Entrega, retirada e taxas](/docs/entrega-e-taxas)
- [Formas de pagamento e chave PIX](/docs/formas-de-pagamento)
- [Chat com clientes](/docs/chat-com-clientes)
- [Exigir conta para finalizar o pedido](/docs/conta-obrigatoria)
`,
  },
  {
    slug: "aparencia",
    title: "Logo, banner, cores e estilo do cardápio",
    summary: "Troque a logo e o banner, ajuste o enquadramento, escolha as cores e o estilo de exibição dos itens.",
    category: "configuracoes",
    audience: "estabelecimento",
    plan: null,
    position: 2,
    keywords: "aparência, visual, personalizar, logo, logotipo, banner, capa, cores, paleta, sugerir cores, layout, estilo, lista, grade, marca d'água",
    sources: [CONFIG, "src/app/dashboard/tabs/Menu.jsx", "src/app/dashboard/tabs/components/menu/BannerCropper.jsx", "src/consts/colorPallets.jsx"],
    body: `
O visual do cardápio é feito de quatro partes: logo, banner, cores e estilo. Os três primeiros se mudam direto na aba [[Cardápio]]; o estilo fica em [[Configurar cardápio]] › **Aparência**.

## Logo e banner

1. Na aba [[Cardápio]], clique no ícone de câmera sobre o banner ou sobre a logo.
2. Escolha [[Alterar banner]] ou [[Alterar logo]] e selecione a imagem.
3. No banner, ajuste o enquadramento arrastando e com o zoom, separadamente para **Computador** e **Celular**.
4. Clique em [[Salvar tudo]] no quadro de alterações.

- **Logo**: formato quadrado (1:1). Para tirar, use [[Remover logo]].
- **Banner**: de preferência com 1640 px de largura ou mais.

## Cores

No painel da direita, em **Cores do cardápio**, clique em cada cor para escolher:

- **Cor do fundo**: o fundo da página.
- **Cor do título**: nome da loja e títulos.
- **Cor dos detalhes**: botões, preços e destaques.

Sem ideias? Cada clique em [[Sugerir cores]] aplica uma das paletas prontas do Bite Menu. Clique até achar uma que combine com a sua marca e salve.

## Estilo do menu

Em [[Configurar cardápio]] › **Aparência** › **Estilo do menu**:

- **Padrão**: simples, foco no cardápio.
- **Lista**: fotos menores, itens em lista. Bom para cardápios grandes.
- **Grade**: fotos maiores em grade. Bom quando as fotos são o ponto forte.
- **Personalizado**: layout montado na aba Layout personalizado (plano Enterprise).

Clique em [[Preview do cardápio]] para ver antes de aplicar.

![Seção Aparência com estilos do cardápio](/docs-img/config-aparencia.png)

> [!plano] Os estilos Lista e Grade pedem o plano Plus ou superior. Os planos pagos também removem a marca d'água “Feito com Bite Menu” do topo do cardápio.
`,
  },
  {
    slug: "horarios",
    title: "Horários de funcionamento e abertura da loja",
    summary: "Defina os horários de cada dia, intervalos, madrugada, feriados e o controle manual para abrir ou fechar na hora.",
    category: "configuracoes",
    audience: "estabelecimento",
    plan: null,
    position: 3,
    keywords: "horário de funcionamento, abrir loja, fechar loja, loja fechada, expediente, feriado, natal, data especial, 24 horas, madrugada, intervalo, almoço, fuso horário, numeração dos pedidos",
    sources: [CONFIG, "src/app/dashboard/tabs/components/menu/StoreStatus.jsx", "src/lib/schedule.js"],
    body: `
O horário diz ao cardápio quando a loja está aberta. Fora dele, o cliente vê o cardápio, mas não consegue finalizar o pedido, e o topo mostra quando a loja abre de novo.

## Configurar os horários da semana

1. Abra [[Configurar cardápio]] e vá até a seção **Horários**.
2. Confira o **Fuso horário**. A loja abre e fecha nesse fuso, independente de onde o cliente esteja.
3. Para cada dia, informe o horário de abertura e o de fechamento. Dias sem atendimento ficam como **Fechado**.
4. Para ter dois turnos no mesmo dia (almoço e jantar), use o [[+]] para [[Adicionar horário]].
5. Clique em [[Salvar tudo]].

![Seção de horários](/docs-img/config-horarios.png)

- **Virar a noite**: coloque o fechamento antes da abertura, como 20:00 até 02:00.
- **Abrir 24h todos os dias**: marca todos os dias como abertos o tempo todo.
- A abertura e o fechamento não podem ser no mesmo horário.

## Feriados e datas especiais

Em **Horários especiais**, clique em [[Adicionar data especial]]:

1. Escolha a **Data**.
2. Informe **Abre às** e **Fecha às**, ou deixe a data fechada.
3. Se quiser, escreva uma **mensagem para o cliente** (ex.: “Feliz Natal! Abrimos só no almoço.”).

O horário da data substitui o do dia da semana, e o aviso aparece no cardápio até 6 dias antes.

## Abrir ou fechar na hora (controle manual)

No topo do cardápio, no painel, o selo **Loja aberta** / **Loja fechada** mostra a situação atual. Clique nele para abrir a **Abertura da loja**:

1. Ative **Controle manual de abertura e fechamento**. A partir daí o horário é ignorado.
2. Use [[Fechar loja]] ou [[Abrir loja]] quando precisar.
3. Para voltar a seguir o horário, desative o controle manual.

![Abertura da loja](/docs-img/abertura-loja.png)

Ao fechar a loja manualmente, o Bite Menu pergunta se você quer **reiniciar a numeração dos pedidos**. Em uma pausa (ex.: intervalo entre turnos), escolha [[Manter numeração]]; no fim do expediente, [[Resetar numeração]] faz o próximo pedido voltar ao nº 1.

> [!atencao] Com o controle manual ligado, a loja fica do jeito que você deixou, mesmo fora do horário. Lembre de fechar no fim do dia ou de desligar o controle manual.
`,
  },
  {
    slug: "entrega-e-taxas",
    title: "Entrega, retirada e taxas de entrega",
    summary: "Escolha os serviços, cobre taxa fixa, por bairro ou por distância, defina tempo de entrega e pedido mínimo.",
    category: "configuracoes",
    audience: "estabelecimento",
    plan: null,
    position: 4,
    keywords: "delivery, entrega, retirada, comer no local, atendimento presencial, taxa de entrega, frete, taxa por bairro, taxa por raio, km, distância, tempo de entrega, pedido mínimo, valor mínimo",
    sources: [CONFIG, STATES, "src/lib/deliveryRadius.js", "src/app/menu/[slug]/components/CartDrawer.jsx"],
    body: `
Em [[Configurar cardápio]] › **Serviços e entrega** você define como o cliente recebe o pedido e quanto paga pela entrega.

![Serviços e entrega](/docs-img/config-servicos.png)

## Serviços

Marque o que o seu negócio oferece. O cliente escolhe um deles ao finalizar o pedido:

- **Entrega**: o cliente informa o endereço e paga a taxa de entrega.
- **Retirada**: o cliente busca no balcão.
- **Comer no local**: o cliente consome no estabelecimento.
- **Atendimento presencial**: pedidos feitos no local com atendimento.

É preciso manter pelo menos um serviço marcado.

## Cobrança do frete

Com **Entrega** marcada, escolha como cobrar:

- **Taxa fixa**: mesmo valor para qualquer entrega.
- **Taxa por bairro**: um valor para cada bairro. Cadastre com [[Adicionar bairro]]. O cliente escolhe o bairro numa lista, e bairros fora dela não recebem entrega.
- **Taxa por raio**: valor pela distância em linha reta até o cliente.

### Configurar a taxa por raio

1. Defina a **Localização da loja**, o ponto de partida das entregas: [[Usar o endereço da loja]] ou, estando na loja, [[Usar minha localização atual]]. Confira em [[Conferir localização no mapa]].
2. Crie as faixas com [[Adicionar faixa]]: até quantos km e qual a taxa (ex.: até 3 km R$ 5; até 6 km R$ 9).
3. Vale a menor faixa que cobre o cliente. Acima da maior faixa, o pedido de entrega não é aceito.

No cardápio, o cliente digita o endereço e clica em **Calcular taxa de entrega** (ou usa a localização do celular).

> [!plano] Taxa por bairro, taxa por raio e valor mínimo de pedido pedem o plano Plus ou superior.

## Tempo médio de entrega e pedido mínimo

- **Tempo médio de entrega**: texto livre mostrado ao cliente, como “30 a 45 min”.
- **Valor mínimo de pedido**: abaixo dele, o cardápio não deixa finalizar e mostra o valor mínimo ao cliente.

## Taxa de entrega nas vendas

Na aba [[Pedidos]] › [[Configurar pedidos]], a opção **Contar taxa de entrega como venda** decide se a taxa entra no total das vendas registradas.

## Agendamento

No plano Business, a mesma seção tem o **Agendamento de pedidos**, para o cliente escolher dia e horário. Veja [Pedidos agendados](/docs/agendamento).
`,
  },
  {
    slug: "formas-de-pagamento",
    title: "Formas de pagamento e chave PIX",
    summary: "Escolha quais pagamentos o cliente pode selecionar no pedido e cadastre a chave PIX que aparece para ele.",
    category: "configuracoes",
    audience: "estabelecimento",
    plan: null,
    position: 5,
    keywords: "pagamento, dinheiro, cartão, débito, crédito, pix, chave pix, troco, formas de pagamento aceitas, maquininha",
    sources: [CONFIG, "src/app/menu/[slug]/components/CartDrawer.jsx"],
    body: `
Em [[Configurar cardápio]] › **Pagamentos** você marca as formas que o cliente pode escolher ao finalizar o pedido.

![Seção Pagamentos](/docs-img/config-pagamentos.png)

## Formas disponíveis

- **Dinheiro**: o cliente informa se precisa de troco e para quanto. O valor aparece no pedido.
- **Cartão de débito** e **Cartão de crédito**: pagos na entrega ou no balcão, na sua maquininha.
- **PIX** (com chave): o cliente vê a sua chave para pagar e enviar o comprovante.
- **Pix online**: o cliente paga dentro do cardápio e o pedido chega já pago (plano Pro ou superior; [veja como ativar](/docs/pix-online)).

É preciso manter pelo menos uma forma marcada. Lembre de [[Salvar tudo]].

## Cadastrar a chave PIX

1. Marque **PIX**.
2. Em **Chave PIX**, informe telefone, e-mail, CPF/CNPJ ou chave aleatória.
3. Salve.

Quando o cliente escolhe PIX, o cardápio mostra a chave com um botão para copiar, e o pedido segue para a confirmação no WhatsApp.

> [!info] PIX com chave e Pix online não ficam ligados ao mesmo tempo: marcar um desmarca o outro, para o cliente não ver duas opções de Pix.

## Conferir o pagamento no pedido

A forma escolhida aparece em cada pedido na aba [[Pedidos]]. Quando receber, use [[Pagar]] para marcar o pedido como pago. Veja [Receber e gerenciar pedidos](/docs/pedidos).
`,
  },
  {
    slug: "compartilhar-cardapio",
    title: "Compartilhar o link e o QR Code do cardápio",
    summary: "Copie o link, baixe o QR Code para imprimir e divulgue o cardápio no WhatsApp, Instagram e nas mesas.",
    category: "configuracoes",
    audience: "estabelecimento",
    plan: null,
    position: 6,
    keywords: "link do cardápio, qr code, compartilhar, divulgar, imprimir qr, instagram, bio, whatsapp, baixar qrcode",
    sources: ["src/app/dashboard/tabs/components/menu/QrCodeModal.jsx", "src/app/dashboard/tabs/Menu.jsx"],
    body: `
Seu cardápio tem um link próprio, como bitemenu.com.br/menu/seu-link. É ele que você divulga, direto ou em forma de QR Code.

## Abrir as opções de compartilhamento

1. Na aba [[Cardápio]], no painel da direita, clique em [[Opções de compartilhamento]] (no celular, [[Compartilhar cardápio]]).
2. Na janela **QR Code do seu cardápio**, escolha:

- [[Copiar]]: copia o link para colar onde quiser.
- [[Abrir]]: abre o cardápio como o cliente vê.
- [[Baixar]]: baixa o QR Code em imagem (PNG) para imprimir.

![QR Code e link do cardápio](/docs-img/compartilhar.png)

## Onde divulgar

- **Bio do Instagram e do TikTok** e destaques dos stories.
- **Mensagem automática do WhatsApp Business** e status.
- **Google**: no perfil da empresa, em “Pedido on-line” ou “Cardápio”.
- **Impressos**: QR Code no balcão, em adesivos, cardápios de mesa, sacolas e embalagens.

> [!dica] Para pedidos feitos na mesa, use os QR Codes da aba [[Mesas]]: o pedido chega já identificado com o número da mesa. Veja [Mesas com QR Code](/docs/mesas).

> [!atencao] Se você mudar o **Link do cardápio** em Configurações, o QR Code muda junto. Imprima de novo os QR Codes antigos.
`,
  },
  {
    slug: "descobrir-estabelecimento",
    title: "Aparecer no Descobrir",
    summary: "Coloque sua loja na vitrine do Bite Menu, onde clientes encontram restaurantes perto deles.",
    category: "configuracoes",
    audience: "estabelecimento",
    plan: null,
    position: 7,
    keywords: "descobrir, vitrine, aparecer para novos clientes, busca de restaurantes, perto de mim, divulgação gratuita",
    sources: ["src/app/dashboard/tabs/components/menu/DiscoverStatus.jsx", "src/app/descobrir/page.jsx", "src/lib/discover.js", CONFIG],
    body: `
O [Descobrir](/descobrir) é a vitrine pública do Bite Menu: clientes procuram restaurantes, lanchonetes e deliveries por comida, nome ou cidade, e veem primeiro os mais próximos. Aparecer lá é gratuito.

## Ver se sua loja aparece

No topo do cardápio, na aba [[Cardápio]], há um selo: **Aparece no Descobrir** ou **Não aparece no Descobrir**. Clique nele para ver **O que falta**.

## O que é preciso

1. **Endereço completo**, com cidade. Em [[Configurar cardápio]] › **Informações básicas**, digite o CEP e complete o número.
2. **Link do cardápio** definido.
3. Pelo menos **um item visível** no cardápio.
4. A opção **Aparecer em Descobrir** ligada.

Corrija o que estiver faltando direto pela janela do selo e salve. Em poucos minutos sua loja passa a aparecer.

> [!dica] Foto de banner, logo e itens com foto deixam sua loja mais atraente na lista de resultados.

Para sair da vitrine, desligue **Aparecer em Descobrir** e salve.
`,
  },
];

export default docs;
