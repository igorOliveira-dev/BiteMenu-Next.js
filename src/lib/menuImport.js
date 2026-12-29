// Cardápio gerado pela IA a partir de foto/PDF (tasks/cardapio-ia/): limites e regras puras, usadas no servidor e na tela.
import { CATEGORY_LIMITS, ITEM_LIMITS } from "./assistant.js";

export const IMPORT_MAX_FILES = 5;
// o proxy do Next corta corpos acima de 10MB: a soma dos arquivos precisa ficar abaixo disso
export const IMPORT_MAX_BYTES = 9 * 1024 * 1024;
export const IMPORT_DESCRIPTION_MAX = 1500;
// maior plano (500) menos o item que o dono já pode ter
const IMPORT_MAX_ITEMS = 499;

const text = (s, max) => (typeof s === "string" ? s.trim().slice(0, max) : "");
const norm = (s) => String(s ?? "").trim().toLowerCase();
const isPrice = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
const money = (v) => Math.round(v * 100) / 100;

export const countItems = (categories) => categories.reduce((sum, c) => sum + c.items.length, 0);

// Menor plano em que `total` itens cabem; o atual, se já couber. null = não cabe em nenhum.
export function planForItems(total, role) {
  if (total <= (ITEM_LIMITS[role] ?? ITEM_LIMITS.free)) return role;
  return ["plus", "pro", "business"].find((p) => total <= ITEM_LIMITS[p]) ?? null;
}

// Resposta da IA -> [{ name, items: [{ name, description, price, variations, visible }] }]
// Mesmo formato que o painel grava: variations = { name, options: [{ name, price }] } e price = menor opção.
// Item sem preço legível entra oculto (visible: false), para ninguém pedir de graça.
export function normalizeDraft(raw) {
  const categories = [];
  let total = 0;
  for (const c of Array.isArray(raw?.categories) ? raw.categories : []) {
    const name = text(c?.name, 60) || "Outros";
    let group = categories.find((g) => norm(g.name) === norm(name));
    if (!group) categories.push((group = { name, items: [] }));

    for (const it of Array.isArray(c?.items) ? c.items : []) {
      const itemName = text(it?.name, 80);
      if (!itemName || total >= IMPORT_MAX_ITEMS || group.items.some((x) => norm(x.name) === norm(itemName))) continue;
      const options = (Array.isArray(it.variations?.options) ? it.variations.options : [])
        .map((o) => ({ name: text(o?.name, 40), price: isPrice(o?.price) ? money(o.price) : null }))
        .filter((o) => o.name && o.price)
        .slice(0, 20);
      const variations = options.length > 1 ? { name: text(it.variations.name, 40) || "Tamanho", options } : null;
      const price = variations
        ? Math.min(...options.map((o) => o.price))
        : isPrice(it.price)
          ? money(it.price)
          : (options[0]?.price ?? 0);
      group.items.push({ name: itemName, description: text(it.description, 500), price, variations, visible: price > 0 });
      total++;
    }
  }
  return categories.filter((c) => c.items.length);
}

// Encaixa as categorias geradas no limite do plano: reaproveita as que já existem (id) e junta o excesso em "Outros".
// Nunca descarta item.
export function fitCategories(draft, existing, role) {
  const matched = [];
  const fresh = [];
  for (const c of draft) {
    const found = existing.find((e) => norm(e.name) === norm(c.name));
    if (found) matched.push({ id: found.id, name: found.name, items: c.items });
    else fresh.push({ id: null, name: c.name, items: c.items });
  }
  const slots = Math.max(0, (CATEGORY_LIMITS[role] ?? CATEGORY_LIMITS.free) - existing.length);
  if (fresh.length <= slots) return [...matched, ...fresh];

  const kept = slots ? fresh.slice(0, slots - 1) : [];
  const items = fresh.slice(kept.length).flatMap((c) => c.items);
  // sem vaga nenhuma: o excesso vai para a última categoria que já existe
  const others = existing.find((e) => norm(e.name) === "outros") ?? (slots ? null : existing.at(-1));
  if (!others) return [...matched, ...kept, { id: null, name: "Outros", items }];
  const same = matched.find((c) => c.id === others.id);
  if (same) same.items = [...same.items, ...items];
  else matched.push({ id: others.id, name: others.name, items });
  return [...matched, ...kept];
}
