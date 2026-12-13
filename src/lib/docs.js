// Guias da documentação: o texto padrão fica no código (src/content/docs) e o que o admin edita em /admin/docs
// fica na tabela "docs" (tasks/docs/docs.sql), por cima do padrão. Sem a tabela, vale só o padrão.
import { supabase } from "@/lib/supabaseClient";
import { DEFAULT_DOCS } from "@/content/docs";
import { DOC_CATEGORIES } from "@/content/docs/categories";

const CONTENT_FIELDS = ["title", "summary", "category", "audience", "plan", "keywords", "sources", "position", "body"];

// Junta o padrão com a linha do banco: campo nulo na linha = mantém o padrão
export function mergeDoc(base, row) {
  if (!row) return base ? { ...base, edited: false } : null;
  const doc = { ...(base || { sources: [], position: 0, plan: null }) };
  for (const f of CONTENT_FIELDS) if (row[f] !== null && row[f] !== undefined) doc[f] = row[f];
  doc.slug = row.slug;
  doc.published = row.published !== false;
  doc.edited = CONTENT_FIELDS.some((f) => row[f] !== null && row[f] !== undefined);
  doc.updatedAt = row.updated_at || null;
  return doc.title && doc.body ? doc : null;
}

export async function fetchDocRows() {
  try {
    const { data, error } = await supabase.from("docs").select("*");
    if (error) return []; // tabela ainda não criada: segue com o padrão
    return data || [];
  } catch {
    return [];
  }
}

const categoryOrder = (key) => {
  const i = DOC_CATEGORIES.findIndex((c) => c.key === key);
  return i < 0 ? 99 : i;
};

export const sortDocs = (docs) =>
  docs.sort((a, b) => categoryOrder(a.category) - categoryOrder(b.category) || (a.position ?? 0) - (b.position ?? 0) || a.title.localeCompare(b.title));

// Guias publicados, padrão + banco, na ordem das categorias
export async function getDocs() {
  const rows = await fetchDocRows();
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const docs = DEFAULT_DOCS.map((d) => mergeDoc(d, bySlug.get(d.slug)));
  for (const r of rows) if (!DEFAULT_DOCS.some((d) => d.slug === r.slug)) docs.push(mergeDoc(null, r));
  return sortDocs(docs.filter((d) => d && d.published !== false));
}

// Lista leve para o menu lateral (sem o texto)
export const navOf = (docs) => docs.map(({ slug, title, category, audience, plan }) => ({ slug, title, category, audience, plan }));
