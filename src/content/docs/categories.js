// Categorias da documentação (/docs). Só dados: o ícone é um nome mapeado em src/app/docs/icons.jsx.
// audience: "estabelecimento" (dono do cardápio) ou "cliente" (quem pede pelo cardápio).
export const DOC_CATEGORIES = [
  {
    key: "primeiros-passos",
    label: "Primeiros passos",
    description: "Crie a conta, monte o cardápio e conheça o painel.",
    icon: "rocket",
    audience: "estabelecimento",
  },
  {
    key: "cardapio",
    label: "Montando o cardápio",
    description: "Categorias, itens, fotos, variações e adicionais.",
    icon: "utensils",
    audience: "estabelecimento",
  },
  {
    key: "configuracoes",
    label: "Configurações da loja",
    description: "Dados da loja, aparência, horários, entrega e pagamentos.",
    icon: "gear",
    audience: "estabelecimento",
  },
  {
    key: "pedidos",
    label: "Pedidos e atendimento",
    description: "Receba, acompanhe, imprima e finalize pedidos.",
    icon: "bell",
    audience: "estabelecimento",
  },
  {
    key: "vendas",
    label: "Vendas e relatórios",
    description: "Histórico de vendas, dashboard e exportação.",
    icon: "chart",
    audience: "estabelecimento",
  },
  {
    key: "marketing",
    label: "Vender mais",
    description: "Destaques, promoções, combos, cupons e fidelidade.",
    icon: "tag",
    audience: "estabelecimento",
  },
  {
    key: "gestao",
    label: "Equipe e gestão",
    description: "Equipe, estoque, Pix online e Bite Menu IA.",
    icon: "users",
    audience: "estabelecimento",
  },
  {
    key: "conta",
    label: "Conta e planos",
    description: "Planos, assinatura, dados da conta e exclusão.",
    icon: "card",
    audience: "estabelecimento",
  },
  {
    key: "cliente-pedidos",
    label: "Fazer pedidos",
    description: "Como pedir, pagar e pedir na mesa.",
    icon: "bag",
    audience: "cliente",
  },
  {
    key: "cliente-conta",
    label: "Conta de cliente",
    description: "Cadastro, acompanhamento de pedidos e fidelidade.",
    icon: "user",
    audience: "cliente",
  },
];

export const DOC_AUDIENCES = {
  estabelecimento: "Estabelecimentos",
  cliente: "Clientes",
};

export const DOC_PLANS = {
  free: "Free",
  plus: "Plus",
  pro: "Pro",
  business: "Business",
  enterprise: "Enterprise",
};

export const categoryOf = (key) => DOC_CATEGORIES.find((c) => c.key === key);
