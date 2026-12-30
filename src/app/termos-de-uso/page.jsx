import Return from "@/components/Return";
import Link from "next/link";
import React from "react";

const page = () => {
  return (
    <div className="flex flex-col items-center">
      <div className="fixed bg-translucid rounded-lg backdrop-blur-2xl top-2 left-2">
        <Return />
      </div>
      <div className="max-w-2xl flex flex-col gap-6 p-4 pt-12">
        <h1 className="default-h1">Termos de Uso – Bite Menu</h1>

        <p>Última atualização: 30/12/2026</p>

        <p>
          Bem-vindo ao <strong>Bite Menu</strong>, plataforma operada por{" "}
          <strong>BITE MENU TECNOLOGIA LTDA</strong>, inscrita no CNPJ sob o nº 67.096.848/0001-37. Antes de
          utilizar a plataforma, leia atentamente estes Termos de Uso. Eles regulam a relação entre você (doravante{" "}
          <strong>"Usuário"</strong> ou <strong>"Estabelecimento"</strong>) e o Bite Menu no acesso e uso de todos os
          serviços oferecidos.
        </p>

        {/* 1. Aceitação dos Termos */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">1. Aceitação dos Termos</h2>
          <p>
            Ao criar uma conta, acessar o painel do Bite Menu ou utilizar qualquer funcionalidade da plataforma, você declara
            ter lido, compreendido e concordado integralmente com estes Termos de Uso, com a{" "}
            <Link
              href="https://www.bitemenu.com.br/politica-de-privacidade"
              className="underline text-brand-red hover:opacity-80"
            >
              Política de Privacidade
            </Link>{" "}
            do Bite Menu e com quaisquer termos adicionais aplicáveis a funcionalidades específicas.
          </p>
          <p>
            Caso não concorde com qualquer disposição destes Termos, não utilize a plataforma. O uso continuado dos serviços
            após a publicação de uma nova versão dos Termos implica aceitação das alterações realizadas.
          </p>
          <p>
            A utilização da plataforma é permitida apenas para pessoas com capacidade civil plena nos termos da legislação
            brasileira. Pessoas menores de 18 anos somente poderão utilizar o Bite Menu mediante autorização expressa de seus
            responsáveis legais, que assumirão integral responsabilidade pelo uso.
          </p>
        </section>

        {/* 2. Definições */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">2. Definições</h2>
          <p>Para fins destes Termos, as expressões abaixo têm os seguintes significados:</p>
          <ul className="list-disc ml-6">
            <li>
              <strong>Bite Menu / Plataforma:</strong> o serviço de software como serviço (SaaS) disponível em{" "}
              <a
                href="https://www.bitemenu.com.br"
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-brand-red hover:opacity-80"
              >
                www.bitemenu.com.br
              </a>
              , que permite a criação, gestão e divulgação de cardápios digitais.
            </li>
            <li>
              <strong>Usuário / Estabelecimento:</strong> pessoa física ou jurídica que cria uma conta no Bite Menu para
              gerenciar um cardápio digital.
            </li>
            <li>
              <strong>Consumidor Final / Comprador:</strong> pessoa que acessa o cardápio de um estabelecimento para
              visualizar produtos e fazer pedidos.
            </li>
            <li>
              <strong>Cardápio Digital:</strong> a página pública do estabelecimento no Bite Menu, acessível via link ou QR
              Code, que exibe os produtos, preços e condições de pedido.
            </li>
            <li>
              <strong>Pedido:</strong> a seleção de produtos pelo consumidor final que resulta no envio de uma mensagem
              formatada ao WhatsApp do estabelecimento e/ou no registro no painel do Bite Menu.
            </li>
            <li>
              <strong>Plano:</strong> o nível de assinatura contratado pelo estabelecimento (Free, Plus ou Pro), determinando
              os recursos e limites disponíveis.
            </li>
            <li>
              <strong>ValidaPay:</strong> a processadora de pagamentos utilizada pelo Bite Menu para as cobranças de
              assinatura dos planos pagos e para o Pix online.
            </li>
            <li>
              <strong>Pix online:</strong> recurso opcional que permite ao consumidor final pagar o pedido por Pix no
              próprio cardápio digital, com o valor creditado na Conta de Recebimentos do estabelecimento.
            </li>
            <li>
              <strong>Conta de Recebimentos:</strong> conta de pagamento aberta na ValidaPay em nome do estabelecimento
              (subconta vinculada ao Bite Menu), que recebe os pagamentos feitos por Pix online.
            </li>
          </ul>
        </section>

        {/* 3. Elegibilidade e Cadastro */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">3. Elegibilidade e Cadastro</h2>
          <p>Para criar uma conta no Bite Menu, o Usuário deve:</p>
          <ul className="list-disc ml-6">
            <li>Fornecer informações verdadeiras, precisas e completas durante o cadastro;</li>
            <li>Manter os dados cadastrais atualizados;</li>
            <li>Criar apenas uma conta por estabelecimento;</li>
          </ul>
          <p>
            O Usuário é o único responsável pela segurança das suas credenciais de acesso (e-mail e senha). Qualquer
            atividade realizada com suas credenciais é de sua responsabilidade, inclusive acessos não autorizados decorrentes
            de negligência na guarda das credenciais.
          </p>
          <p>
            Em caso de suspeita de acesso indevido, o Usuário deve alterar sua senha imediatamente e comunicar o Bite Menu
            pelo e-mail <strong>contato@bitemenu.com.br</strong>.
          </p>
          <p>
            O Bite Menu se reserva o direito de recusar cadastros ou cancelar contas a seu critério, especialmente nos casos
            previstos na Seção 14 destes Termos.
          </p>
        </section>

        {/* 4. Planos e Recursos */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">4. Planos e Recursos</h2>
          <p>O Bite Menu oferece os seguintes planos de acesso:</p>
          <ul className="list-disc ml-6">
            <li>
              <strong>Free (Gratuito):</strong> sem custo, sem prazo de expiração, sem necessidade de cartão de crédito.
              Inclui cardápio digital, controle de pedidos, controle de vendas, com limite de 20 itens e 4 categorias e, a partir de
              29/01/2027, de 30 pedidos por mês no painel.
            </li>
            <li>
              <strong>Plus (R$ 29,90/mês ou R$ 299,00/ano):</strong> inclui todos os recursos do Free, com limite ampliado para 50 itens e 10
              categorias, maior personalização do cardápio e configuração de taxa de entrega por bairro.
            </li>
            <li>
              <strong>Pro (R$ 49,90/mês ou R$ 499,00/ano):</strong> inclui todos os recursos do Plus, com limite de 200 itens e 20 categorias,
              impressão de pedidos, dashboard de vendas avançado com filtros por período, análise de ticket médio e relatório
              de vendas.
            </li>
          </ul>
          <p>
            Os recursos específicos de cada plano estão sujeitos a atualização pelo Bite Menu, com comunicação prévia aos
            usuários afetados. O Bite Menu pode lançar novos recursos, modificar recursos existentes ou descontinuar
            funcionalidades com aviso prévio razoável, exceto em casos de urgência técnica, legal ou de segurança.
          </p>
          <p>
            O plano Free é oferecido sem garantia de disponibilidade permanente. O Bite Menu pode, a qualquer momento,
            modificar os limites ou as condições do plano gratuito, com aviso prévio de pelo menos 30 dias aos usuários
            ativos.
          </p>
          <p>
            A partir de 29/01/2027, o plano Free inclui até 30 pedidos por mês no painel, contados por mês do calendário, no
            horário de Brasília. Os pedidos acima desse limite continuam podendo ser enviados pelo consumidor ao WhatsApp do
            estabelecimento, mas seus itens e endereço ficam disponíveis no painel apenas com a contratação de um plano pago.
            Pedidos de mesa, de comanda e registrados no balcão pelo estabelecimento não entram na contagem. Os pedidos
            recebidos antes de 29/01/2027 não são bloqueados, mas os de janeiro de 2027 entram na contagem daquele mês.
          </p>
          <p>
            Os planos pagos não têm limite de quantidade de pedidos. Os demais limites dos planos referem-se à quantidade de
            itens, categorias e mesas e ao acesso a determinadas funcionalidades.
          </p>
          <p>
            Você pode verificar os detalhes de cada plano a qualquer momento em{" "}
            <a href="/docs/planos" className="underline text-brand-red hover:opacity-80">
              nossa página de planos
            </a>
            .
          </p>
        </section>

        {/* 5. Pagamento e Cobrança */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">5. Pagamento e Cobrança</h2>
          <p>
            As assinaturas dos planos Plus e Pro são cobradas mensal ou anualmente, conforme o ciclo escolhido, com renovação
            automática ao fim de cada ciclo, por
            meio da <strong>ValidaPay</strong>, processadora de pagamentos parceira do Bite Menu. O Usuário aceita que a
            contratação de um plano pago configura autorização de cobrança recorrente na forma de pagamento escolhida no
            checkout (PIX, boleto ou cartão de crédito).
          </p>
          <p>
            O Bite Menu não armazena dados de cartão de crédito. Essas informações são tratadas exclusivamente pela ValidaPay,
            em conformidade com o padrão PCI-DSS. Consulte a{" "}
            <a
              href="https://validapay.com.br"
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-brand-red hover:opacity-80"
            >
              Política de Privacidade da ValidaPay
            </a>{" "}
            para mais informações.
          </p>
          <p>
            <strong>Alteração de preços:</strong> O Bite Menu poderá ajustar os valores dos planos mediante aviso prévio de
            30 dias. O Usuário poderá cancelar sem ônus antes da entrada em vigor do novo valor.
          </p>
          <p>
            <strong>Taxa do Pix online:</strong> Nos pedidos pagos por Pix online, o Bite Menu cobra uma taxa de 5% (cinco
            por cento) sobre o valor total pago pelo consumidor final, incluindo a taxa de entrega. A taxa é retida
            automaticamente no momento do pagamento, por divisão (split) realizada pela ValidaPay, e não é cobrada à parte.
            As tarifas da própria ValidaPay sobre pagamentos e saques são independentes dessa taxa e descontadas na Conta
            de Recebimentos. A alteração do percentual seguirá o mesmo aviso prévio de 30 dias aplicável aos preços dos
            planos.
          </p>
          <p>
            <strong>Falha no pagamento:</strong> Em caso de falha na cobrança recorrente, novas tentativas podem ser feitas
            automaticamente. Esgotadas as tentativas sem pagamento, a assinatura é encerrada e a conta é rebaixada para o
            plano Free.
          </p>
        </section>

        {/* 6. Cancelamento e Reembolsos */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">6. Cancelamento e Reembolsos</h2>
          <p>
            O Usuário pode cancelar a assinatura paga a qualquer momento, diretamente pelo painel do Bite Menu ou pelo e-mail{" "}
            <strong>contato@bitemenu.com.br</strong>, sem necessidade de justificativa e sem multa por rescisão antecipada.
          </p>
          <p>
            Após o cancelamento, o Usuário mantém acesso aos recursos do plano pago até o fim do período já pago. Encerrado
            esse período, a conta é convertida para o plano Free, mantendo o acesso ao cardápio digital e aos dados do
            painel, podendo voltar a utilizar os planos pagos futuramente.
          </p>
          <p>
            <strong>Reembolsos:</strong> Salvo disposição legal em contrário ou em situações de erro de cobrança comprovado,
            o Bite Menu não realiza reembolsos de mensalidades já processadas, uma vez que o acesso à plataforma durante o
            período pago constitui a contraprestação devida. Solicitações de reembolso por erro de cobrança devem ser
            enviadas para <strong>contato@bitemenu.com.br</strong> em até 7 dias corridos após a data da cobrança.
          </p>
          <p>
            O encerramento voluntário da conta pelo Usuário implica a perda de acesso a todos os dados do cardápio, pedidos e
            vendas armazenados na plataforma.
          </p>
        </section>

        {/* 7. Uso Permitido e Obrigações do Usuário */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">7. Uso Permitido e Obrigações do Usuário</h2>
          <p>
            O Bite Menu é uma plataforma destinada a estabelecimentos do setor de alimentação (restaurantes, bares,
            lanchonetes, hamburguerias, pizzarias, açaiterias, food trucks, doceiras, marmitarias e similares) e outros
            comércios que desejam criar e gerenciar cardápios digitais para venda de produtos legalmente comercializáveis.
          </p>
          <p>Ao utilizar a plataforma, o Usuário se compromete a:</p>
          <ul className="list-disc ml-6">
            <li>Utilizar o Bite Menu exclusivamente para fins lícitos e em conformidade com a legislação vigente;</li>
            <li>
              Manter os dados cadastrais e do cardápio atualizados, precisos e condizentes com a realidade do
              estabelecimento;
            </li>
            <li>
              Responsabilizar-se pelo conteúdo publicado no cardápio digital, incluindo descrições, imagens, preços e
              disponibilidade dos produtos;
            </li>
            <li>
              Cumprir a legislação sanitária, tributária, trabalhista e demais normas aplicáveis à sua atividade comercial;
            </li>
            <li>Tratar os consumidores finais com respeito e conduzir as relações comerciais com transparência;</li>
            <li>
              Honrar os pedidos recebidos conforme as condições anunciadas no cardápio, salvo caso fortuito ou força maior.
            </li>
          </ul>
        </section>

        {/* 8. Uso Proibido */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">8. Uso Proibido</h2>
          <p>É expressamente vedado ao Usuário:</p>
          <ul className="list-disc ml-6">
            <li>
              Anunciar ou comercializar produtos ilegais, falsificados, adulterados, sem os devidos registros sanitários,
              substâncias proibidas ou qualquer item cuja comercialização seja vedada pela legislação do país do
              estabelecimento;
            </li>
            <li>
              Inserir informações falsas, enganosas ou fraudulentas no cardápio digital, incluindo preços incorretos,
              descrições imprecisas ou imagens de produtos diferentes dos ofertados;
            </li>
            <li>Utilizar a plataforma para lavagem de dinheiro, fraude, evasão fiscal ou qualquer atividade ilícita;</li>
            <li>Tentar acessar sistemas, áreas restritas ou contas de outros usuários sem autorização;</li>
            <li>
              Realizar engenharia reversa, descompilar, copiar, reproduzir ou criar obras derivadas do software do Bite Menu;
            </li>
            <li>
              Usar scripts automatizados, bots ou qualquer mecanismo para extrair dados da plataforma (scraping) sem
              autorização prévia e por escrito do Bite Menu;
            </li>
            <li>Criar múltiplas contas para um mesmo estabelecimento ou se fazer passar por outra pessoa ou empresa;</li>
            <li>Utilizar a plataforma para envio de comunicações não solicitadas (spam) aos consumidores finais;</li>
            <li>
              Publicar conteúdo que infrinja direitos de propriedade intelectual de terceiros, incluindo imagens, logotipos
              ou textos protegidos por direitos autorais utilizados sem autorização.
            </li>
          </ul>
          <p>
            A violação de qualquer das proibições acima pode resultar na suspensão ou encerramento imediato da conta, sem
            prejuízo das medidas legais cabíveis.
          </p>
        </section>

        {/* 9. Conteúdo do Usuário */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">9. Conteúdo do Usuário</h2>
          <p>
            O Usuário mantém a titularidade de todo o conteúdo que insere na plataforma, incluindo textos, imagens, logotipo,
            banner e dados do cardápio (<strong>"Conteúdo do Usuário"</strong>). Ao publicar esse conteúdo, o Usuário concede
            ao Bite Menu uma licença não exclusiva, gratuita, mundial e pelo prazo necessário para a prestação dos serviços,
            para hospedar, exibir, reproduzir e distribuir o Conteúdo do Usuário exclusivamente para fins de operação da
            plataforma.
          </p>
          <p>
            O Usuário declara e garante que possui todos os direitos necessários sobre o Conteúdo do Usuário publicado,
            incluindo os direitos de imagem de fotografias e o direito de uso de marcas ou logotipos exibidos, e que referido
            conteúdo não viola direitos de terceiros nem a legislação vigente.
          </p>
          <p>
            O Bite Menu não monitora o conteúdo publicado pelos usuários de forma ativa, mas se reserva o direito de remover,
            sem aviso prévio, qualquer conteúdo que, a seu critério, viole estes Termos, a legislação aplicável ou direitos
            de terceiros, sem que isso gere qualquer responsabilidade ao Bite Menu.
          </p>
          <p>
            O Bite Menu não se responsabiliza pela veracidade, qualidade, segurança ou legalidade dos produtos e serviços
            anunciados pelos estabelecimentos em seus cardápios digitais.
          </p>
        </section>

        {/* 10. Cardápio Digital e Recebimento de Pedidos */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">10. Cardápio Digital e Recebimento de Pedidos</h2>
          <p>
            O Bite Menu disponibiliza ao estabelecimento um cardápio digital acessível pelos consumidores finais via link ou
            QR Code, sem necessidade de instalação de aplicativo.
          </p>
          <p>
            <strong>Fluxo padrão de pedidos:</strong> Ao finalizar o pedido no cardápio, o consumidor final é redirecionado
            ao WhatsApp e envia uma mensagem formatada com os itens selecionados, forma de pagamento escolhida, serviço
            (entrega, retirada ou consumo no local), nome e endereço (quando aplicável) diretamente para o número de WhatsApp
            cadastrado pelo estabelecimento. O Bite Menu age apenas como facilitador da montagem e formatação do pedido, sem
            participar da comunicação entre o consumidor e o estabelecimento após o envio.
          </p>
          <p>
            O Usuário pode optar por também receber e gerenciar os pedidos diretamente no painel do Bite Menu, onde poderá
            atualizá-los e registrá-los como vendas.
          </p>
          <p>
            <strong>Limitações relacionadas ao WhatsApp:</strong> O Bite Menu não tem vínculo, parceria ou contrato com o
            WhatsApp (Meta Platforms, Inc.) e não se responsabiliza por indisponibilidades, mudanças de funcionalidades ou
            restrições impostas pelo WhatsApp que afetem o recebimento de pedidos. O Usuário é responsável por manter seu
            número de WhatsApp ativo e acessível.
          </p>
          <p>
            <strong>Relação com o consumidor final:</strong> A relação comercial relativa ao pedido — incluindo confirmação,
            prazo de entrega, qualidade dos produtos, atendimento e pagamento — é estabelecida exclusivamente entre o
            consumidor final e o estabelecimento. O Bite Menu não é parte dessa relação e não se responsabiliza por disputas,
            inadimplências, reclamações ou danos decorrentes das transações realizadas entre estabelecimento e consumidor.
          </p>

          <h3 className="mt-2 font-semibold">10.1. Pagamento online (Pix online)</h3>
          <p>
            <strong>Adesão:</strong> O Pix online é opcional e está disponível para estabelecimentos com CNPJ nos planos
            que o incluem, conforme a{" "}
            <a href="/docs/pix-online" className="underline text-brand-red hover:opacity-80">
              documentação do Pix online
            </a>
            . Para ativá-lo, o Usuário solicita a abertura da Conta de Recebimentos informando dados da empresa e do sócio
            responsável, que são enviados à ValidaPay. A abertura depende da análise cadastral da ValidaPay, inclusive
            envio de documentos, e pode ser recusada a critério dela. O Bite Menu não garante a aprovação nem o prazo da
            análise.
          </p>
          <p>
            <strong>Titularidade dos valores:</strong> A Conta de Recebimentos é aberta em nome do estabelecimento, e os
            valores pagos pelos consumidores finais pertencem ao estabelecimento, descontadas a taxa do Bite Menu (Seção 5)
            e as tarifas da ValidaPay. O Bite Menu não recebe, não guarda e não administra esses valores: o processamento e
            a guarda dos recursos são feitos pela ValidaPay. Os saques são feitos pelo painel do Bite Menu e só podem ser
            destinados a chaves Pix de mesma titularidade da Conta de Recebimentos, respeitados os limites definidos pela
            ValidaPay.
          </p>
          <p>
            <strong>Devoluções e contestações:</strong> Devoluções de pagamentos, contestações e pedidos de reembolso dos
            consumidores finais são de responsabilidade do estabelecimento, que deve atendê-los conforme o Código de Defesa
            do Consumidor. Valores devolvidos ou bloqueados por mecanismos do Pix (como o Mecanismo Especial de Devolução,
            MED) são debitados da Conta de Recebimentos. A taxa do Bite Menu sobre um pagamento devolvido não é restituída,
            salvo quando a devolução decorrer de falha da plataforma.
          </p>
          <p>
            <strong>Obrigações do estabelecimento:</strong> O estabelecimento é responsável pelos produtos vendidos, pela
            emissão de documentos fiscais aos consumidores finais e pelas obrigações tributárias sobre os valores
            recebidos. Também deve manter atualizados os dados da Conta de Recebimentos e cumprir os termos de uso da
            ValidaPay, que se aplicam à Conta de Recebimentos.
          </p>
          <p>
            <strong>Mudança de plano e encerramento:</strong> Se o estabelecimento mudar para um plano que não inclui o
            Pix online, o recurso deixa de ser oferecido no cardápio, mas o saldo da Conta de Recebimentos continua
            disponível para saque pelo painel. Antes de encerrar a conta no Bite Menu, o estabelecimento deve sacar todo o
            saldo disponível.
          </p>
          <p>
            <strong>Suspensão do recurso:</strong> O Bite Menu ou a ValidaPay podem suspender o Pix online de um
            estabelecimento em caso de suspeita de fraude, uso indevido, descumprimento destes Termos ou exigência legal ou
            regulatória.
          </p>
        </section>

        {/* 11. Propriedade Intelectual */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">11. Propriedade Intelectual</h2>
          <p>
            O Bite Menu e todos os seus componentes — incluindo código-fonte, design, interface, marca, logotipo, textos
            institucionais, estrutura da plataforma e demais elementos originais — são de titularidade exclusiva do Bite Menu
            e estão protegidos pela legislação brasileira de propriedade intelectual, incluindo a Lei nº 9.279/1996
            (Propriedade Industrial) e a Lei nº 9.610/1998 (Direitos Autorais).
          </p>
          <p>
            Estes Termos não transferem ao Usuário qualquer direito de propriedade intelectual sobre a plataforma. O Usuário
            recebe apenas uma licença limitada, não exclusiva, intransferível e revogável para acessar e utilizar o Bite Menu
            conforme estes Termos.
          </p>
          <p>
            É vedado ao Usuário reproduzir, copiar, distribuir, modificar, criar obras derivadas, sublicenciar, vender,
            alugar ou de qualquer forma explorar comercialmente o software ou qualquer componente da plataforma sem
            autorização prévia e por escrito do Bite Menu.
          </p>
          <p>O Conteúdo do Usuário permanece de titularidade do Usuário, conforme disposto na Seção 9.</p>
        </section>

        {/* 12. Disponibilidade da Plataforma */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">12. Disponibilidade da Plataforma</h2>
          <p>
            O Bite Menu emprega esforços razoáveis para manter a plataforma disponível de forma contínua. No entanto, não
            garante disponibilidade ininterrupta, uma vez que podem ocorrer interrupções por manutenção programada,
            atualizações de sistema, falhas de infraestrutura de terceiros ou eventos fora do controle do Bite Menu.
          </p>
          <p>
            O Bite Menu buscará comunicar com antecedência as manutenções programadas que possam afetar a disponibilidade do
            serviço, sempre que possível.
          </p>
          <p>
            O Bite Menu utiliza infraestrutura de terceiros (incluindo Supabase e Oracle Cloud) e não se responsabiliza por
            interrupções causadas por falhas nesses serviços. O funcionamento do envio de pedidos via WhatsApp também depende
            de serviços de terceiros (Meta Platforms, Inc.) sobre os quais o Bite Menu não tem controle.
          </p>
          <p>
            O Bite Menu se reserva o direito de modificar, suspender ou descontinuar, a qualquer momento, qualquer
            funcionalidade ou aspecto da plataforma, com comunicação prévia de pelo menos 30 dias quando se tratar de
            alterações relevantes que afetem o uso regular dos serviços.
          </p>
        </section>

        {/* 13. Limitação de Responsabilidade */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">13. Limitação de Responsabilidade</h2>
          <p>Na máxima extensão permitida pela legislação brasileira aplicável, o Bite Menu não se responsabiliza por:</p>
          <ul className="list-disc ml-6">
            <li>
              Perdas de vendas, lucros cessantes ou danos indiretos decorrentes de indisponibilidade da plataforma, do
              WhatsApp ou de outros serviços de terceiros;
            </li>
            <li>
              Disputas, inadimplências, reclamações ou danos decorrentes da relação comercial entre o estabelecimento e seus
              consumidores finais, incluindo problemas de entrega, qualidade dos produtos ou atendimento;
            </li>
            <li>
              Perda de dados decorrente de exclusão voluntária da conta, falhas de sincronização causadas pelo usuário ou
              eventos de força maior;
            </li>
            <li>
              Uso indevido da plataforma por terceiros que tenham obtido acesso às credenciais do Usuário por negligência
              deste.
            </li>
          </ul>
        </section>

        {/* 14. Suspensão e Encerramento de Conta */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">14. Suspensão e Encerramento de Conta</h2>
          <p>
            O Bite Menu poderá, a seu critério, suspender temporariamente ou encerrar definitivamente a conta do Usuário, com
            ou sem aviso prévio conforme a gravidade da situação, nos seguintes casos:
          </p>
          <ul className="list-disc ml-6">
            <li>Violação de qualquer disposição destes Termos de Uso;</li>
            <li>Uso da plataforma para fins ilegais ou fraudulentos;</li>
            <li>
              Publicação de conteúdo que viole direitos de terceiros, a legislação vigente ou as boas práticas comerciais;
            </li>
            <li>Inadimplência reiterada no pagamento da assinatura;</li>
            <li>
              Conduta que coloque em risco a segurança, a reputação ou o funcionamento da plataforma ou de outros usuários.
            </li>
          </ul>
          <p>
            Em casos menos graves, o Bite Menu buscará notificar o Usuário e conceder prazo para regularização antes de
            adotar medidas de suspensão ou encerramento.
          </p>
          <p>
            O Usuário pode encerrar sua conta a qualquer momento, diretamente no painel do Bite Menu ou pelo e-mail{" "}
            <strong>contato@bitemenu.com.br</strong>. O encerramento não desobriga o Usuário das obrigações assumidas durante
            o uso da plataforma, incluindo valores devidos referentes ao período de uso.
          </p>
        </section>

        {/* 15. Relação entre as Partes */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">15. Relação entre as Partes</h2>
          <p>
            Estes Termos estabelecem uma relação de prestação de serviços de tecnologia entre o Bite Menu e o Usuário. Nada
            nestes Termos cria ou deve ser interpretado como criação de vínculo empregatício, societário, de franquia, de
            mandato, de representação comercial ou qualquer outra modalidade associativa entre as partes.
          </p>
          <p>
            O Bite Menu não é agente do Usuário nem do consumidor final para nenhuma finalidade. O Usuário age em nome
            próprio e é o único responsável pelas obrigações comerciais, fiscais e legais decorrentes de sua atividade no
            cardápio digital.
          </p>
        </section>

        {/* 16. Decisões Automatizadas */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">16. Decisões Automatizadas</h2>
          <p>
            O Bite Menu não realiza decisões automatizadas que produzam efeitos jurídicos ou afetem de maneira significativa
            os titulares de dados, conforme previsto no art. 20 da LGPD.
          </p>
          <p>
            Alguns serviços de terceiros integrados à plataforma — em especial a ValidaPay, no processamento das assinaturas
            e do Pix online, inclusive na análise cadastral para abertura da Conta de Recebimentos — podem realizar análises
            automatizadas para fins de prevenção a fraudes e à lavagem de dinheiro, de acordo com suas próprias políticas.
            Essas análises são de responsabilidade exclusiva da ValidaPay e regidas por seus próprios termos.
          </p>
        </section>

        {/* 17. Privacidade e Proteção de Dados */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">17. Privacidade e Proteção de Dados</h2>
          <p>
            O tratamento de dados pessoais no âmbito do Bite Menu é regido pela{" "}
            <Link
              href="https://www.bitemenu.com.br/politica-de-privacidade"
              className="underline text-brand-red hover:opacity-80"
            >
              Política de Privacidade
            </Link>{" "}
            do Bite Menu, que complementa estes Termos de Uso e deve ser lida em conjunto com eles. O Bite Menu atua em
            conformidade com a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 – LGPD).
          </p>
          <p>
            O Usuário, ao utilizar o Bite Menu para coletar dados de seus consumidores finais, atua como controlador desses
            dados e é responsável pelo cumprimento da LGPD e demais normas de proteção de dados aplicáveis em sua relação com
            esses consumidores.
          </p>
        </section>

        {/* 18. Incidentes de Segurança */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">18. Incidentes de Segurança</h2>
          <p>
            O Bite Menu adota medidas técnicas e administrativas adequadas para proteger os dados e sistemas da plataforma.
            Caso ocorra incidente de segurança que possa acarretar risco ou dano relevante aos titulares de dados, o Bite
            Menu adotará as medidas cabíveis previstas na LGPD, incluindo comunicação à Autoridade Nacional de Proteção de
            Dados (ANPD) e aos titulares afetados quando exigido pela legislação, no menor prazo razoável.
          </p>
          <p>
            O Usuário que identificar ou suspeitar de qualquer incidente de segurança envolvendo sua conta ou dados da
            plataforma deve comunicar imediatamente o Bite Menu pelo e-mail <strong>contato@bitemenu.com.br</strong>.
          </p>
        </section>

        {/* 19. Alterações nestes Termos */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">19. Alterações nestes Termos</h2>
          <p>
            O Bite Menu pode atualizar estes Termos de Uso a qualquer momento. Em caso de alterações relevantes,
            notificaremos os Usuários cadastrados pelo dashboard do Bite Menu.
          </p>
          <p>
            O uso continuado da plataforma após a entrada em vigor da nova versão dos Termos implica aceitação das
            alterações. Caso o Usuário não concorde com as mudanças, poderá cancelar sua conta antes da data de vigência dos
            novos Termos, sem ônus adicional.
          </p>
          <p>
            A versão mais recente destes Termos estará sempre disponível em{" "}
            <Link href="https://www.bitemenu.com.br/termos-de-uso" className="underline text-brand-red hover:opacity-80">
              https://bitemenu.com.br/termos-de-uso
            </Link>
            .
          </p>
        </section>

        {/* 20. Contato */}
        <section className="flex flex-col gap-2 mb-4">
          <h2 className="default-h2">20. Contato</h2>
          <p>
            Em caso de dúvidas, solicitações ou reclamações relacionadas a estes Termos de Uso ou ao funcionamento da
            plataforma, entre em contato pelo e-mail <strong>contato@bitemenu.com.br</strong>.
          </p>
          <p className="text-sm color-gray mt-4">
            O Bite Menu é uma plataforma de tecnologia desenvolvida para estabelecimentos do setor de alimentação. Não somos
            uma instituição financeira, operadora de pagamentos ou adquirente. Os serviços de processamento de pagamentos, as
            Contas de Recebimentos do Pix online e a guarda dos valores recebidos são prestados pela ValidaPay, empresa
            independente e devidamente regulamentada.
          </p>
        </section>
      </div>
    </div>
  );
};

export default page;
