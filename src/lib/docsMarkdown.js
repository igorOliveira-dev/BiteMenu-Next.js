// Markdown da documentação (/docs): um subconjunto pequeno, lido igual no site, no editor do /admin/docs e na busca.
//
//   ## Seção            vira item do sumário e âncora (#secao)
//   ### Subtítulo
//   - item              lista
//   1. passo            passo numerado (continua a contagem pelo número escrito: "4." começa no 4)
//   ![Legenda](/docs-img/x.png)            imagem com legenda; "|celular" no fim da legenda = print de celular
//   > [!dica] texto     destaque: dica, atencao, plano ou info (linhas seguintes com ">" continuam o bloco)
//   **negrito**, [link](/docs/criar-item) e [[Botão]] (nome de botão ou campo da tela, em destaque)

export const slugify = (s) =>
  String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const CALLOUT_RE = /^\[!(dica|atencao|plano|info)\]\s*/i;

export function parseBlocks(md = "") {
  const lines = String(md).replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let para = [];
  let list = null;
  let quote = null;

  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    if (list) blocks.push(list);
    if (quote) blocks.push(quote);
    para = [];
    list = null;
    quote = null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }

    let m;
    if (line.startsWith(">")) {
      const text = line.replace(/^>\s?/, "");
      if (!quote) {
        flush();
        const kind = text.match(CALLOUT_RE);
        quote = { type: "callout", kind: kind ? kind[1].toLowerCase() : "info", lines: [text.replace(CALLOUT_RE, "")] };
      } else quote.lines.push(text);
      continue;
    }
    if (quote) flush();

    if ((m = line.match(/^(#{2,3})\s+(.+)$/))) {
      flush();
      blocks.push({ type: m[1].length === 2 ? "h2" : "h3", text: m[2], id: slugify(m[2]) });
    } else if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) {
      flush();
      const [alt, flag] = m[1].split("|");
      blocks.push({ type: "img", alt: alt.trim(), src: m[2], mobile: flag?.trim() === "celular" });
    } else if ((m = line.match(/^(\d+)\.\s+(.+)$/))) {
      if (para.length || (list && list.type !== "ol")) flush();
      if (!list) list = { type: "ol", start: Number(m[1]), items: [] };
      list.items.push(m[2]);
    } else if ((m = line.match(/^[-*]\s+(.+)$/))) {
      if (para.length || (list && list.type !== "ul")) flush();
      if (!list) list = { type: "ul", items: [] };
      list.items.push(m[1]);
    } else if (list && /^\s{2,}/.test(raw)) {
      list.items[list.items.length - 1] += " " + line; // continuação do item da lista
    } else {
      if (list) flush();
      para.push(line);
    }
  }
  flush();
  return blocks;
}

// Texto sem marcação (busca e resumo)
export const inlinePlain = (s) =>
  String(s)
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

export const headingsOf = (md) => parseBlocks(md).filter((b) => b.type === "h2").map((b) => ({ id: b.id, text: inlinePlain(b.text) }));

// Seções para a busca: o texto antes do primeiro "##" fica com a seção de abertura (anchor vazio).
export function sectionsOf(md) {
  const sections = [{ id: "", heading: "", text: [] }];
  for (const b of parseBlocks(md)) {
    if (b.type === "h2") sections.push({ id: b.id, heading: inlinePlain(b.text), text: [] });
    else {
      const cur = sections[sections.length - 1];
      if (b.type === "p" || b.type === "h3") cur.text.push(inlinePlain(b.text));
      else if (b.type === "ul" || b.type === "ol") cur.text.push(...b.items.map(inlinePlain));
      else if (b.type === "callout") cur.text.push(...b.lines.map(inlinePlain));
      else if (b.type === "img" && b.alt) cur.text.push(b.alt);
    }
  }
  return sections.map((s) => ({ ...s, text: s.text.join(" ") })).filter((s) => s.heading || s.text);
}

// Imagens usadas no texto (o painel avisa as que não existem)
export const imagesOf = (md) => parseBlocks(md).filter((b) => b.type === "img").map((b) => b.src);

// Revisão (/admin/docs e scripts/docs-check.mjs): Arquivos de "sources" que mudaram (ou sumiram) em relação aos hashes de referência
export function changedSources(sources = [], reference = {}, current = {}) {
  const changed = [];
  const missing = [];
  for (const f of sources) {
    if (!current[f]) missing.push(f);
    else if (current[f] !== reference?.[f]) changed.push(f);
  }
  return { changed, missing };
}
