import Anthropic from "@anthropic-ai/sdk";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { getUserFromRequest } from "@/lib/validapay";
import {
  IMPORT_DESCRIPTION_MAX,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_FILES,
  countItems,
  fitCategories,
  planForItems,
} from "@/lib/menuImport";
import { readMenuFiles, sniffType } from "@/lib/menuImportAi";

// Cardápio gerado a partir de foto/PDF, uma vez por usuário (tasks/cardapio-ia/).
// GET: situação | POST: gera (e cria, se couber no plano) | PATCH: cria o que ficou esperando a assinatura.
export const maxDuration = 300;

const TABLE = "menu_ai_imports"; // só o servidor acessa
const MAX_ATTEMPTS = 3; // falhas por arquivo ilegível antes de perder o direito (cada uma custa tokens)

const fail = (error, status) => Response.json({ error }, { status });
const now = () => new Date().toISOString();

async function getRow(userId) {
  const { data, error } = await supabaseAdmin
    .from(TABLE)
    .select("can_generate, draft, applied_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function getOwner(userId) {
  const [profile, menu] = await Promise.all([
    supabaseAdmin.from("profiles").select("role").eq("id", userId).maybeSingle(),
    supabaseAdmin
      .from("menus")
      .select("id, slug, title, categories ( id, name, position, menu_items ( id, position ) )")
      .eq("owner_id", userId)
      .maybeSingle(),
  ]);
  if (profile.error || menu.error) throw profile.error || menu.error;
  if (!menu.data) return null;
  const categories = [...(menu.data.categories || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return {
    role: profile.data?.role ?? "free",
    menu: menu.data,
    categories,
    itemCount: categories.reduce((sum, c) => sum + c.menu_items.length, 0),
  };
}

function pendingInfo(row, owner) {
  if (!row?.draft || row.applied_at) return null;
  const items = countItems(row.draft);
  const plan = planForItems(owner.itemCount + items, owner.role);
  return { items, plan, fits: plan === owner.role };
}

// Usa o direito do usuário de forma atômica (dois cliques = uma geração). null = já usou.
async function claim(userId) {
  const { data, error } = await supabaseAdmin
    .from(TABLE)
    .update({ can_generate: false, draft: null, applied_at: null, updated_at: now() })
    .eq("user_id", userId)
    .eq("can_generate", true)
    .select("attempts");
  if (error) throw error;
  if (data.length) return data[0];

  const { error: insertError } = await supabaseAdmin.from(TABLE).insert({ user_id: userId, can_generate: false });
  if (insertError?.code === "23505") return null;
  if (insertError) throw insertError;
  return { attempts: 0 };
}

// Não gerou nada: devolve o direito. `attempts` só sobe quando a IA leu os arquivos e não achou cardápio.
async function release(userId, attempts) {
  const { error } = await supabaseAdmin
    .from(TABLE)
    .update({ can_generate: attempts < MAX_ATTEMPTS, attempts, updated_at: now() })
    .eq("user_id", userId);
  if (error) console.error("[menu-import] erro ao devolver o direito:", error);
}

const nextPosition = (list) => list.reduce((max, x) => Math.max(max, x.position ?? -1), -1) + 1;

// Transforma o rascunho em categorias e itens. Devolve quantos criou (0 = outra aba já criou).
async function applyDraft(userId, draft, owner) {
  const { data: claimed, error: claimError } = await supabaseAdmin
    .from(TABLE)
    .update({ applied_at: now(), updated_at: now() })
    .eq("user_id", userId)
    .is("applied_at", null)
    .not("draft", "is", null)
    .select("user_id");
  if (claimError) throw claimError;
  if (!claimed.length) return { created: 0, hidden: 0 };

  const newCategories = [];
  try {
    const groups = fitCategories(draft, owner.categories, owner.role);
    let position = nextPosition(owner.categories);
    for (const g of groups) {
      if (g.id) continue;
      g.id = crypto.randomUUID();
      newCategories.push({ id: g.id, menu_id: owner.menu.id, name: g.name, position: position++ });
    }
    if (newCategories.length) {
      const { error } = await supabaseAdmin.from("categories").insert(newCategories);
      if (error) throw error;
    }

    const rows = groups.flatMap((g) => {
      const start = nextPosition(owner.categories.find((c) => c.id === g.id)?.menu_items ?? []);
      return g.items.map((it, i) => ({
        category_id: g.id,
        name: it.name,
        description: it.description,
        price: it.price,
        promo_price: null,
        variations: it.variations,
        visible: it.visible,
        image_url: "",
        thumb_url: "",
        position: start + i,
      }));
    });
    const { error } = await supabaseAdmin.from("menu_items").insert(rows);
    if (error) throw error;

    revalidatePath(`/menu/${owner.menu.slug}`);
    return { created: rows.length, hidden: rows.filter((r) => !r.visible).length };
  } catch (err) {
    // desfaz para poder tentar de novo sem duplicar (o insert de itens é um só: ou entrou tudo ou nada)
    if (newCategories.length) {
      const { error } = await supabaseAdmin.from("categories").delete().in("id", newCategories.map((c) => c.id));
      if (error) console.error("[menu-import] erro ao desfazer categorias:", error);
    }
    await supabaseAdmin.from(TABLE).update({ applied_at: null }).eq("user_id", userId);
    throw err;
  }
}

export async function GET(req) {
  const user = await getUserFromRequest(req);
  if (!user) return fail("Não autenticado", 401);
  try {
    const [row, owner] = await Promise.all([getRow(user.id), getOwner(user.id)]);
    if (!owner) return Response.json({ available: false, itemCount: 0, pending: null });
    return Response.json({
      available: !row || row.can_generate,
      itemCount: owner.itemCount,
      pending: pendingInfo(row, owner),
    });
  } catch (err) {
    console.error("[menu-import] erro ao ler a situação:", err);
    return fail("Indisponível agora.", 503);
  }
}

export async function POST(req) {
  const user = await getUserFromRequest(req);
  if (!user) return fail("Não autenticado", 401);

  const form = await req.formData().catch(() => null);
  const uploads = (form?.getAll("files") ?? []).filter((f) => typeof f === "object" && f.size > 0);
  if (!uploads.length) return fail("Envie uma foto ou PDF do cardápio.", 400);
  if (uploads.length > IMPORT_MAX_FILES) return fail(`Envie no máximo ${IMPORT_MAX_FILES} arquivos.`, 400);
  if (uploads.reduce((sum, f) => sum + f.size, 0) > IMPORT_MAX_BYTES) return fail("Os arquivos passam de 9MB no total.", 413);
  const files = await Promise.all(
    uploads.map(async (f) => {
      const data = Buffer.from(await f.arrayBuffer());
      return { data, type: sniffType(data) };
    }),
  );
  if (files.some((f) => !f.type)) return fail("Formato não aceito. Envie fotos (JPG, PNG, WebP) ou PDF.", 400);
  const description = String(form.get("description") ?? "").trim().slice(0, IMPORT_DESCRIPTION_MAX);

  let owner;
  let right;
  try {
    owner = await getOwner(user.id);
    if (!owner) return fail("Crie seu estabelecimento antes de gerar o cardápio.", 400);
    right = await claim(user.id);
  } catch (err) {
    console.error("[menu-import] erro antes de gerar:", err);
    return fail("A geração de cardápio está indisponível agora. Tente mais tarde.", 503);
  }
  if (!right) return fail("Você já usou a geração de cardápio por foto ou PDF.", 403);

  let result;
  try {
    result = await readMenuFiles({ files, description, title: owner.menu.title });
  } catch (err) {
    console.error("[menu-import] erro na leitura:", err);
    // 400 = a API recusou o arquivo (PDF com senha ou corrompido, imagem inválida)
    if (err instanceof Anthropic.BadRequestError) {
      await release(user.id, right.attempts);
      return fail("Não conseguimos abrir o arquivo. Confira se o PDF não tem senha ou envie fotos.", 422);
    }
    // erro da API não gasta tentativa; resposta incompleta já custou tokens
    await release(user.id, right.attempts + (err instanceof Anthropic.APIError ? 0 : 1));
    return fail("Não foi possível ler o cardápio agora. Tente novamente em alguns minutos.", 503);
  }
  if (result.tooLarge) {
    await release(user.id, right.attempts);
    return fail("O arquivo é grande demais. Envie só as páginas com os produtos.", 413);
  }
  if (!result.categories.length) {
    await release(user.id, right.attempts + 1);
    return fail("Não encontramos produtos nos arquivos. Envie uma foto mais nítida, com o cardápio inteiro.", 422);
  }

  const draft = result.categories;
  const { error: saveError } = await supabaseAdmin
    .from(TABLE)
    .update({ draft, updated_at: now() })
    .eq("user_id", user.id);
  if (saveError) {
    console.error("[menu-import] erro ao salvar o rascunho:", saveError);
    await release(user.id, right.attempts);
    return fail("Não foi possível salvar o cardápio. Tente novamente.", 503);
  }

  try {
    owner = (await getOwner(user.id)) ?? owner; // a leitura demora: o dono pode ter criado itens ou mudado de plano
    const pending = pendingInfo({ draft }, owner);
    if (!pending.fits) return Response.json({ pending });
    return Response.json(await applyDraft(user.id, draft, owner));
  } catch (err) {
    // o rascunho está salvo: o painel tenta criar de novo ao abrir
    console.error("[menu-import] erro ao criar os itens:", err);
    return fail("Lemos seu cardápio, mas não deu para criar os itens agora. Recarregue o painel para tentar de novo.", 503);
  }
}

export async function PATCH(req) {
  const user = await getUserFromRequest(req);
  if (!user) return fail("Não autenticado", 401);
  try {
    const [row, owner] = await Promise.all([getRow(user.id), getOwner(user.id)]);
    const pending = owner && pendingInfo(row, owner);
    if (!pending) return Response.json({ created: 0, hidden: 0 });
    if (!pending.fits) return Response.json({ error: "O cardápio não cabe no seu plano atual.", pending }, { status: 403 });
    return Response.json(await applyDraft(user.id, row.draft, owner));
  } catch (err) {
    console.error("[menu-import] erro ao criar os itens:", err);
    return fail("Não foi possível criar os itens agora. Tente novamente.", 503);
  }
}
