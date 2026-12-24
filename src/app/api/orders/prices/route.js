import { supabaseAdmin } from "@/lib/supabaseAdmin";

const PROMO_ROLES = ["plus", "pro", "business", "enterprise", "admin", "designer"];
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

// Preços atuais dos itens do carrinho, direto do banco (o cardápio aberto e o carrinho salvo podem estar velhos).
// Só leitura e só dados que já aparecem no cardápio público. Usado pelo CartDrawer (src/lib/cartPrices.js).
export async function POST(req) {
  try {
    const { menuId, ids } = await req.json().catch(() => ({}));
    if (!UUID.test(menuId) || !Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every((id) => UUID.test(id))) {
      return Response.json({ error: "Dados inválidos" }, { status: 400 });
    }

    const [menuRes, itemsRes] = await Promise.all([
      supabaseAdmin.from("menus").select("owner_id").eq("id", menuId).maybeSingle(),
      supabaseAdmin
        .from("menu_items")
        .select(
          "id, name, price, promo_price, variations, visible, categories!inner(menu_id), option_groups(name, option_choices(id, name, price, hidden))",
        )
        .eq("categories.menu_id", menuId)
        .in("id", ids),
    ]);
    if (menuRes.error) throw menuRes.error;
    if (itemsRes.error) throw itemsRes.error;
    if (!menuRes.data) return Response.json({ error: "Cardápio não encontrado" }, { status: 404 });

    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select("role")
      .eq("id", menuRes.data.owner_id)
      .maybeSingle();
    if (error) throw error;

    const items = Object.fromEntries(ids.map((id) => [id, null]));
    for (const { categories, ...item } of itemsRes.data) items[item.id] = item;
    return Response.json({ canPromo: PROMO_ROLES.includes(profile?.role), items });
  } catch (err) {
    console.error("[preços do carrinho]", err);
    return Response.json({ error: "Erro ao conferir os preços" }, { status: 500 });
  }
}
