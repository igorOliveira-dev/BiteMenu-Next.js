// Guias de "Primeiros passos". Formato do texto: src/lib/docsMarkdown.js. Ao mudar uma tela listada em "sources",
// revise o guia (o /admin/docs aponta quando esses arquivos mudam).
const docs = [
  {
    slug: "como-comecar",
    title: "Criar sua conta e seu cardápio",
    summary: "Do cadastro ao cardápio no ar em poucos minutos: conta, nome da loja, serviços, itens por foto ou PDF, logo, banner e cores.",
    category: "primeiros-passos",
    audience: "estabelecimento",
    plan: null,
    position: 1,
    keywords: "começar, primeiro acesso, registrar, cadastro, criar conta, abrir conta, onboarding, cardápio novo, foto do cardápio, pdf, importar cardápio, ia",
    sources: ["src/app/register/page.jsx", "src/app/getstart/page.jsx", "src/app/login/page.jsx", "src/components/MenuImportFields.jsx", "src/app/dashboard/components/MenuImportNotice.jsx"],
    body: `
O Bite Menu é gratuito para começar. Você cria a conta, responde a um assistente de 5 passos e o seu cardápio já fica no ar com um link próprio. Tudo o que você preencher aqui pode ser mudado depois.

## 1. Crie a sua conta

1. Acesse [bitemenu.com.br/register](/register).
2. No topo do formulário, deixe selecionado [[Estabelecimento]] (a opção Cliente é para quem só faz pedidos).
3. Preencha **Nome**, **Telefone**, **Email**, **Senha** e **Confirmar senha**.
4. Marque o aceite da Política de Privacidade e dos Termos de Uso e confirme o cadastro.

![Formulário de cadastro do estabelecimento](/docs-img/cadastro.png)

> [!atencao] Use no campo **Telefone** o número de WhatsApp que atende os pedidos. É para ele que os clientes enviam a confirmação de cada pedido. Dá para trocar depois em [[Conta]].

## 2. Dê um nome ao seu negócio

Depois do cadastro, o assistente **Seu cardápio pronto em minutos** abre sozinho. No passo 1, digite o **Nome do estabelecimento**, do jeito que o cliente vai ver no topo do cardápio. Logo abaixo aparece o link que o cardápio vai ter (ex.: bitemenu.com.br/menu/seu-negocio).

![Passo 1: nome do estabelecimento](/docs-img/cadastro-passo-1.png)

## 3. Marque como você atende

No passo 2, marque todos os serviços que valem para o seu negócio: **Entrega**, **Retirada**, **Comer no local** e **Atendimento presencial**. É preciso deixar pelo menos um. O cliente escolhe entre eles na hora de pedir.

O **Endereço do estabelecimento** é opcional, mas recomendado: digite o CEP e o resto se preenche. Com o endereço completo, sua loja pode aparecer no [Descobrir](/docs/descobrir-estabelecimento), a vitrine de restaurantes do Bite Menu.

![Passo 2: serviços e endereço](/docs-img/cadastro-passo-2.png)

## 4. Envie o cardápio que você já tem (opcional)

No passo 3, a IA pode criar as categorias, os itens e os preços a partir do seu cardápio atual. Funciona em todos os planos, inclusive no Free. Se preferir montar à mão, clique em [[Pular]].

1. Clique em [[Enviar foto ou PDF do cardápio]] e escolha até 5 arquivos (9MB no total).
2. Se quiser, preencha a **Descrição do cardápio** com o que a IA precisa saber, como preços que mudaram ou itens que você não vende mais.
3. Siga até o último passo. Os arquivos são lidos quando você clica em [[Criar meu cardápio]].

> [!atencao] Cada conta pode usar a geração **uma vez**. Envie o cardápio completo, com fotos nítidas.

Depois, confira nomes e preços no painel. Item sem preço legível entra **oculto**, para ninguém pedir com o valor errado. Fotos dos produtos e adicionais não são criados: inclua depois.

Se os itens não couberem no seu plano (o Free vai até 20), o painel indica o plano ideal e cria tudo sozinho depois da assinatura. Sem assinar, os itens não são criados.

Pulou esta etapa? Enquanto o cardápio tiver no máximo um item, a aba [[Cardápio]] mostra um aviso com o botão [[Criar com foto ou PDF]].

## 5. Deixe com a sua cara

No passo 4 você envia a **logo** (quadrada), o **banner** (retangular, a capa do topo do cardápio) e escolhe uma paleta de cores. A **Prévia** ao lado mostra o resultado na hora.

1. Clique no quadro da logo e escolha a imagem.
2. Clique em [[Enviar imagem]] no banner. Depois de enviar, ajuste o enquadramento arrastando a imagem e usando o zoom, nas abas [[Computador]] e [[Celular]].
3. Escolha uma paleta. Em [[Ver mais paletas]] há outras opções.

![Passo 4: logo, banner, cores e prévia](/docs-img/cadastro-passo-3.png)

> [!dica] O banner aparece cortado de jeitos diferentes no celular e no computador. Confira as duas abas antes de continuar: a maioria dos seus clientes vai abrir pelo celular.

## 6. Revise e crie

O passo 5 mostra um resumo. Use [[Editar]] em qualquer linha para voltar e corrigir. Se estiver tudo certo, clique em [[Criar meu cardápio]] e confirme. Em alguns segundos você cai no painel, já com o cardápio criado.

![Passo 5: resumo antes de criar](/docs-img/cadastro-passo-4.png)

## E agora?

Seu cardápio já existe. Se você não enviou o cardápio antigo, ele ainda está vazio. No painel, o quadro **Configure seu cardápio** mostra o que falta. Os próximos passos são:

- [Conhecer o painel](/docs/conhecendo-o-painel) e onde fica cada coisa.
- [Criar as categorias](/docs/criar-categoria) e [cadastrar os itens](/docs/criar-item).
- Revisar as [configurações básicas](/docs/configuracoes-basicas), os [horários](/docs/horarios) e a [entrega](/docs/entrega-e-taxas).
- [Compartilhar o link e o QR Code](/docs/compartilhar-cardapio) com os clientes.
`,
  },
  {
    slug: "conhecendo-o-painel",
    title: "Conhecendo o painel",
    summary: "Onde fica cada coisa no painel do Bite Menu: abas, cardápio, ferramentas, compartilhamento e configurações.",
    category: "primeiros-passos",
    audience: "estabelecimento",
    plan: null,
    position: 2,
    keywords: "dashboard, painel de controle, menu lateral, abas, navegação, onde fica, tela inicial",
    sources: ["src/app/dashboard/Dashboard.jsx", "src/app/dashboard/tabs/Menu.jsx", "src/app/dashboard/components/SetupGuide.jsx"],
    body: `
O painel (dashboard) é onde você administra tudo. Ele abre em [bitemenu.com.br/dashboard](/dashboard) sempre que você entra na sua conta.

![Painel do Bite Menu na aba Cardápio](/docs-img/painel-cardapio.png)

## Menu lateral

À esquerda ficam as abas principais. No celular, elas ficam numa barra na parte de baixo da tela.

- [[Cardápio]]: monte e edite o cardápio (categorias, itens, cores, banner e logo).
- [[Pedidos]]: pedidos que chegam pelo cardápio. Um número vermelho mostra quantos estão novos.
- [[Vendas]]: histórico dos pedidos finalizados.
- [[Mesas]]: mesas com QR Code próprio e, no plano Business, as comandas (troque entre as duas no topo da aba).
- [[Conta]]: seus dados, plano atual, equipe e saída da conta.

Com o [chat](/docs/chat-com-clientes) ativado, aparece também a aba [[Chat]] (no celular, no menu [[Mais opções]]).

Recursos de planos maiores (como Agenda) aparecem como abas extras quando liberados. Em [[Documentação]] e [[Suporte]] você chega a esta central de ajuda e ao nosso atendimento.

## A aba Cardápio

O centro da tela mostra o seu cardápio do jeito que o cliente vê, com as suas cores. Nele você:

- Troca o **banner** e a **logo** pelo ícone de câmera.
- Edita o nome da loja pelo lápis ao lado do nome.
- Vê se a loja está aberta (selo **Loja aberta**) e se ela [aparece no Descobrir](/docs/descobrir-estabelecimento).
- Usa as **Ferramentas**: [[Ordenar itens]], [[Combos]], [[Cupons]], [[Fidelidade]] e [[Estoque]]. As que têm cadeado pedem um plano maior.
- Cria [categorias](/docs/criar-categoria) e [itens](/docs/criar-item).

## Guia inicial

Nos primeiros 30 dias da conta, o quadro **Configure seu cardápio** aparece no topo da aba [[Cardápio]] com o que falta fazer: categorias, itens, logo, banner, horário, formas de pagamento, endereço e compartilhamento. Clique em um passo para ir direto ao lugar certo.

Cada passo é marcado sozinho depois que você faz e salva. O quadro some quando tudo está pronto. Se não quiser usar, clique em [[Dispensar guia]]: ele não volta a aparecer na sua conta.

## Painel da direita

No computador, a coluna da direita reúne:

- [[Opções de compartilhamento]]: link e QR Code do cardápio ([veja como compartilhar](/docs/compartilhar-cardapio)).
- **Cores do cardápio**: cor do fundo, do título e dos detalhes, com o botão [[Sugerir cores]].
- [[Bite Menu IA]]: o [assistente que altera o cardápio por você](/docs/bite-menu-ia) (plano Business).
- [[Configurar cardápio]]: todas as [configurações da loja](/docs/configuracoes-basicas).

## Salvar as alterações

Itens e categorias são salvos no próprio modal, ao clicar em [[Salvar]]. Já as mudanças de cores, nome, descrição e das [[Configurar cardápio]] ficam pendentes até você confirmar: aparece o quadro **Alterações não salvas**, com o número de campos alterados.

- [[Ver alterações]] mostra cada campo modificado e permite [[Reverter]] um por um.
- [[Descartar tudo]] desfaz todas as mudanças pendentes.
- [[Salvar tudo]] grava e publica as mudanças no cardápio.

> [!info] Enquanto houver algo pendente, a aba aparece como “Cardápio *” no menu lateral.
`,
  },
  {
    slug: "cardapio-digital",
    title: "Cardápio digital: o que é e como funciona",
    seoTitle: "Cardápio digital: o que é, como funciona e como criar o seu | Bite Menu",
    summary: "Entenda o que é um cardápio digital, quais as vantagens, o que o cliente vê e como o pedido chega até você.",
    category: "primeiros-passos",
    audience: "estabelecimento",
    plan: null,
    position: 3,
    keywords: "o que é, cardápio online, link, menu digital, vantagens, como o cliente vê, página pública",
    sources: ["src/app/menu/[slug]/page.jsx", "src/app/menu/[slug]/ClientMenu.jsx", "src/app/menu/[slug]/components/MenuShell.jsx"],
    body: `
## O que é o cardápio digital?

O cardápio digital é a página do seu estabelecimento na internet, onde o cliente vê categorias, produtos, fotos e preços e monta o pedido. No Bite Menu, ela fica no endereço **bitemenu.com.br/menu/seu-link** e abre pelo celular ou computador, sem baixar aplicativo. Por padrão, o cliente também não precisa criar conta, mas você pode [exigir uma](/docs/conta-obrigatoria).

Ele substitui o cardápio impresso, o PDF e a lista de preços enviada por mensagem.

![Cardápio aberto no celular do cliente|celular](/docs-img/cel-cardapio.png)

## Vantagens do cardápio digital

- **Pedido organizado**: itens, adicionais, observações e endereço chegam juntos.
- **Preço sempre certo**: você altera no painel, sem reimprimir nada.
- **Fácil de divulgar**: o mesmo link serve para WhatsApp, Instagram e QR Code.
- **Menos perguntas**: fotos, preços e horários já estão na página.
- **Controle**: os pedidos ficam registrados no painel.

Ainda não tem o seu? Veja [como criar um cardápio digital grátis](/guias/criar-cardapio-digital-gratis).

## O que aparece para o cliente

Tudo vem do que você cadastra no painel:

- Banner, logo, nome e descrição do estabelecimento
- Se a loja está aberta e até que horas, além dos horários de funcionamento
- Botão de WhatsApp e endereço (quando preenchido)
- Campo de busca e as categorias em abas, para pular direto para Lanches, Bebidas etc.
- Os itens, com foto, descrição, preço, preço promocional, variações e adicionais
- Itens em destaque no topo, quando o plano permite
- A faixa do programa de fidelidade, quando ativado

## Como o pedido chega até você

1. O cliente escolhe os itens e adiciona ao [[Carrinho]].
2. Escolhe o serviço (entrega, retirada, comer no local), informa nome, telefone e, na entrega, o endereço.
3. Escolhe a forma de pagamento e confirma.
4. O pedido aparece na sua aba [[Pedidos]] e o cliente envia uma mensagem de confirmação pronta para o seu WhatsApp.

O passo a passo completo do lado do cliente está em [Como fazer um pedido](/docs/fazer-pedido). O que fazer com o pedido depois que ele chega está em [Receber e gerenciar pedidos](/docs/pedidos).

## Atualizações aparecem na hora

Mudou um preço, escondeu um item que acabou ou trocou o horário? A alteração vale para o próximo cliente que abrir o link. Não é preciso imprimir nada de novo nem trocar o QR Code.

## Boas práticas

- Use fotos reais e bem iluminadas: itens com foto vendem mais.
- Escreva descrições curtas que respondam “o que vem nele?”.
- Organize por categorias que o cliente entende (Lanches, Porções, Bebidas).
- Mantenha os [horários](/docs/horarios) certos para não receber pedido com a loja fechada.
- Coloque o QR Code em mesas, balcão, embalagens e na bio das redes sociais.
`,
  },
];

export default docs;
