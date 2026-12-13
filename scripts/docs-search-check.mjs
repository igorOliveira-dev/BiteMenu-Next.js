// node scripts/docs-search-check.mjs — a busca do /docs acha o guia certo para perguntas reais (src/lib/docsSearch.js)
import assert from "node:assert/strict";
import { DEFAULT_DOCS } from "../src/content/docs/index.js";
import { prepareIndex, searchDocs, stem } from "../src/lib/docsSearch.js";

const index = prepareIndex(
  (await import("../src/lib/docsSearch.js")).searchEntries(DEFAULT_DOCS),
);

// slugs únicos e todo guia com categoria, público e texto
const slugs = DEFAULT_DOCS.map((d) => d.slug);
assert.equal(new Set(slugs).size, slugs.length, "slug repetido");
for (const d of DEFAULT_DOCS) assert.ok(d.title && d.category && d.audience && d.body.length > 200, `guia incompleto: ${d.slug}`);

assert.equal(stem("itens"), "item");
assert.equal(stem("opcoes"), "opcao");
assert.equal(stem("adicionais"), "adicional");

const top = (q, n = 3, opts) => searchDocs(index, q, opts).results.slice(0, n).map((r) => r.slug);
const expectTop = (q, slug, n = 3, opts) => assert.ok(top(q, n, opts).includes(slug), `"${q}" deveria achar ${slug} no top ${n}: ${top(q, 5, opts)}`);

expectTop("como cadastrar um produto", "criar-item", 1);
expectTop("criar item", "criar-item", 1);
expectTop("apagar lanche", "gerenciar-itens");
expectTop("mudar o preço", "gerenciar-itens");
expectTop("taxa de entrega por bairro", "entrega-e-taxas", 1);
expectTop("frete por km", "entrega-e-taxas");
expectTop("horario de funcionamento", "horarios", 1);
expectTop("fechar a loja agora", "horarios");
expectTop("feriado natal", "horarios");
expectTop("imprimir pedido", "imprimir-pedidos", 1);
expectTop("impressora bluetooth", "imprimir-pedidos", 1);
expectTop("cupom de desconto", "cupons", 1);
expectTop("cancelar assinatura", "assinatura", 1);
expectTop("esqueci a senha", "minha-conta", 1);
expectTop("qr code da mesa", "mesas");
expectTop("adicionais", "variacoes-e-adicionais", 1);
expectTop("borda da pizza", "variacoes-e-adicionais", 1);
expectTop("garçom login", "equipe");
expectTop("chave pix", "formas-de-pagamento");
expectTop("onde está meu pedido", "conta-de-cliente", 3, { audience: "cliente" });
expectTop("acompanhar pedido", "conta-de-cliente");
expectTop("não estou recebendo pedidos", "pedidos");

// erro de digitação e sem acento
expectTop("cardapo digital", "cardapio-digital");
expectTop("configuracoes basicas", "configuracoes-basicas", 1);
expectTop("fidelidad", "fidelidade");

// sem nada parecido: nenhum resultado (não inventa)
assert.equal(searchDocs(index, "xyzwq").results.length, 0);
assert.equal(searchDocs(index, "   ").results.length, 0);

console.log(`docs-search-check ok (${DEFAULT_DOCS.length} guias, ${index.length} seções)`);
