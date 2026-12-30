// Guias de "Vendas e relatórios" e "Vender mais". Formato do texto: src/lib/docsMarkdown.js.
const MENU_ITEMS = "src/app/dashboard/tabs/components/menu/MenuItems.jsx";

const docs = [
  {
    slug: "vendas",
    title: "Vendas: histórico e detalhes",
    summary: "Como o pedido vira venda, onde consultar o histórico do mês e como corrigir ou excluir uma venda.",
    category: "vendas",
    audience: "estabelecimento",
    plan: null,
    position: 1,
    keywords: "vendas, histórico, faturamento, quanto vendi, venda do mês, corrigir venda, excluir venda, registro de vendas",
    sources: ["src/app/dashboard/tabs/Sales.jsx", "src/app/dashboard/tabs/Orders.jsx"],
    body: `
A aba [[Vendas]] guarda tudo o que você já vendeu. Uma venda nasce quando você clica em [[Finalizar]] num pedido da aba [[Pedidos]]: o pedido sai da fila e entra no histórico.

![Aba Vendas](/docs-img/vendas.png)

## Consultar o histórico

1. Abra a aba [[Vendas]].
2. Em **Histórico de vendas**, os meses aparecem agrupados, com o total de cada um.
3. Abra um mês para ver as vendas com **Data**, **Valor** e **Itens**.
4. Clique em [[Detalhes]] para ver a venda completa: cliente, serviço, pagamento, itens, opções e observações.

Use o botão de atualizar no topo da aba para buscar vendas recém-finalizadas.

## Corrigir ou excluir uma venda

Em [[Detalhes]] dá para corrigir os dados (cliente, serviço, forma de pagamento, endereço e bairro nas entregas, itens e quantidades) e [[Salvar alterações]]. Para remover uma venda registrada por engano, use [[Excluir]].

> [!atencao] Excluir uma venda tira o valor do histórico e dos relatórios e não tem como desfazer.

## Boas práticas

- Finalize os pedidos no mesmo dia em que foram entregues: a data da venda é a da finalização.
- Confira a forma de pagamento antes de finalizar, para os relatórios por pagamento baterem com o caixa.
- Para gráficos, comparação de períodos e exportação, use o [Dashboard de vendas](/docs/dashboard-de-vendas).
`,
  },
  {
    slug: "dashboard-de-vendas",
    title: "Dashboard e relatório de vendas",
    summary: "Faturamento, ticket médio, produtos mais vendidos, horário de pico e exportação em CSV para planilhas.",
    category: "vendas",
    audience: "estabelecimento",
    plan: "pro",
    position: 2,
    keywords: "dashboard, gráficos, relatório, exportar, csv, excel, planilha, ticket médio, produtos mais vendidos, horário de pico, comparação, bruto, líquido, insights",
    sources: ["src/app/dashboard/tabs/SalesDashboard.jsx", "src/app/dashboard/tabs/components/sales/SalesCharts.jsx", "src/app/dashboard/tabs/components/sales/SalesSummary.jsx", "src/app/dashboard/tabs/components/sales/SalesInsights.jsx"],
    body: `
O Dashboard de vendas transforma o histórico em números e gráficos para você entender o que vende, quando e como.

1. Abra a aba [[Vendas]] e clique em [[Dashboard de vendas]].
2. Escolha o período: [[Hoje]], [[7 dias]], [[30 dias]], [[Este mês]], [[Mês passado]] ou datas de **Início** e fim personalizadas, e clique em [[Aplicar filtros]].
3. Escolha ver os valores em **Bruto** (inclui taxas) ou **Líquido** (com os descontos aplicados).

![Dashboard de vendas](/docs-img/dashboard-vendas.png)

## O que o dashboard mostra

- **Total no período**, **Quantidade de vendas** e **Ticket médio**, com a comparação com o período anterior (setas verde e vermelha).
- **Vendas de clientes recorrentes** e **Taxas de entrega**.
- **Horário de pico no período**.
- Gráficos de **Faturamento por pagamento**, **Faturamento por tipo de serviço**, **Faturamento por dia da semana** e **Produtos mais vendidos**.

## Exportar para planilha

Clique em [[Exportar CSV]] para baixar as vendas do período. O arquivo abre no Excel e no Google Planilhas e serve para a contabilidade ou para cruzar com o caixa.

> [!plano] Dashboard e relatório de vendas estão no plano Pro ou superior. No Enterprise, a seção **Insights com IA** sugere ações para vender mais a partir das vendas do período.
`,
  },
  {
    slug: "destaques-e-promocoes",
    title: "Itens em destaque e preço promocional",
    summary: "Coloque itens na faixa Destaques do topo do cardápio e mostre preços de oferta com o valor antigo riscado.",
    category: "marketing",
    audience: "estabelecimento",
    plan: "plus",
    position: 1,
    keywords: "destaque, destacar item, estrela, mais vendidos, promoção, preço promocional, oferta, desconto no item, preço riscado",
    sources: [MENU_ITEMS, "src/app/menu/[slug]/ClientMenu.jsx"],
    body: `
Dois recursos para chamar atenção para os itens certos.

## Itens em destaque

Itens destacados aparecem na faixa **Destaques**, no topo do cardápio, antes de todas as categorias. Use para os mais vendidos, lançamentos ou itens com maior margem.

1. Abra o item ([[Editar item]]).
2. Clique em [[Destacar item]]. O botão muda para [[Item destacado]].
3. Para tirar, clique de novo.

> [!atencao] Só itens com foto podem ser destacados, e o item precisa estar salvo antes.

## Preço promocional

1. Abra o item.
2. Em **Promoção**, informe o preço de oferta. O **Preço** continua com o valor normal.
3. Clique em [[Salvar]].

No cardápio, o cliente vê o preço promocional com o valor normal riscado ao lado. Para encerrar a promoção, apague o valor do campo **Promoção** e salve.

> [!dica] Para descontos automáticos por quantidade (ex.: 2 lanches com 10% off), use [Combos](/docs/combos). Para descontos com código, use [Cupons](/docs/cupons).

> [!plano] Destaques e preço promocional estão no plano Plus ou superior.
`,
  },
  {
    slug: "combos",
    title: "Combos com desconto automático",
    summary: "Dê desconto automático por quantidade ou valor gasto num item, numa categoria ou no carrinho todo.",
    category: "marketing",
    audience: "estabelecimento",
    plan: "plus",
    position: 2,
    keywords: "combo, desconto automático, leve 2, leve 3, compre e ganhe, desconto por quantidade, desconto por valor, promoção carrinho",
    sources: [MENU_ITEMS, "src/lib/comboDiscount.js"],
    body: `
Combos aplicam desconto sozinhos no carrinho do cliente quando uma condição é atingida, sem código. Exemplos: “2 lanches = 10% off”, “acima de R$ 80 no pedido, R$ 10 de desconto”.

## Criar um combo

1. Na aba [[Cardápio]], em **Ferramentas**, clique em [[Combos]].
2. Clique em [[+ Novo combo]].
3. Em **Aplicar em**, escolha um **Item**, uma **Categoria** ou o **Carrinho todo**.
4. Em **Condição**, escolha **Por quantidade** (ex.: a partir de 2 unidades) ou **Por valor gasto** (ex.: a partir de R$ 80).
5. Em **Tipo de desconto**, escolha **Porcentagem (%)** ou valor fixo e informe o valor.
6. Salve.

![Combos](/docs-img/combos.png)

No carrinho, o cliente vê o desconto aplicado assim que atinge a condição. O desconto também aparece no pedido, na mensagem do WhatsApp e na impressão.

> [!plano] Combos estão no plano Plus ou superior.
`,
  },
  {
    slug: "cupons",
    title: "Cupons de desconto",
    summary: "Crie códigos de desconto em porcentagem, valor fixo ou frete grátis, com validade, valor mínimo e limite de usos.",
    category: "marketing",
    audience: "estabelecimento",
    plan: "pro",
    position: 3,
    keywords: "cupom, código de desconto, frete grátis, promoção, primeira compra, validade, limite de uso, valor mínimo",
    sources: ["src/app/dashboard/tabs/components/menu/CouponsModal.jsx", "src/lib/couponDiscount.js", "src/app/menu/[slug]/components/CartDrawer.jsx"],
    body: `
Cupons são códigos que o cliente digita no carrinho para ganhar desconto ou frete grátis. Ótimos para divulgar nas redes, trazer clientes de volta ou fazer parcerias.

## Criar um cupom

1. Na aba [[Cardápio]], em **Ferramentas**, clique em [[Cupons]] e depois em [[+ Novo cupom]].
2. Escolha o tipo: **Porcentagem**, **Valor fixo** ou **Frete grátis**.
3. Defina o **Código do cupom**: de 3 a 20 letras ou números, sem espaços (ex.: BEMVINDO10).
4. Informe o desconto. Na porcentagem, dá para limitar com **Desconto máximo**.
5. Opcional: **Valor mínimo do pedido**, **Início**, **Válido até** e **Limite de usos**.
6. Clique em [[Salvar]].

![Cupons de desconto](/docs-img/cupons.png)

## Como o cliente usa

No carrinho, o cliente digita o código em **Cupom de desconto** e clica em [[Aplicar]]. O desconto aparece no subtotal. Se o cupom estiver vencido, sem usos ou abaixo do valor mínimo, o cardápio avisa.

Para desativar um cupom, remova-o pelo botão de lixeira.

> [!plano] Cupons estão no plano Pro ou superior.
`,
  },
  {
    slug: "fidelidade",
    title: "Programa de fidelidade",
    summary: "A cada tantas compras, o cliente ganha um prêmio: um item grátis ou um desconto que entra sozinho no carrinho.",
    category: "marketing",
    audience: "estabelecimento",
    plan: "pro",
    position: 4,
    keywords: "fidelidade, cartão fidelidade, pontos, recompensa, prêmio, compre 10 ganhe 1, item grátis, cliente fiel, selos",
    sources: ["src/app/dashboard/tabs/components/menu/LoyaltyModal.jsx", "src/lib/loyalty.js", "src/app/menu/[slug]/components/LoyaltyBanner.jsx"],
    body: `
O programa de fidelidade substitui o cartão de carimbos: a cada N compras, a próxima sai com um prêmio. O cliente acompanha o progresso no próprio cardápio.

## Ativar

1. Na aba [[Cardápio]], em **Ferramentas**, clique em [[Fidelidade]].
2. Ligue **Programa ativo**.
3. Em **Compras necessárias**, escolha quantas compras liberam o prêmio (de 2 a 20).
4. Em **Recompensa**, escolha:
- **Item do cardápio**: uma unidade do item escolhido sai de graça quando o cliente coloca no carrinho.
- **Desconto**: em porcentagem ou valor fixo, que entra sozinho no carrinho. Dá para **Exigir valor mínimo de compra**.
5. Confira em **Como o cliente vê** e salve.

![Programa de fidelidade](/docs-img/fidelidade.png)

## Como funciona para o cliente

- Vale para clientes **com conta de cliente** logados no cardápio. Quem não está logado vê o convite para entrar.
- A compra conta quando **você finaliza o pedido** na aba Pedidos.
- O cardápio mostra uma faixa com o progresso, e a aba **Fidelidades** em [conta de cliente](/docs/conta-de-cliente) mostra todos os programas de que ele participa.

> [!info] Se você mudar o número de compras, ninguém perde as compras que já fez. Quem já tinha o prêmio liberado continua com ele.

> [!plano] Programa de fidelidade no plano Pro ou superior. Se o plano mudar para um sem fidelidade, o programa fica bloqueado, mas o progresso dos clientes fica guardado.
`,
  },
];

export default docs;
