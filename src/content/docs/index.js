// Texto padrão dos guias do /docs. O admin pode sobrescrever qualquer guia em /admin/docs (tabela "docs").
// Guia novo: adicione no arquivo da categoria, com "sources" apontando os arquivos da tela que ele descreve,
// e rode "npm run docs:baseline" para registrar a versão do código que o guia descreve.
import primeirosPassos from "./primeiros-passos.js";
import cardapio from "./cardapio.js";
import configuracoes from "./configuracoes.js";
import pedidos from "./pedidos.js";
import vendasMarketing from "./vendas-marketing.js";
import gestaoConta from "./gestao-conta.js";
import cliente from "./cliente.js";

export const DEFAULT_DOCS = [...primeirosPassos, ...cardapio, ...configuracoes, ...pedidos, ...vendasMarketing, ...gestaoConta, ...cliente].map(
  (d) => ({ ...d, body: d.body.trim() }),
);
