import Link from "next/link";
import React from "react";
import { plans } from "@/consts/Plans";

const enterprise = plans.find((p) => p.id === "enterprise");

export const metadata = {
  title: "Planos - Bite Menu",
  description: "Guias completos, perguntas frequentes e instruções para usar o Bite Menu e criar seu cardápio digital.",

  alternates: {
    canonical: "https://www.bitemenu.com.br/docs/planos",
  },

  openGraph: {
    title: "Planos - Bite Menu",
    description: "Aprenda a usar o Bite Menu com nossos guias e FAQs.",
    url: "https://www.bitemenu.com.br/docs/planos",
    siteName: "Bite Menu",
    type: "website",
  },
};

const page = () => {
  return (
    <div className="max-w-[1080px] flex flex-col scroll-mt-[90px]">
      <h1 className="default-h1">Planos</h1>

      <section className="mt-4 scroll-mt-[90px]" id="como-funcionam-os-planos">
        <h2 className="docs-title">Como funcionam os planos?</h2>
        <p className="docs-paragraph">
          Os <strong>planos do Bite Menu</strong> são projetados para atender às necessidades de diferentes tipos de
          estabelecimento, oferecendo recursos e funcionalidades mais avançados à medida que você sobe de plano. Cada plano
          inclui um conjunto específico de recursos, como número de itens no cardápio, personalização, dashboards, entre
          outros. Você pode escolher o plano que melhor se encaixa no seu negócio e atualizar ou cancelar a qualquer momento.
        </p>

        <p className="docs-paragraph">
          Para saber mais sobre os recursos específicos de cada plano, continue lendo as seções abaixo.
        </p>
      </section>

      <section className="mt-4 scroll-mt-[90px]" id="assinatura-de-planos">
        <h2 className="docs-title">Assinatura de Planos</h2>
        <p className="docs-paragraph">
          Você pode assinar qualquer um dos planos do Bite Menu a qualquer momento. A cobrança pode ser mensal ou anual (no anual
          você paga 10 meses e leva 12) e você escolhe pagar por PIX, boleto ou cartão de crédito na página de pagamento.
        </p>
        <p className="docs-paragraph">
          Assim que o pagamento é confirmado (PIX e cartão em poucos minutos, boleto em até 3 dias úteis), você passa a ter
          acesso aos recursos do plano escolhido. Você pode cancelar a qualquer momento em Detalhes do Plano, e continua com
          o plano até o fim do período já pago. Para trocar de plano, cancele a assinatura atual e assine o novo plano
          quando ela terminar.
        </p>
        <p className="docs-paragraph">
          Para fazer a assinatura, você deve acessar a{" "}
          <a href="https://www.bitemenu.com.br/pricing" className="underline text-brand-red hover:opacity-80">
            página de planos
          </a>{" "}
          e selecionar o plano desejado.
        </p>
      </section>

      <section className="mt-4 scroll-mt-[90px]" id="free">
        <h2 className="docs-title">Plano Free</h2>
        <p className="docs-paragraph">
          O <strong>Plano Free</strong> é feito para estabelecimentos que estão começando e querem experimentar o Bite Menu
          sem compromisso. Ele inclui recursos básicos para criar e gerenciar seu cardápio digital, com as seguintes
          limitações:
        </p>
        <ul className="docs-paragraph list-disc pl-6">
          <li>Limite de 20 itens no cardápio</li>
          <li>Limite de 4 categorias no cardápio</li>
          <li>Limite de 5 mesas para pedidos via QR Code</li>
          <li>Não inclui diversas funcionalidades do Plus e do Pro</li>
        </ul>
      </section>

      <section className="mt-4 scroll-mt-[90px]" id="plus">
        <h2 className="docs-title">Plano Plus</h2>
        <p className="docs-paragraph">
          O <strong>Plano Plus</strong> é ideal para estabelecimentos que desejam expandir suas funcionalidades e oferecer
          uma experiência mais rica aos clientes. Ele inclui todos os recursos do plano básico, além de:
        </p>
        <ul className="docs-paragraph list-disc pl-6">
          <li>Limite de 50 itens no cardápio</li>
          <li>Limite de 10 categorias no cardápio</li>
          <li>Limite de 15 mesas para pedidos via QR Code</li>
          <li>Diferentes layouts para o cardápio</li>
          <li>Função de preços promocionais, onde é possível definir descontos e ofertas em seus produtos</li>
          <li>Lista de produtos em destaque, os produtos selecionados aparecerão em destaque no começo do cardápio</li>
          <li>Opção de taxas de entrega diferentes para cada bairro</li>
          <li>Criação de combos que aplicam descontos automaticamente</li>
        </ul>
      </section>

      <section className="mt-4 scroll-mt-[90px]" id="pro">
        <h2 className="docs-title">Plano Pro</h2>
        <p className="docs-paragraph">
          O <strong>Plano Pro</strong> é destinado a estabelecimentos que buscam maximizar sua
          presença digital e otimizar suas operações. Ele inclui todos os recursos dos planos anteriores, além de:
        </p>
        <ul className="docs-paragraph list-disc pl-6">
          <li>Limite de 200 itens no cardápio</li>
          <li>Limite de 20 categorias no cardápio</li>
          <li>Limite de 100 mesas para pedidos via QR Code</li>
          <li>Impressão de pedidos</li>
          <li>Dashboard de vendas para análise de desempenho</li>
          <li>Download de relatório de vendas em CSV</li>
          <li>Criação de cupons de desconto para o cardápio</li>
          <li>
            Programa de fidelidade: a cada tantas compras (de 2 a 20, você escolhe), a próxima sai com um prêmio, que
            pode ser um item grátis do cardápio ou um desconto em porcentagem ou valor fixo. O cliente acompanha o
            progresso no cardápio e o prêmio entra sozinho no carrinho. Vale para clientes logados, e a compra conta
            quando você finaliza o pedido. Se você mudar o número de compras, nenhum cliente perde as compras que já fez
          </li>
          <li>
            <Link href="/docs/pix-online" className="underline text-brand-red hover:opacity-80">
              Pix online
            </Link>
            : o cliente paga no cardápio e o pedido chega pago (taxa de 5% por pagamento)
          </li>
          <li>Prioridade no suporte</li>
        </ul>
      </section>

      <section className="mt-4 scroll-mt-[90px]" id="business">
        <h2 className="docs-title">Plano Business</h2>
        <p className="docs-paragraph">
          O <strong>Plano Business</strong> é voltado para estabelecimentos com operação maior.
          Ele inclui todos os recursos do Pro, além de:
        </p>
        <ul className="docs-paragraph list-disc pl-6">
          <li>Sem limites de itens, categorias e mesas</li>
          <li>
            <Link href="/docs/bite-menu-ia" className="underline text-brand-red hover:opacity-80">
              Bite Menu IA
            </Link>
            : assistente que altera o cardápio por você a partir de um pedido em texto
          </li>
          <li>Controle de estoque</li>
          <li>
            Agendamento de pedidos: o cliente escolhe dia e horário da entrega ou retirada, dentro do horário de
            funcionamento. Ative em Configurações → Serviços e entrega, deixando o agendamento opcional ou obrigatório
            (só agendamento) e definindo a antecedência mínima. Os pedidos agendados aparecem no calendário da aba Agenda
          </li>
          <li>
            Mensagem do WhatsApp personalizada: edite a mensagem de confirmação do pedido que o cliente envia, usando
            tags para inserir os dados do pedido onde quiser
          </li>
          <li>Ordem da impressão personalizada: escolha a ordem das informações que aparecem na impressão do pedido</li>
          <li>
            Logins para a equipe: crie acessos de caixa, cozinha e entregador, cada um com usuário e senha próprios e
            sem acesso ao cardápio, às vendas ou ao plano
          </li>
          <li>
            Tela da cozinha: fila de preparo com os itens, adicionais e observações de cada pedido, onde a cozinha marca
            o início do preparo e quando o pedido fica pronto
          </li>
          <li>
            Tela de entregas: pedidos de entrega com endereço, link para o mapa, telefone, valor a cobrar e troco, onde o
            entregador marca a saída e a entrega
          </li>
          <li>
            Atribuição de entregas: escolha qual entregador leva cada pedido (com um único entregador, todas as entregas
            vão para ele automaticamente)
          </li>
          <li>Status do pedido nos Pedidos (recebido, preparando, pronto, saiu para entrega, entregue), com filtro por status</li>
          <li>
            Comandas com QR Code: imprima comandas com a identidade do seu estabelecimento e entregue uma a cada cliente.
            O cliente mostra a comanda para a câmera (no próprio celular ou no tablet da mesa) para enviar o pedido ou
            ver a conta. Cada comanda tem sua própria conta, que você fecha no painel escolhendo a forma de pagamento.
            Crie as comandas e ative em Mesas → Comandas
          </li>
        </ul>
        <p className="docs-paragraph">
          As telas de caixa, cozinha e entregas começam desativadas: ative cada uma em Conta → Equipe conforme a
          necessidade. Ao desativar uma tela, os logins daquela função perdem o acesso na hora. O funcionário entra em{" "}
          <a href="https://www.bitemenu.com.br/login" className="underline text-brand-red hover:opacity-80">
            bitemenu.com.br/login
          </a>{" "}
          com o usuário e a senha definidos pelo dono; para trocar a senha, o dono gera uma nova na aba Equipe.
        </p>
      </section>

      <section className="mt-4 scroll-mt-[90px]" id="enterprise">
        <h2 className="docs-title">Plano Enterprise</h2>
        <p className="docs-paragraph">
          O <strong>Plano Enterprise</strong> é para estabelecimentos que querem uma presença mais profissional, com
          atendimento, página e cardápio com a própria cara. Não é o plano para a maioria: o Business já cobre toda a
          operação do dia a dia. O Enterprise faz sentido quando a apresentação da sua marca passa a ser tão importante
          quanto o cardápio em si. Ele inclui todos os recursos do Business, além de:
        </p>
        <ul className="docs-paragraph list-disc pl-6">
          <li>
            Atendente IA: o cliente faz o pedido conversando no cardápio. A IA mostra as opções, tira dúvidas sobre a
            loja e monta o carrinho; a finalização do pedido continua a mesma de sempre. Ative na aba Atendente IA
          </li>
          <li>
            Landing page criada com IA: uma página de apresentação do seu estabelecimento, criada e ajustada por
            conversa, sem precisar de designer ou programador
          </li>
          <li>
            Layout personalizado: monte o cardápio bloco por bloco (banner, cabeçalho, destaques, produtos e outros),
            escolhendo ordem, cores e disposição, com a IA ajudando a criar ou ajustar
          </li>
          <li>
            Página de links: uma página com os botões do seu estabelecimento (cardápio, WhatsApp, redes sociais e o
            que mais quiser) para usar na bio das redes
          </li>
          <li>
            Insights de vendas com IA: no dashboard de vendas, a IA analisa o período escolhido e devolve sugestões
            práticas para vender mais
          </li>
        </ul>
        <p className="docs-paragraph">
          Os recursos de IA do Enterprise têm um limite mensal de uso, que acompanha no próprio painel.
        </p>
        {enterprise?.comingSoon && (
          <p className="docs-paragraph">
            <strong>O Plano Enterprise ainda não está disponível para contratação.</strong> Ele será liberado em breve na
            página de planos.
          </p>
        )}
      </section>


      <section className="mt-4 scroll-mt-[90px]" id="troca-de-plano">
        <h2 className="docs-title">Troca de Plano</h2>
        <p className="docs-paragraph">
          O passo a passo abaixo é referente à troca de plano, ou seja, para quem já é assinante de um plano e deseja alterar
          para outro. Se você ainda não é assinante, basta acessar a{" "}
          <a href="https://www.bitemenu.com.br/pricing" className="underline text-brand-red hover:opacity-80">
            página de planos
          </a>{" "}
          e escolher o plano que melhor se encaixa no seu negócio.
        </p>
        <p className="docs-paragraph">
          Você pode alterar seu plano a qualquer momento através da sua conta no Bite Menu. Para fazer a troca, siga os
          passos abaixo:
        </p>
        <ol className="docs-paragraph list-decimal pl-6">
          <li>
            Acesse seu{" "}
            <a href="https://www.bitemenu.com.br/dashboard" className="underline text-brand-red hover:opacity-80">
              dashboard do Bite Menu
            </a>
          </li>
          <li>Vá para a aba "Conta"</li>
          <li>Acesse "Detalhes do plano"</li>
          <li>Cancele o plano atual</li>
          <li>
            Acesse a{" "}
            <a href="https://www.bitemenu.com.br/pricing" className="underline text-brand-red hover:opacity-80">
              página de planos
            </a>
          </li>
          <li>Escolha o novo plano e realize a assinatura</li>
        </ol>
      </section>

      <section className="mt-4 scroll-mt-[90px]" id="cancelamento">
        <h2 className="docs-title">Cancelamento</h2>
        <p className="docs-paragraph">
          Você pode cancelar seu plano a qualquer momento através da sua conta no Bite Menu. Para fazer o cancelamento, siga
          os passos abaixo:
        </p>
        <ol className="docs-paragraph list-decimal pl-6">
          <li>
            Acesse seu{" "}
            <a href="https://www.bitemenu.com.br/dashboard" className="underline text-brand-red hover:opacity-80">
              dashboard do Bite Menu
            </a>
          </li>
          <li>Vá para a aba "Conta"</li>
          <li>Acesse "Detalhes do plano"</li>
          <li>Cancele o plano atual</li>
        </ol>
        <p className="docs-paragraph">
          Após o cancelamento, os benefícios do seu plano serão cancelados imediatamente. Se você tiver mais itens,
          categorias ou mesas do que é permitido no plano gratuito, você não poderá editar itens ou criar itens novos até
          que esteja dentro dos limites do plano, e as mesas excedentes serão desativadas automaticamente. No entanto, seu
          cardápio continuará funcionando normalmente para os clientes.
        </p>
      </section>

      <section className="mt-4 scroll-mt-[90px]" id="seguranca">
        <h2 className="docs-title">Segurança</h2>
        <p className="docs-paragraph">
          A segurança dos dados dos nossos clientes é uma prioridade. Utilizamos medidas de proteção avançadas para garantir
          que suas informações estejam sempre seguras.
        </p>
        <p className="docs-paragraph">
          Armazenamos em nosso banco de dados apenas as informações necessárias para identificar sua conta e verificar o
          estado do seu plano.
        </p>
        <p className="docs-paragraph">Não armazenamos informações de pagamento ou dados pessoais desnecessários.</p>
        <p className="docs-paragraph">
          Para garantir a segurança das transações, utilizamos um processador de pagamentos confiável
          e seguro, que lida com todas as informações de pagamento de forma segura.
        </p>
      </section>
    </div>
  );
};

export default page;
