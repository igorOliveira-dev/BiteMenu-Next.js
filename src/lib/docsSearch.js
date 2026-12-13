// Busca da documentação (/docs). Roda no navegador, sobre o índice de /docs/indice.json.
// Sem acento, sem diferença de maiúscula, plural ≈ singular, sinônimos do dia a dia ("produto" acha "item")
// e tolerância a erro de digitação. Teste: node scripts/docs-search-check.mjs
import { sectionsOf } from "./docsMarkdown.js";

// Entradas do índice: uma por seção de cada guia
export const searchEntries = (docs) =>
  docs.flatMap((d) =>
    sectionsOf(d.body).map((s) => ({
      slug: d.slug,
      title: d.title,
      summary: d.summary || "",
      keywords: d.keywords || "",
      category: d.category,
      audience: d.audience,
      plan: d.plan || null,
      heading: s.heading,
      anchor: s.id,
      text: s.text,
    })),
  );

export const normalize = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const STOP = new Set(
  (
    "a o as os um uma uns umas de da do das dos e em no na nos nas num numa para pra pro por pelo pela pelos pelas " +
    "com sem como que se eu meu minha meus minhas voce seu sua seus suas ao aos ser ter tem tenho esta estao esse essa " +
    "isso este isto qual quais onde quando porque porq ja mais muito muita quero queria preciso consigo posso fazer faco " +
    "la lo me te nao sim ou entao tambem so ate apos sobre aqui ai"
  ).split(" "),
);

// plural e variações simples do português ("itens" → "item", "opções" → "opcao", "cores" → "cor")
export function stem(t) {
  if (t.length <= 3) return t;
  if (t.endsWith("oes") || t.endsWith("aes")) return t.slice(0, -3) + "ao";
  if (t.endsWith("ns")) return t.slice(0, -2) + "m";
  if (t.endsWith("ais") || t.endsWith("eis")) return t.slice(0, -2) + "l";
  if (/[rz]es$/.test(t)) return t.slice(0, -2);
  if (t.endsWith("s") && !t.endsWith("ss")) return t.slice(0, -1);
  return t;
}

export const tokenize = (s) =>
  normalize(s)
    .split(/[^a-z0-9]+/)
    .filter((t) => t && !STOP.has(t))
    .map(stem);

// Palavras que o usuário usa para a mesma coisa. Cada grupo é escrito como a pessoa digita; a busca normaliza.
const SYNONYMS = [
  ["item", "produto", "prato", "lanche", "comida", "mercadoria"],
  ["criar", "adicionar", "cadastrar", "incluir", "novo", "colocar", "inserir", "cadastro"],
  ["excluir", "apagar", "remover", "deletar", "tirar"],
  ["editar", "alterar", "mudar", "trocar", "modificar", "atualizar"],
  ["ocultar", "esconder", "desativar", "pausar", "sumir"],
  ["esgotado", "acabou", "estoque", "indisponivel", "falta"],
  ["foto", "imagem", "figura"],
  ["preco", "valor", "custo"],
  ["promocao", "promocional", "oferta", "desconto"],
  ["cupom", "codigo"],
  ["cardapio", "menu", "catalogo"],
  ["categoria", "secao", "grupo"],
  ["adicional", "opcao", "complemento", "extra", "acrescimo"],
  ["variacao", "tamanho", "sabor"],
  ["pedido", "encomenda", "compra"],
  ["pagamento", "pagar", "cobranca", "forma"],
  ["pix", "qrcode"],
  ["entrega", "delivery", "frete", "motoboy", "entregador"],
  ["taxa", "frete", "tarifa"],
  ["bairro", "regiao", "raio", "distancia"],
  ["horario", "funcionamento", "expediente", "hora"],
  ["abrir", "aberto", "abertura"],
  ["fechar", "fechado", "fechamento"],
  ["whatsapp", "zap", "wpp", "whats", "mensagem"],
  ["link", "url", "endereco", "compartilhar", "divulgar"],
  ["qr", "qrcode", "codigo"],
  ["mesa", "comanda", "salao"],
  ["equipe", "funcionario", "garcom", "colaborador", "caixa", "cozinha", "login"],
  ["imprimir", "impressora", "impressao", "cupom", "bobina"],
  ["venda", "faturamento", "relatorio", "vendido"],
  ["dashboard", "grafico", "metrica", "painel"],
  ["plano", "assinatura", "assinar", "mensalidade", "upgrade"],
  ["cancelar", "desistir", "cancelamento"],
  ["senha", "acesso", "entrar", "login", "logar"],
  ["conta", "perfil", "cadastro"],
  ["cor", "visual", "aparencia", "tema", "layout", "estilo"],
  ["logo", "logotipo", "marca"],
  ["banner", "capa"],
  ["cliente", "consumidor", "comprador"],
  ["fidelidade", "pontos", "recompensa", "premio"],
  ["agendar", "agendamento", "agenda", "programar", "encomenda"],
  ["ia", "inteligencia", "artificial", "assistente", "robo", "chatgpt"],
  ["descobrir", "vitrine", "encontrar", "aparecer", "buscar"],
  ["destaque", "destacar", "estrela"],
  ["combo", "kit", "leve"],
  ["acompanhar", "status", "andamento", "rastrear"],
  ["troco", "dinheiro"],
  ["cartao", "credito", "debito", "maquininha"],
];

let synIndex = null;
function synonymsOf(t) {
  if (!synIndex) {
    synIndex = new Map();
    for (const group of SYNONYMS) {
      const g = [...new Set(group.flatMap(tokenize))];
      for (const w of g) synIndex.set(w, [...new Set([...(synIndex.get(w) || []), ...g])]);
    }
  }
  return (synIndex.get(t) || []).filter((w) => w !== t);
}

function editDistance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

const FIELDS = [
  ["title", 8],
  ["keywords", 6],
  ["heading", 5],
  ["summary", 3],
  ["text", 1],
];

// Índice: uma entrada por seção de cada guia. entries: [{ slug, title, summary, keywords, heading, anchor, text, category, audience, plan }]
export function prepareIndex(entries) {
  return entries.map((e) => {
    const tokens = {};
    for (const [f] of FIELDS) tokens[f] = new Set(tokenize(e[f]));
    return { ...e, tokens, norm: normalize(`${e.title} ${e.heading} ${e.text}`) };
  });
}

// quão bem o termo casa com um conjunto de palavras: exata 1, começo de palavra 0,75, sinônimo 0,7, erro de digitação 0,55
function termMatch(term, set) {
  if (set.has(term)) return 1;
  let best = 0;
  const syns = synonymsOf(term);
  for (const s of syns) if (set.has(s)) best = 0.7;
  const maxTypo = term.length >= 7 ? 2 : term.length >= 4 ? 1 : 0;
  for (const w of set) {
    if (best < 0.75 && term.length >= 2 && w.startsWith(term)) best = 0.75;
    else if (best < 0.55 && maxTypo && editDistance(term, w, maxTypo) <= maxTypo) best = 0.55;
  }
  return best;
}

function snippet(text, terms) {
  const norm = normalize(text);
  let at = -1;
  for (const t of terms) {
    const i = norm.search(new RegExp(`\\b${t.slice(0, Math.max(3, t.length - 1))}`));
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  if (at < 0) return text.slice(0, 160) + (text.length > 160 ? "…" : "");
  const start = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 60)));
  const end = Math.min(text.length, at + 120);
  return (start > 0 ? "…" : "") + text.slice(start, end).trim() + (end < text.length ? "…" : "");
}

// Resultado: um por guia, com a melhor seção (âncora e trecho). approximate = nenhum guia tinha todas as palavras.
export function searchDocs(index, query, { limit = 8, audience } = {}) {
  const terms = [...new Set(tokenize(query))];
  if (!terms.length) return { results: [], approximate: false, terms };
  const phrase = normalize(query).trim();

  const byDoc = new Map();
  for (const e of index) {
    if (audience && e.audience !== audience) continue;
    const perTerm = terms.map((t) => {
      let s = 0;
      for (const [f, w] of FIELDS) s += w * termMatch(t, e.tokens[f]);
      return s;
    });
    let score = perTerm.reduce((a, b) => a + b, 0);
    if (!score) continue;
    if (phrase.length > 3 && normalize(e.title).includes(phrase)) score += 12;
    else if (phrase.length > 3 && e.norm.includes(phrase)) score += 4;

    const doc = byDoc.get(e.slug) || { slug: e.slug, best: null, bestScore: 0, total: 0, matched: new Array(terms.length).fill(false) };
    perTerm.forEach((s, i) => s > 0 && (doc.matched[i] = true));
    doc.total += score;
    if (score > doc.bestScore) {
      doc.bestScore = score;
      doc.best = e;
    }
    byDoc.set(e.slug, doc);
  }

  // palavra da busca que o guia não tem pesa contra ele, sem eliminar ("fechar a loja agora" acha Horários)
  const pool = [...byDoc.values()]
    .map((d) => {
      const frac = d.matched.filter(Boolean).length / terms.length;
      return { ...d, frac, score: (d.bestScore + d.total * 0.15) * frac * frac };
    })
    .filter((d) => d.frac >= 0.5);
  const strict = pool.some((d) => d.frac === 1);

  const results = pool
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ best, score }) => ({
      slug: best.slug,
      title: best.title,
      category: best.category,
      audience: best.audience,
      plan: best.plan,
      heading: best.heading,
      anchor: best.anchor,
      snippet: snippet(best.text || best.summary, terms),
      score,
    }));
  return { results, approximate: !strict && results.length > 0, terms };
}

// Partes do texto que casam com a busca, para destacar no resultado: [{ text, hit }]
export function highlight(text, terms) {
  if (!terms?.length) return [{ text, hit: false }];
  const norm = normalize(text);
  const marks = new Array(text.length).fill(false);
  for (const t of terms) {
    const root = t.slice(0, Math.max(3, t.length - 1));
    const re = new RegExp(`\\b${root}[a-z0-9]*`, "g");
    let m;
    while ((m = re.exec(norm))) for (let i = m.index; i < m.index + m[0].length; i++) marks[i] = true;
  }
  const out = [];
  for (let i = 0; i < text.length; i++) {
    const last = out[out.length - 1];
    if (last && last.hit === marks[i]) last.text += text[i];
    else out.push({ text: text[i], hit: marks[i] });
  }
  return out;
}
