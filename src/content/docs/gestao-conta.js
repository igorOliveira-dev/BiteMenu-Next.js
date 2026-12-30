// Guias de "Equipe e gestão" e "Conta e planos". Formato do texto: src/lib/docsMarkdown.js.

const docs = [
  {
    slug: "equipe",
    title: "Logins da equipe, tela da cozinha e de entregas",
    summary: "Crie acessos de caixa, cozinha e entregador, cada um vendo só o que precisa para trabalhar.",
    category: "gestao",
    audience: "estabelecimento",
    plan: "business",
    position: 1,
    keywords: "equipe, funcionário, garçom, caixa, cozinha, entregador, motoboy, login de funcionário, senha da equipe, tela da cozinha, tela de entregas, kds, atribuir entregador",
    sources: ["src/app/dashboard/tabs/Team.jsx", "src/app/equipe/page.jsx", "src/app/equipe/Kitchen.jsx", "src/app/equipe/Delivery.jsx", "src/lib/staff.js"],
    body: `
Com os logins da equipe, cada funcionário entra com o próprio usuário e senha e vê só a parte dele. Nenhum deles acessa o cardápio, as vendas ou o plano.

- **Caixa**: vê e gerencia os pedidos. Se você ativar, também responde o [chat com clientes](/docs/chat-com-clientes).
- **Cozinha**: vê a fila de preparo, com itens, adicionais e observações, e marca o início do preparo e quando o pedido fica pronto.
- **Entregador**: vê as entregas com endereço, link para o mapa, telefone, valor a cobrar e troco, e marca a saída e a entrega.

## Ativar as telas

1. Abra [[Conta]] › [[Equipe]].
2. Ligue as telas que vai usar: **Tela do caixa**, **Tela da cozinha** e **Tela de entregas**. Elas começam desligadas.
3. Para o caixa responder o chat, ligue também **Chat no caixa**. Precisa da tela do caixa e do chat ativados.

Ao desligar uma tela, os logins daquela função perdem o acesso na hora.

## Criar um login

1. Ainda em [[Equipe]], informe o **Nome** (ex.: João), a **Função** e uma **Senha** de no mínimo 6 caracteres.
2. Crie o login. O Bite Menu gera o **usuário**: use [[Copiar usuário]] para enviar ao funcionário.
3. O funcionário entra em [bitemenu.com.br/login](/login) com esse usuário e a senha.

![Equipe](/docs-img/equipe.png)

Esqueceu a senha? O dono gera uma [[Nova senha]] na mesma tela. Para tirar o acesso, use [[Remover]].

## Telas da cozinha e de entregas

Com as telas ligadas, a aba [[Pedidos]] também ganha os botões [[Cozinha]] e [[Entregas]], para o dono ver as mesmas telas.

Na tela de entregas, você escolhe qual entregador leva cada pedido. Com um único entregador, todas as entregas vão para ele automaticamente. As etapas marcadas pela equipe (preparando, pronto, saiu para entrega, entregue) aparecem na hora na aba Pedidos e para o cliente que acompanha o pedido.
`,
  },
  {
    slug: "estoque",
    title: "Controle de estoque",
    summary: "Informe a quantidade de itens e adicionais: o que esgota sai do cardápio sozinho.",
    category: "gestao",
    audience: "estabelecimento",
    plan: "business",
    position: 2,
    keywords: "estoque, quantidade, esgotado, acabou, sem estoque, controle de estoque, inventário, adicional esgotado",
    sources: ["src/app/dashboard/tabs/Stock.jsx", "src/lib/stock.js"],
    body: `
O controle de estoque evita vender o que acabou. Cada pedido desconta a quantidade, e o que chega a zero some do cardápio com a etiqueta **Esgotado** no painel.

## Configurar

1. Na aba [[Cardápio]], em **Ferramentas**, clique em [[Estoque]].
2. Para cada item, informe a quantidade disponível. **Deixe vazio para não controlar** aquele item. Os adicionais ficam na aba **Opções**; a busca e os filtros de categoria e situação ajudam em cardápios grandes.
3. Clique em [[Confirmar estoque]]. Para desfazer o que ainda não foi confirmado, use [[Descartar]].

Item com estoque 0 aparece como **Esgotado** e some do cardápio.

![Controle de estoque](/docs-img/estoque.png)

Use os filtros **Todos**, **Com controle**, **Sem controle** e **Esgotados** e a busca por categoria para encontrar rápido.

## Bom saber

- **Opções com o mesmo nome dividem o mesmo estoque** em todos os itens. Ex.: “Bacon” nos adicionais de vários lanches usa um único estoque de bacon.
- Se o cliente tentar pedir mais do que há, o cardápio avisa **Estoque insuficiente**.
- Para repor, volte ao estoque e atualize a quantidade.
- O [Bite Menu IA](/docs/bite-menu-ia) também atualiza estoque por pedido em texto (“o bacon acabou, zera o estoque dele”).
`,
  },
  {
    slug: "pix-online",
    title: "Pix online: receba o pagamento no cardápio",
    summary: "O cliente paga por Pix dentro do cardápio e o pedido chega já pago. Veja requisitos, cadastro, taxas e saques.",
    category: "gestao",
    audience: "estabelecimento",
    plan: "pro",
    position: 3,
    keywords: "pix online, pagamento online, receber pelo cardápio, validapay, conta de recebimentos, saque, taxa de 5%, cnpj, mei, pedido pago, extrato",
    sources: ["src/app/dashboard/tabs/components/OnlinePayment.jsx", "src/lib/validapay.js", "src/lib/onlineOrders.js", "src/app/menu/[slug]/components/CartDrawer.jsx"],
    body: `
Com o Pix online, o cliente paga por Pix no próprio cardápio, na hora de finalizar. O pedido chega na aba [[Pedidos]] já pago e você não precisa conferir comprovante. O dinheiro cai numa conta de recebimentos em nome da sua empresa, na **ValidaPay**, a processadora parceira do Bite Menu.

## Quem pode usar

- Estabelecimentos nos planos **Pro** ou superior.
- Empresas com **CNPJ** (MEI, ME ou outras). A conta de recebimentos não pode ser aberta só com CPF.

## Como ativar

1. Na aba [[Cardápio]], abra [[Configurar cardápio]] e vá até **Pagamentos**.
2. No bloco **Pix online**, clique em [[Cadastrar pagamento online]].
3. Preencha os dados da empresa e do sócio responsável e envie. O CEP preenche o endereço sozinho.
4. O cadastro passa pela análise da ValidaPay. Se pedirem, use [[Enviar documentos]]. Acompanhe em [[Atualizar status]].
5. Com a conta aprovada, marque **Pix online** nas formas de pagamento e clique em [[Salvar tudo]].

> [!info] O Pix online substitui o PIX com chave: marcar um desmarca o outro. Ele vale para pedidos de entrega e retirada; em pedidos de mesa e de balcão não é oferecido.

## Como o cliente paga

O cliente escolhe PIX ao finalizar. Aparece o QR Code e o código copia e cola com o valor do pedido. Assim que o pagamento é confirmado, a tela avisa o cliente e o pedido entra em [[Pedidos]] como **Pix online (pago)**. Pix gerado e não pago não vira pedido; se o cliente mudar o carrinho, o Pix anterior é cancelado antes de gerar outro.

## Taxas

- **Bite Menu**: 5% do valor pago (incluindo a taxa de entrega), descontados em cada pagamento.
- **ValidaPay**: tarifa por pagamento recebido e, quando houver, por saque, mostrada no extrato.

## Saldo, saques e extrato

Em [[Minha conta de recebimentos]] você vê os dados da conta, o **Saldo disponível**, os saques e o extrato.

- **Saque**: informe o valor e uma chave Pix **do mesmo CNPJ** da conta. Há um limite de saque por dia.
- **Extrato**: cada pagamento mostra cliente, data, valor pago, taxa, tarifa e valor líquido. Filtre por período de até 1 mês e use [[Baixar relatório]] para gerar uma planilha.

> [!atencao] Para devolver um pagamento, fale com o [suporte](/support) informando o pedido: a devolução ainda não é feita pelo painel.
`,
  },
  {
    slug: "bite-menu-ia",
    title: "Bite Menu IA: altere o cardápio pedindo em texto",
    summary: "Peça em português o que quer mudar e a IA prepara as alterações, com preview antes de salvar.",
    category: "gestao",
    audience: "estabelecimento",
    plan: "business",
    position: 4,
    keywords: "inteligência artificial, ia, assistente, chatgpt, importar cardápio, colar cardápio, cadastrar tudo de uma vez, mudar preços em massa, automação",
    sources: ["src/app/dashboard/components/AiAssistant.jsx", "src/lib/assistant.js", "src/app/api/assistant/route.js", "src/lib/aiUsage.js"],
    body: `
O Bite Menu IA é um assistente que altera o cardápio por você. Você escreve o que quer mudar e ele prepara a alteração, sem você procurar a opção em nenhuma tela.

## Onde fica

Na aba [[Cardápio]], no painel da direita, acima de [[Configurar cardápio]]. No celular, o botão fica flutuando junto com o Configurar cardápio. Clique em [[Bite Menu IA]] para abrir.

## O que ele faz

- Cadastra produtos e categorias, inclusive a partir do cardápio inteiro colado em texto.
- Edita nome, descrição, preço e preço promocional.
- Cria e edita variações (tamanhos) e grupos de opções (adicionais).
- Oculta ou exibe categorias, produtos, grupos e opções; move produtos de categoria; destaca e reordena.
- Abre ou fecha a loja manualmente, ou volta a seguir o horário.
- Altera estoque, cupons, horários, taxa de entrega, bairros, pedido mínimo, formas de pagamento, serviços e chave PIX.
- Muda título, descrição, cores e estilo do cardápio.

## Exemplos de pedidos

- “Fecha aos domingos e abre às 18h no sábado”
- “Muda a taxa de entrega para R$ 7”
- “Coloca o grupo Molhos, com barbecue e maionese grátis, em todos os lanches”
- “Coloca um preço promocional de 20% em todos os itens”
- “Cria um cupom PROMO10 de 10% válido até domingo”
- “O bacon acabou, zera o estoque dele”

## Nada é salvo sem você confirmar

Para cada pedido, o assistente mostra o que vai mudar, com o valor antes e depois. Quando a mudança aparece para o cliente (produtos novos, cores, itens ocultos), [[Ver preview]] mostra como o cardápio vai ficar. Só depois você confirma.

Por segurança, ele **não exclui nada**: só cria, altera e oculta. O que você não mencionar continua como está.

## Limite de uso

O uso tem um limite por sessão de 5 horas. A porcentagem usada e o horário em que o limite renova aparecem no topo da janela.

> [!plano] Bite Menu IA está no plano Business ou superior.
`,
  },
  {
    slug: "planos",
    title: "Planos e o que cada um inclui",
    summary: "Compare Free, Plus, Pro, Business e Enterprise: limites, recursos e qual escolher para o seu negócio.",
    category: "conta",
    audience: "estabelecimento",
    plan: null,
    position: 1,
    keywords: "planos, preços, quanto custa, free, grátis, plus, pro, business, enterprise, limites, comparar planos, qual plano",
    sources: ["src/consts/Plans.jsx", "src/components/PlansSection.jsx"],
    body: `
O Bite Menu tem um plano gratuito para começar e planos pagos que liberam mais itens e recursos. A cobrança pode ser mensal ou anual (no anual você paga 10 meses e leva 12). Os preços atuais estão em [Planos](/pricing).

## Free

Para começar e testar, sem compromisso: cardápio digital, até **20 itens**, **4 categorias** e **5 mesas**, controle de pedidos e de vendas.

A partir de **29/01/2027**, o Free inclui **30 pedidos por mês** no painel. Os que passarem disso continuam chegando no seu WhatsApp. Veja [como funciona o limite](/docs/pedidos).

## Plus

Tudo do Free, mais: **pedidos sem limite**, **50 itens**, **10 categorias**, **15 mesas**, estilos Lista e Grade, [destaques e preço promocional](/docs/destaques-e-promocoes), [taxa por bairro e por raio](/docs/entrega-e-taxas), valor mínimo de pedido, [combos](/docs/combos) e cardápio sem marca d'água.

## Pro

Tudo do Plus, mais: **200 itens**, **20 categorias**, **100 mesas**, [impressão de pedidos](/docs/imprimir-pedidos), [dashboard e relatório de vendas](/docs/dashboard-de-vendas), [cupons](/docs/cupons), [programa de fidelidade](/docs/fidelidade) e [Pix online](/docs/pix-online).

## Business

Tudo do Pro, **sem limites** de itens, categorias e mesas, mais: [Bite Menu IA](/docs/bite-menu-ia), [controle de estoque](/docs/estoque), [mensagem do WhatsApp personalizada](/docs/mensagem-whatsapp), ordem da impressão personalizada, [logins da equipe com telas de cozinha e entregas](/docs/equipe), [comandas com QR Code](/docs/comandas) e [pedidos agendados](/docs/agendamento).

## Enterprise

Para quem quer uma presença mais profissional, com atendimento, página e cardápio com a própria cara. Tudo do Business, mais: Atendente IA no cardápio, landing page criada com IA, layout personalizado do cardápio, página de links e insights de vendas com IA.

## Qual escolher

- **Começando agora**: Free. Suba de plano quando bater nos limites.
- **Mais de 30 pedidos por mês, delivery com bairros ou promoções**: Plus.
- **Já imprime pedidos e quer números e fidelização**: Pro.
- **Operação com equipe, salão e estoque**: Business.

Veja [como assinar, trocar ou cancelar](/docs/assinatura).
`,
  },
  {
    slug: "assinatura",
    title: "Assinar, trocar ou cancelar o plano",
    summary: "Como contratar um plano, mudar de plano no meio do ciclo, trocar a forma de pagamento e cancelar.",
    category: "conta",
    audience: "estabelecimento",
    plan: null,
    position: 2,
    keywords: "assinar, contratar, pagar plano, upgrade, downgrade, trocar plano, mudar plano, cancelar assinatura, boleto, cartão, pix automático, fatura, cobrança, forma de pagamento, restaurar assinatura",
    sources: ["src/app/dashboard/tabs/PlanDetails.jsx", "src/components/PlansSection.jsx", "src/app/dashboard/pricing/page.jsx"],
    body: `
## Assinar um plano

1. No painel, clique em [[Melhorar plano!]] no topo (ou acesse [[Conta]] › **Plano atual**).
2. Escolha **mensal** ou **anual** e o plano.
3. Escolha a forma de pagamento: **Pix Automático**, **cartão de crédito** ou **boleto**. No Pix Automático você autoriza uma vez no app do banco e o débito passa a ser automático.
4. Conclua o pagamento. Pix e cartão liberam o plano em poucos minutos; boleto, em até 3 dias úteis após o pagamento.

![Página de planos](/docs-img/planos.png)

## Trocar de plano

Em [[Conta]] › [[Detalhes do plano]], clique em [[Trocar de plano]] e escolha o novo:

- **Para um plano maior**: você paga só a diferença proporcional aos dias que faltam no ciclo atual e o plano novo vale na hora.
- **Para um plano menor**: nada é cobrado agora. A troca fica agendada para o fim do período pago e aparece como **Troca agendada**, com a opção [[Desfazer]].

## Trocar a forma de pagamento

Em [[Detalhes do plano]], use [[Alterar forma de pagamento]]. Se houver cobrança em aberto, ela é reemitida na nova forma (e o boleto em aberto é cancelado); senão, a troca vale a partir da próxima cobrança. A fatura chega no seu e-mail antes do vencimento.

Se a cobrança no cartão ou no Pix Automático não passar, use [[Regularizar pagamento]] no aviso do painel e escolha outra forma ou [[Usar outro cartão]]. O prazo é de 7 dias após o vencimento; depois disso, a assinatura é encerrada e a conta volta para o plano Free.

## Cancelar

1. Em [[Detalhes do plano]], clique em [[Cancelar assinatura]].
2. Se quiser, conte o motivo: ajuda a gente a melhorar.
3. Confirme.

Você continua com o plano até o fim do período já pago, sem novas cobranças. Mudou de ideia antes do fim? A assinatura pode ser restaurada na mesma tela.

> [!info] Ao ir para um plano menor, nada é apagado. Mesas acima do novo limite ficam desabilitadas, e o painel não deixa criar itens e categorias além do limite do plano. No Free, os novos pedidos contam para o [limite de 30 por mês](/docs/pedidos) (a partir de 29/01/2027). Recursos que o novo plano não inclui ficam bloqueados até você voltar a ter acesso.
`,
  },
  {
    slug: "minha-conta",
    title: "Dados da conta, senha e exclusão",
    summary: "Altere nome, e-mail e telefone do WhatsApp, recupere a senha, saia da conta ou peça a exclusão.",
    category: "conta",
    audience: "estabelecimento",
    plan: null,
    position: 3,
    keywords: "minha conta, alterar email, mudar telefone, número do whatsapp, esqueci a senha, recuperar senha, trocar senha, sair, excluir conta, apagar conta",
    sources: ["src/app/dashboard/tabs/Account.jsx", "src/app/recuperar-senha/page.tsx", "src/app/update-password/page.tsx"],
    body: `
Na aba [[Conta]] ficam os seus dados, o plano atual e a equipe.

![Aba Conta](/docs-img/conta.png)

## Alterar nome, e-mail e telefone

- [[Alterar nome]]: o nome do dono da conta.
- [[Alterar email]]: informe o novo e-mail e confirme pelo link enviado para ele. A troca só vale depois da confirmação.
- **Telefone**: é o WhatsApp que recebe a confirmação dos pedidos. Mantenha sempre o número que atende os clientes.

## Esqueci minha senha

1. Na tela de [login](/login), clique em [[Esqueci minha senha]].
2. Informe o e-mail da conta.
3. Abra o link recebido por e-mail e defina a nova senha.

> [!dica] Não achou o e-mail? Confira o spam e a aba Promoções. Funcionários da equipe não recuperam senha por e-mail: o dono gera uma nova em [Equipe](/docs/equipe).

## Sair da conta

Em [[Conta]], clique em [[Sair da conta]].

## Excluir a conta

Em [[Conta]], clique em [[Excluir minha conta]] e confirme. O cardápio sai do ar na hora e os dados (cardápio, produtos, pedidos e imagens) são apagados em até 15 dias. Até lá, dá para desistir em [[Cancelar pedido]].

> [!atencao] Depois de apagados, os dados não podem ser recuperados. Se tiver uma assinatura ativa, cancele-a antes em [[Detalhes do plano]].
`,
  },
];

export default docs;
