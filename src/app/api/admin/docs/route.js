import { revalidatePath } from "next/cache";
import { getUserFromRequest } from "@/lib/validapay";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { DEFAULT_DOCS } from "@/content/docs";
import { hashText } from "@/lib/docsSources";

// /admin/docs (só role admin): lê e grava a tabela "docs" (tasks/docs/docs.sql) e envia imagens para o bucket "docs".
const CONTENT = ["title", "summary", "category", "audience", "plan", "keywords", "sources", "position", "body"];
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_IMAGE = 5 * 1024 * 1024;

async function requireAdmin(req) {
  const user = await getUserFromRequest(req);
  if (!user) return { error: Response.json({ error: "Não autenticado" }, { status: 401 }) };
  const { data: me } = await supabaseAdmin.from("profiles").select("role").eq("id", user.id).single();
  if (me?.role !== "admin") return { error: Response.json({ error: "Sem permissão" }, { status: 403 }) };
  return { user };
}

const refresh = () => {
  revalidatePath("/docs", "layout");
  revalidatePath("/docs/indice.json");
};

const tableMissing = (error) =>
  Response.json(
    { error: error?.code === "42P01" ? "Tabela docs não existe: rode tasks/docs/docs.sql no Supabase." : error?.message || "Erro" },
    { status: 500 },
  );

export async function GET(req) {
  const { error } = await requireAdmin(req);
  if (error) return error;
  const { data, error: dbError } = await supabaseAdmin.from("docs").select("*");
  if (dbError) return Response.json({ rows: [], warning: dbError.code === "42P01" ? "missing-table" : dbError.message });
  return Response.json({ rows: data });
}

// body: { slug, action: "save" | "review" | "note" | "publish", fields?, hashes?, note?, published? }
export async function PUT(req) {
  const { user, error } = await requireAdmin(req);
  if (error) return error;
  const { slug, action, fields = {}, hashes, note, published } = await req.json();
  if (!SLUG_RE.test(slug || "")) return Response.json({ error: "Endereço (slug) inválido: use letras minúsculas, números e hífen." }, { status: 400 });

  const base = DEFAULT_DOCS.find((d) => d.slug === slug);
  const row = { slug, updated_at: new Date().toISOString(), updated_by: user.id };

  if (action === "save") {
    // só grava o que difere do padrão do código; igual ao padrão fica null (segue o código se ele mudar)
    for (const f of CONTENT) {
      if (!(f in fields)) continue;
      const v = fields[f];
      row[f] = base && JSON.stringify(base[f] ?? null) === JSON.stringify(v ?? null) ? null : v;
    }
    if (!base && (!fields.title?.trim() || !fields.body?.trim() || !fields.category)) {
      return Response.json({ error: "Guia novo precisa de título, categoria e texto." }, { status: 400 });
    }
    row.base_hash = base ? hashText(base.body) : null;
    if (typeof published === "boolean") row.published = published;
  } else if (action === "review") {
    row.reviewed_hashes = hashes || {};
    row.reviewed_at = new Date().toISOString();
    row.review_note = null;
  } else if (action === "note") {
    row.review_note = note?.trim() || null;
  } else if (action === "publish") {
    row.published = !!published;
  } else return Response.json({ error: "Ação inválida" }, { status: 400 });

  const { data, error: dbError } = await supabaseAdmin.from("docs").upsert(row, { onConflict: "slug" }).select().single();
  if (dbError) return tableMissing(dbError);
  refresh();
  return Response.json({ row: data });
}

// Restaurar o padrão: apaga só o conteúdo editado (mantém revisão e anotação). Guia criado no painel é apagado de vez.
export async function DELETE(req) {
  const { error } = await requireAdmin(req);
  if (error) return error;
  const slug = new URL(req.url).searchParams.get("slug") || "";
  const isDefault = DEFAULT_DOCS.some((d) => d.slug === slug);
  const { error: dbError } = isDefault
    ? await supabaseAdmin
        .from("docs")
        .update({ ...Object.fromEntries(CONTENT.map((f) => [f, null])), base_hash: null, published: true, updated_at: new Date().toISOString() })
        .eq("slug", slug)
    : await supabaseAdmin.from("docs").delete().eq("slug", slug);
  if (dbError) return tableMissing(dbError);
  refresh();
  return Response.json({ ok: true });
}

// Upload de imagem do editor (FormData "file"): devolve a URL pública
export async function POST(req) {
  const { error } = await requireAdmin(req);
  if (error) return error;
  const file = (await req.formData()).get("file");
  if (!file || typeof file === "string") return Response.json({ error: "Envie um arquivo." }, { status: 400 });
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) return Response.json({ error: "Use PNG, JPG, WEBP ou GIF." }, { status: 400 });
  if (file.size > MAX_IMAGE) return Response.json({ error: "Imagem maior que 5 MB." }, { status: 400 });

  const ext = file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const { error: upError } = await supabaseAdmin.storage.from("docs").upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
  if (upError) return Response.json({ error: `Falha no envio: ${upError.message}. O bucket "docs" existe? (tasks/docs/docs.sql)` }, { status: 500 });
  return Response.json({ url: supabaseAdmin.storage.from("docs").getPublicUrl(path).data.publicUrl });
}
