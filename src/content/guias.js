// Páginas públicas para quem ainda está escolhendo um cardápio digital (/guias/[slug]).
// Mesmo Markdown do /docs. Guia novo: basta adicionar aqui (entra no sitemap sozinho) e citar no public/llms.txt.
import { plans } from "@/consts/Plans";

const price = (id) => `R$ ${plans.find((p) => p.id === id).price}`;
const yearly = (id) => `R$ ${plans.find((p) => p.id === id).yearlyPrice}`;

export const GUIAS = [
  {
    slug: "criar-cardapio-digital-gratis",
    title: "Como criar um cardápio digital grátis",
    summary: "Passo a passo para montar o cardápio online do seu restaurante, lanchonete ou delivery e receber pedidos no WhatsApp.",
    updated: "2026-12-30",
    body: `
Para criar um cardápio digital grátis, você faz uma conta em um sistema como o Bite Menu, informa o nome do negócio, cadastra categorias e produtos com preço e foto e compartilha o link ou o QR Code com os clientes. Não precisa saber programar nem informar cartão de crédito.

## O que ter em mãos

- Nome do estabelecimento e o WhatsApp que atende os pedidos
- Lista de produtos com preços
- Fotos dos itens mais vendidos (dá para adicionar depois)
- Logo e uma imagem de capa, se tiver
- Horários, formas de pagamento e taxa de entrega

## Passo a passo no Bite Menu

1. **Crie a conta** em [bitemenu.com.br/register](/register), com nome, telefone, e-mail e senha.
2. **Informe o nome do estabelecimento** e como você atende: entrega, retirada ou consumo no local.
3. **Escolha logo, capa e cores.** O cardápio já ganha um link próprio.
4. **Cadastre as categorias**, como Lanches, Bebidas e Sobremesas.
5. **Adicione os produtos** com preço, descrição e foto. Se precisar, inclua tamanhos e adicionais.
6. **Configure horários, pagamento e entrega.**
7. **Compartilhe o link** no WhatsApp e no Instagram e coloque o QR Code no balcão ou nas mesas.

![Cardápio aberto no celular do cliente|celular](/docs-img/cel-cardapio.png)

## O que o plano grátis inclui

O plano Free do Bite Menu não expira e não pede cartão. Ele tem cardápio digital, controle de pedidos e de vendas, até 20 itens, 4 categorias e 5 mesas. A partir de 29/01/2027, inclui também 30 pedidos por mês no painel: os que passarem disso continuam chegando no seu WhatsApp.

Se o cardápio crescer, os planos pagos aumentam esses limites. Veja [quanto custa um cardápio digital](/guias/quanto-custa-cardapio-digital).

## Cardápio digital ou PDF?

- **PDF ou foto:** serve para mostrar os preços, mas o cliente precisa digitar o pedido e cada mudança exige um arquivo novo.
- **Cardápio digital:** o cliente escolhe os itens, vê o total e envia o pedido organizado. Mudou o preço, o link continua o mesmo.

## Perguntas comuns

### O cliente precisa instalar aplicativo?

Não. O cardápio abre no navegador do celular ou do computador, pelo link ou pelo QR Code.

### Preciso ter CNPJ?

Não para criar o cardápio e receber pedidos. O CNPJ só é exigido para o Pix online, um recurso opcional do plano Pro ou superior.

### Consigo mudar os preços depois?

Sim. Você altera no painel e o próximo cliente que abrir o link já vê o preço novo.
`,
  },
  {
    slug: "cardapio-digital-delivery-whatsapp",
    title: "Cardápio digital para delivery com pedidos no WhatsApp",
    summary: "Como funciona o pedido pelo cardápio digital, do carrinho à mensagem pronta no WhatsApp do estabelecimento.",
    updated: "2026-12-30",
    body: `
Um cardápio digital para delivery é uma página em que o cliente escolhe os produtos, informa o endereço e a forma de pagamento e envia o pedido pronto para o WhatsApp do estabelecimento. No Bite Menu, o pedido também fica registrado em um painel, então você não depende só da conversa para se organizar.

## Como o pedido funciona

1. O cliente abre o link do cardápio, sem instalar nada.
2. Escolhe os itens, os adicionais e escreve observações, como “sem cebola”.
3. Informa nome, telefone e endereço de entrega.
4. Escolhe a forma de pagamento e confirma.
5. O pedido aparece no seu painel, e o WhatsApp do cliente abre com a mensagem pronta para enviar a você.

![Confirmação do pedido no WhatsApp|celular](/docs-img/cel-whatsapp.png)

## O que muda em relação a anotar pela conversa

- O pedido chega com itens, adicionais, endereço e total no mesmo lugar.
- O cliente vê fotos e preços sem precisar perguntar.
- Os pedidos ficam em uma lista, com a etapa de cada um.
- O cardápio mostra se a loja está aberta e os horários.

## Taxa de entrega

Você pode usar uma taxa fixa. A partir do plano Plus, também dá para cobrar **por bairro** ou **por distância** e definir um valor mínimo de pedido. Veja [entrega e taxas](/docs/entrega-e-taxas).

## Quanto o Bite Menu cobra por pedido

Nos pedidos pagos direto ao estabelecimento, em dinheiro, maquininha ou na sua chave Pix, o Bite Menu não cobra comissão, em nenhum plano. A exceção é o **Pix online**, opcional a partir do plano Pro: nele o cliente paga dentro do cardápio, com taxa de 5% do Bite Menu mais as tarifas da processadora. Veja [como funciona o Pix online](/docs/pix-online).

## Cardápio próprio ou aplicativo de entrega?

- **Aplicativo de entrega:** pode trazer clientes que ainda não conhecem você, mas costuma cobrar comissão sobre os pedidos.
- **Cardápio próprio:** você divulga o seu link e fala direto com o cliente, mas a divulgação e a entrega ficam por sua conta.

Muitos negócios podem usar os dois: o aplicativo para ser descoberto e o cardápio próprio para quem já é cliente.

## Como começar

O plano Free tem cardápio digital e pedidos pelo WhatsApp. A partir de 29/01/2027, o painel mostra os detalhes de até 30 pedidos por mês no Free; nos planos pagos, não há limite. Siga o passo a passo de [como criar um cardápio digital grátis](/guias/criar-cardapio-digital-gratis).
`,
  },
  {
    slug: "quanto-custa-cardapio-digital",
    title: "Quanto custa um cardápio digital?",
    summary: "Preços dos planos do Bite Menu, o que cada um inclui e os custos que vale conferir antes de escolher um sistema.",
    updated: "2026-12-30",
    body: `
No Bite Menu, dá para ter um cardápio digital de graça, sem prazo para acabar. Os planos pagos vão de **${price("plus")}** a **${price("enterprise")} por mês** e aumentam os limites e os recursos.

## Preços do Bite Menu

- **Free, R$ 0:** até 20 itens, 4 categorias, 5 mesas e, a partir de 29/01/2027, 30 pedidos por mês no painel, com controle de pedidos e de vendas.
- **Plus, ${price("plus")} por mês ou ${yearly("plus")} por ano:** até 50 itens e 10 categorias, pedidos sem limite, taxa por bairro e por raio, destaques, promoções e combos.
- **Pro, ${price("pro")} por mês ou ${yearly("pro")} por ano:** até 200 itens e 20 categorias, impressão de pedidos, relatórios de vendas, cupons, fidelidade e Pix online.
- **Business, ${price("business")} por mês ou ${yearly("business")} por ano:** sem limite de itens, categorias e mesas, com estoque, logins da equipe, tela de cozinha, comandas e assistente de IA.
- **Enterprise, ${price("enterprise")} por mês ou ${yearly("enterprise")} por ano:** tudo do Business, mais atendente de IA, página do estabelecimento e layout personalizado.

Não há fidelidade: a assinatura pode ser cancelada pelo painel. Compare tudo em [planos e preços](/pricing).

## Custos para conferir em qualquer sistema

- **Mensalidade:** veja se existe plano grátis e se ele tem prazo.
- **Comissão por pedido:** pergunte se há porcentagem sobre as vendas.
- **Taxa de pagamento online:** costuma ser cobrada à parte quando o cliente paga pelo sistema.
- **Taxa de instalação e fidelidade:** confira o contrato antes de assinar.
- **Limites:** número de itens, categorias, pedidos e usuários.

No Bite Menu não há comissão nos pedidos pagos direto ao estabelecimento. O Pix online, que é opcional, tem taxa de 5% mais as tarifas da processadora.

## Qual plano escolher

- **Está começando ou tem poucos produtos:** Free.
- **Faz delivery com taxas por bairro e promoções:** Plus.
- **Imprime pedidos e quer acompanhar as vendas:** Pro.
- **Tem equipe, salão e estoque:** Business.
- **Quer página e cardápio com visual próprio:** Enterprise.

Comece pelo Free e mude só quando sentir falta de algo. Veja [como criar um cardápio digital grátis](/guias/criar-cardapio-digital-gratis).
`,
  },
].map((g) => ({ ...g, body: g.body.trim() }));
