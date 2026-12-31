import { getUserFromRequest } from "@/lib/validapay";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { fetchAllRows } from "@/lib/fetchAllRows";

// Painel /admin/ex-assinantes (só role admin): quem já pagou um plano e hoje está no Free.
// Fica de fora quem se descadastrou do marketing ou pediu exclusão da conta.
export async function GET(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return Response.json({ error: "Não autenticado" }, { status: 401 });

    const { data: me } = await supabaseAdmin.from("profiles").select("role").eq("id", user.id).single();
    if (me?.role !== "admin") return Response.json({ error: "Sem permissão" }, { status: 403 });

    const profiles = await fetchAllRows(() =>
      supabaseAdmin
        .from("profiles")
        .select("id, display_name, email, phone, last_plan, paid_ended_at, paid_ended_reason")
        .eq("role", "free")
        .not("paid_ended_at", "is", null)
        .is("marketing_opt_out_at", null)
        .is("deletion_requested_at", null)
        .order("paid_ended_at", { ascending: false })
        .order("id"),
    );
    const menus = await fetchAllRows(() =>
      supabaseAdmin.from("menus").select("owner_id, last_access_at").not("last_access_at", "is", null).order("id"),
    );
    const lastAccess = {};
    for (const m of menus) {
      if (!(lastAccess[m.owner_id] > m.last_access_at)) lastAccess[m.owner_id] = m.last_access_at;
    }

    return Response.json(profiles.map((p) => ({ ...p, last_access_at: lastAccess[p.id] ?? null })));
  } catch (err) {
    console.error("[Admin Ex-assinantes] Erro:", err);
    return Response.json({ error: err.message || "Erro interno" }, { status: 500 });
  }
}
