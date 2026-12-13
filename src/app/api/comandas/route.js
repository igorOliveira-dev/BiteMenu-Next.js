import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { STAFF_PLAN_ROLES } from "@/lib/staff";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Conta em aberto de uma comanda, para o cliente no cardápio (sem login).
// O id da comanda só existe no QR impresso: quem tem o id tem a comanda em mãos.
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  const menuId = searchParams.get("menu") || "";
  if (!UUID.test(id) || !UUID.test(menuId)) {
    return Response.json({ error: "Comanda inválida" }, { status: 400 });
  }

  const { data: comanda, error } = await supabaseAdmin
    .from("comandas")
    .select("id, label, menu_id, menus(comandas_enabled, owner_id)")
    .eq("id", id)
    .eq("menu_id", menuId)
    .maybeSingle();
  if (error) {
    console.error("[comandas] erro ao buscar comanda:", error);
    return Response.json({ error: "Erro ao buscar comanda" }, { status: 500 });
  }
  if (!comanda || !comanda.menus?.comandas_enabled) {
    return Response.json({ error: "Comanda não encontrada neste estabelecimento" }, { status: 404 });
  }
  // comandas são do plano Business
  const { data: owner } = await supabaseAdmin.from("profiles").select("role").eq("id", comanda.menus.owner_id).maybeSingle();
  if (!STAFF_PLAN_ROLES.includes(owner?.role)) {
    return Response.json({ error: "Comandas indisponíveis neste estabelecimento" }, { status: 404 });
  }

  const { data: orders, error: ordersError } = await supabaseAdmin
    .from("orders")
    .select("id, created_at, items_list, total, discount, status")
    .eq("comanda_id", id)
    .eq("is_paid", false)
    .order("created_at", { ascending: true });
  if (ordersError) {
    console.error("[comandas] erro ao buscar pedidos:", ordersError);
    return Response.json({ error: "Erro ao buscar a conta" }, { status: 500 });
  }

  const total = (orders || []).reduce((s, o) => s + (Number(o.total) || 0), 0);
  return Response.json({ id: comanda.id, label: comanda.label, orders: orders || [], total });
}
