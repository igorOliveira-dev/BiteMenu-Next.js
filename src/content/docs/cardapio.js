// Guias de "Montando o cardápio". Formato do texto: src/lib/docsMarkdown.js.
const MENU_ITEMS = "src/app/dashboard/tabs/components/menu/MenuItems.jsx";

const docs = [
  {
    slug: "criar-categoria",
    title: "Criar e organizar categorias",
    summary: "Separe o cardápio em seções como Lanches e Bebidas, renomeie, oculte, exclua e mude a ordem.",
    category: "cardapio",
    audience: "estabelecimento",
    plan: null,
    position: 1,
    keywords: "categoria, seção, grupo de itens, organizar cardápio, ordem, reordenar, arrastar, limite de categorias",
    sources: [MENU_ITEMS, "src/consts/Plans.jsx"],
    body: `
As categorias dividem o cardápio em seções (Lanches, Porções, Bebidas, Sobremesas...). No cardápio do cliente elas viram abas no topo, que levam direto à seção. Todo item precisa estar dentro de uma categoria.

## Criar uma categoria

1. No painel, abra a aba [[Cardápio]].
2. Clique em [[+ Categoria]] (no cardápio vazio, o botão se chama [[+ Criar primeira categoria]]).
3. Digite o **Nome da categoria** e clique em [[Salvar]].

![Janela para criar categoria](/docs-img/criar-categoria.png)

A categoria nova aparece no fim da lista, pronta para receber itens com [[+ Adicionar item]]. Veja [como criar um item](/docs/criar-item).

> [!plano] Cada plano tem um limite de categorias: Free 4, Plus 10, Pro 20 e Business sem limite. Ao chegar no limite, o painel avisa e mostra o plano seguinte.

## Editar, ocultar ou excluir

Cada categoria tem um botão de três pontos ao lado do nome. Nele você encontra:

- [[Editar categoria]]: troca o nome.
- [[Ocultar todos os itens]] / [[Exibir todos os itens]]: tira a categoria inteira da vista do cliente sem apagar nada. Útil para itens sazonais ou de fim de semana.
- [[Adicionar item]]: cria um item já dentro dela.
- [[Excluir categoria]]: apaga a categoria **e todos os itens dela**.

> [!atencao] Excluir uma categoria remove também os itens que estão nela e não tem como desfazer. Se a ideia é só tirar do ar por um tempo, prefira ocultar.

Uma categoria sem nenhum item visível não aparece no cardápio do cliente.

## Mudar a ordem de categorias e itens

1. Em **Ferramentas**, clique em [[Ordenar itens]].
2. Arraste as categorias e os itens pelo ícone de seis pontinhos.
3. Itens podem ser arrastados de uma categoria para outra.
4. Confirme para salvar a nova ordem.

![Ordenar categorias e itens arrastando](/docs-img/ordenar-itens.png)

> [!dica] Coloque primeiro as categorias que mais vendem. Muita gente decide nos primeiros segundos, sem rolar a página até o fim.
`,
  },
  {
    slug: "criar-item",
    title: "Criar um item no cardápio",
    summary: "Cadastre um produto com foto, nome, preço, preço promocional e descrição, e veja como ele aparece para o cliente.",
    category: "cardapio",
    audience: "estabelecimento",
    plan: null,
    position: 2,
    keywords: "cadastrar produto, novo item, adicionar prato, lanche, foto do produto, preço, descrição, limite de itens",
    sources: [MENU_ITEMS, "src/consts/Plans.jsx", "src/lib/imageUtils.js"],
    body: `
Item é cada produto do cardápio: um lanche, uma bebida, uma porção. Antes de começar, [crie a categoria](/docs/criar-categoria) onde ele vai ficar.

## Passo a passo

1. Na aba [[Cardápio]], encontre a categoria e clique em [[+ Adicionar item]] (ou [[+ Criar primeiro item]], se ela estiver vazia).
2. Em **Imagem do item**, clique no quadro e escolha a foto do produto.
3. Preencha o **Nome**, por exemplo “X-Burger Clássico”.
4. Informe o **Preço**. Use ponto ou vírgula para os centavos (24.90).
5. Escreva a **Descrição**: o que vem no item, tamanho, quantas pessoas serve.
6. Se o item tiver tamanhos ou adicionais, configure em **Variação** e **Grupos de opções** ([veja como](/docs/variacoes-e-adicionais)).
7. Clique em [[Salvar]].

![Janela de criação de item preenchida](/docs-img/criar-item.png)

Pronto: o item já aparece no seu cardápio, com a foto, a descrição e o botão de carrinho.

![Como o item aparece para o cliente|celular](/docs-img/cel-item.png)

## Campos do item

- **Imagem do item**: opcional, mas faz muita diferença. A foto é otimizada automaticamente.
- **Nome**: curto e fácil de reconhecer.
- **Preço**: o valor normal do item. Se ele tiver [variação](/docs/variacoes-e-adicionais), o preço de cada variação substitui este.
- **Promoção**: preço promocional, mostrado no lugar do preço normal com o valor antigo riscado. Disponível a partir do plano Plus ([saiba mais](/docs/destaques-e-promocoes)).
- **Descrição**: opcional. No cardápio ela aparece resumida e completa ao abrir o item.
- [[Destacar item]]: coloca o item na faixa **Destaques**, no topo do cardápio (plano Plus ou superior; o item precisa ter foto).

> [!plano] Limite de itens por plano: Free 20, Plus 50, Pro 200 e Business sem limite.

## Dicas para um bom item

- Foto real, com o produto centralizado e boa luz. Evite fotos com texto por cima.
- Comece a descrição pelos ingredientes principais: “Pão brioche, hambúrguer 150g, queijo prato...”.
- Se o item tem uma versão maior ou sabores, use [variações](/docs/variacoes-e-adicionais) em vez de cadastrar vários itens parecidos.
- Para cadastrar muitos itens de uma vez, o [Bite Menu IA](/docs/bite-menu-ia) cadastra o cardápio inteiro a partir de um texto colado (plano Business).
`,
  },
  {
    slug: "variacoes-e-adicionais",
    title: "Variações e adicionais (grupos de opções)",
    summary: "Ofereça tamanhos, sabores, bordas, adicionais e complementos, com preço, obrigatoriedade e limite de escolhas.",
    category: "cardapio",
    audience: "estabelecimento",
    plan: null,
    position: 3,
    keywords: "adicional, complemento, opção, tamanho, sabor, borda, extra, acréscimo, molho, obrigatório, mínimo, máximo, importar grupos",
    sources: [MENU_ITEMS, "src/app/menu/[slug]/components/VariationPicker.jsx"],
    body: `
Um item pode ter dois tipos de escolha para o cliente:

- **Variação**: o cliente escolhe **uma** opção e o preço dela vira o preço do item. Ex.: Tamanho → Pequeno R$ 30, Médio R$ 40, Grande R$ 50.
- **Grupos de opções**: listas de opções que somam ao preço do item. Ex.: Adicionais → Bacon +R$ 4, Cheddar +R$ 3. Um item pode ter vários grupos (Ponto da carne, Adicionais, Molhos...).

![Como o cliente escolhe os adicionais|celular](/docs-img/cel-item-opcoes.png)

## Criar uma variação (tamanhos, sabores)

1. Abra o item: clique nos três pontos do item e em [[Editar item]] (ou crie um novo).
2. Clique na linha **Variação**.
3. Dê um nome à variação, como “Tamanho”.
4. Adicione cada opção com o nome e o preço (ex.: “Pequeno” e 30,00).
5. Salve a variação e depois [[Salvar]] o item.

![Configurando a variação de tamanho](/docs-img/variacao.png)

> [!info] Com variação, o cardápio mostra “a partir de” e o menor preço. O preço do item em si deixa de ser usado.

## Criar um grupo de opções (adicionais)

1. No item, clique em **Grupos de opções** e depois em [[+ Grupo]].
2. Dê o nome do grupo, como “Adicionais” ou “Borda da pizza”.
3. Clique em [[+ Opção]] para cada opção e informe o nome e o preço (0 para opção grátis).
4. Clique em [[Salvar]].

![Grupo de adicionais com três opções](/docs-img/grupos-de-opcoes.png)

## Obrigatório, mínimo e máximo

Pelo botão de três pontos do grupo, em [[Configurar obrigatoriedade]], você define as regras:

- **Mínimo de escolhas**: 0 deixa o grupo opcional; 1 ou mais torna obrigatório (ex.: “Escolha o ponto da carne”).
- **Máximo de escolhas**: 0 é sem limite; 3 deixa escolher até três opções.
- **Cliente escolhe a quantidade de cada opção**: permite pedir 2x Bacon, 1x Cheddar. O mínimo e o máximo passam a contar as quantidades.

![Regras do grupo de opções](/docs-img/configurar-grupo.png)

## Reaproveitar grupos em outros itens

Em vez de montar o mesmo grupo várias vezes, use [[Importar grupos]] dentro de **Grupos de opções** e escolha um grupo que já existe em outro item. Para mudar a ordem, arraste grupos e opções pelo ícone de pontinhos.

## Ocultar uma opção que acabou

No botão de três pontos de cada opção dá para [[Ocultar opção neste item]] ou [[Ocultar opção em todos os itens]], sem apagar. Quando voltar, use exibir. No plano Business, o [controle de estoque](/docs/estoque) faz isso sozinho quando a opção esgota.
`,
  },
  {
    slug: "gerenciar-itens",
    title: "Editar, duplicar, ocultar ou excluir itens",
    summary: "Mude preço e descrição, crie cópias, tire itens do ar temporariamente e remova o que não vende mais.",
    category: "cardapio",
    audience: "estabelecimento",
    plan: null,
    position: 4,
    keywords: "editar item, alterar preço, mudar preço, duplicar, copiar, ocultar, esconder, pausar, esgotado, excluir item, apagar produto, remover",
    sources: [MENU_ITEMS],
    body: `
Todo item do cardápio tem um botão de três pontos no canto. É por ele que você faz as ações do dia a dia.

![Ações do item](/docs-img/item-acoes.png)

## Editar um item (preço, foto, descrição)

1. Clique nos três pontos do item e em [[Editar item]].
2. Altere o que precisar: foto, nome, preço, promoção, descrição, variação ou grupos de opções.
3. Clique em [[Salvar]]. A mudança aparece no cardápio na hora.

## Duplicar

[[Duplicar item]] cria uma cópia com tudo igual (foto, preço, opções), com “(cópia)” no fim do nome. É o jeito mais rápido de cadastrar itens parecidos: duplique e mude só o que for diferente.

## Ocultar ou exibir

[[Ocultar item]] tira o item da vista dos clientes sem apagar. No painel ele fica meio apagado, para você lembrar que está oculto. Para voltar, use [[Exibir item]].

Use para itens que acabaram no dia, sazonais ou em teste. Para esconder uma categoria inteira, veja [Criar e organizar categorias](/docs/criar-categoria).

> [!dica] No plano Business, o [controle de estoque](/docs/estoque) mostra “Esgotado” e tira o item do cardápio sozinho quando o estoque zera.

## Excluir

[[Excluir item]] apaga o item de vez, depois de uma confirmação. Pedidos e vendas antigos que tinham esse item continuam no histórico.

> [!atencao] Exclusão não tem como desfazer. Na dúvida, oculte.
`,
  },
];

export default docs;
