import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { norm, searchMenus } from "@/lib/discover";
import { LANDING_ROLES } from "@/lib/landing";
import { LINKTREE_ROLES } from "@/lib/linktree";

// em dev sem cache: logo/banner/endereço trocados no painel aparecem na hora
const CACHE_MS = process.env.NODE_ENV === "production" ? 10 * 60 * 1000 : 0;
// regras de quem entra espelhadas em dashboard/tabs/components/menu/DiscoverStatus.jsx: se mudar aqui, mudar lá
// shortcut: cache em memória vale porque a produção roda numa instância só (igual ao proxy.js); com mais de uma,
// cada uma tem o seu. Com milhares de cardápios, trocar por RPC/PostGIS no banco.
let cache = { at: 0, menus: null };
let loading = null;
let failedAt = 0;
const RETRY_MS = 60 * 1000;
const BATCH = 100;

// Uma carga por vez, dividida entre as visitas simultâneas. Lista vencida: responde com ela na hora e atualiza por
// trás (a carga leva uns 9s). Se a carga falhar, espera 1 min para tentar de novo, em vez de repetir a cada visita.
async function loadMenus() {
  if (cache.menus && Date.now() - cache.at < CACHE_MS) return cache.menus;

  const old = CACHE_MS ? cache.menus : null; // em dev espera a lista nova
  if (Date.now() - failedAt < RETRY_MS) {
    if (old) return old;
    throw new Error("carga falhou há menos de 1 min");
  }
  loading ??= fetchMenus()
    .catch((e) => {
      failedAt = Date.now();
      throw e;
    })
    .finally(() => {
      loading = null;
    });
  if (!old) return loading;
  loading.catch((e) => console.error("[api/descobrir] atualização falhou, segue a lista anterior:", e));
  return old;
}

async function fetchMenus() {
  // quando houver avaliação, incluir rating_avg e rating_count aqui (tasks/descobrir/descobrir-avaliacoes.md)
  // em lotes: todos os cardápios com os produtos numa consulta só estoura o tempo limite do banco (8s).
  // Continua do último id em vez de .range(): pular linhas faz o banco montar de novo os produtos das puladas
  const data = [];
  for (;;) {
    let query = supabaseAdmin
      .from("menus")
      .select("id, owner_id, slug, title, logo_url, banner_url, details_color, address_details, lat, lng, discover_landing, discover_links, categories(menu_items(name, description, visible))")
      .eq("discoverable", true)
      .not("address_details", "is", null)
      .order("id")
      .limit(BATCH);
    if (data.length) query = query.gt("id", data.at(-1).id);
    const { data: rows, error } = await query;
    if (error) throw error;
    data.push(...rows);
    if (rows.length < BATCH) break;
  }

  const ownerIds = [...new Set(data.map((m) => m.owner_id).filter(Boolean))];
  // em lotes: .in() com centenas de UUIDs estoura o tamanho da URL ("fetch failed")
  const owners = [];
  for (let i = 0; i < ownerIds.length; i += 150) {
    const { data: chunk, error: ownersError } = await supabaseAdmin
      .from("profiles")
      .select("id, role, account_type, deletion_requested_at")
      .in("id", ownerIds.slice(i, i + 150));
    if (ownersError) throw ownersError;
    owners.push(...chunk);
  }
  const blocked = new Set(
    owners.filter((p) => p.deletion_requested_at || p.account_type === "customer").map((p) => p.id),
  );

  // opção "abrir a landing" só vale para quem tem a landing no plano
  const withLanding = new Set(owners.filter((p) => LANDING_ROLES.includes(p.role)).map((p) => p.id));
  // idem para os links (tasks/linktree/); links ganham da landing se as duas estiverem ligadas
  const withLinks = new Set(owners.filter((p) => LINKTREE_ROLES.includes(p.role)).map((p) => p.id));

  const menus = [];
  for (const m of data) {
    if (!m.slug || !m.address_details?.city || blocked.has(m.owner_id)) continue;
    const items = (m.categories || []).flatMap((c) => c.menu_items || []).filter((i) => i.visible !== false);
    if (!items.length) continue;
    const links = m.discover_links === true && withLinks.has(m.owner_id);
    menus.push({
      slug: m.slug,
      title: m.title,
      logo_url: m.logo_url,
      banner_url: m.banner_url,
      details_color: m.details_color,
      address_details: m.address_details,
      lat: m.lat,
      lng: m.lng,
      links,
      landing: !links && m.discover_landing === true && withLanding.has(m.owner_id),
      searchText: norm(items.map((i) => `${i.name} ${i.description || ""}`).join(" ")),
    });
  }

  cache = { at: Date.now(), menus };
  return menus;
}

const FALLBACK_KM = 100;
const PAGE_SIZE = 50;
const num = (v) => (v == null || v === "" ? NaN : Number(v));

export async function GET(request) {
  const p = request.nextUrl.searchParams;
  const text = (k) => (p.get(k) || "").slice(0, 80);

  let menus;
  try {
    menus = await loadMenus();
  } catch (e) {
    console.error("[api/descobrir] erro ao carregar cardápios:", e);
    return NextResponse.json({ error: "Não foi possível carregar os estabelecimentos." }, { status: 500 });
  }

  const opts = {
    lat: num(p.get("lat")),
    lng: num(p.get("lng")),
    km: num(p.get("km")),
    city: text("cidade"),
    uf: text("uf"),
    q: text("q"),
    local: text("local"),
  };
  let results = searchMenus(menus, opts);

  // nada no raio escolhido: tenta até 100 km; se ainda vazio, lista padrão (sem limite de distância)
  let expanded = null;
  if (!results.length && opts.km > 0) {
    if (opts.km < FALLBACK_KM) results = searchMenus(menus, { ...opts, km: FALLBACK_KM });
    expanded = results.length ? FALLBACK_KM : "all";
    if (!results.length) results = searchMenus(menus, { ...opts, km: NaN });
  }

  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(num(p.get("page"))) || 1), pages);

  // só o que o cardápio público já mostra: sem owner_id, telefone, plano ou pix
  return NextResponse.json({
    expanded,
    total: results.length,
    page,
    pages,
    results: results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((m) => ({
      slug: m.slug,
      title: m.title,
      logo_url: m.logo_url,
      banner_url: m.banner_url,
      details_color: m.details_color,
      neighborhood: m.address_details?.neighborhood || "",
      city: m.address_details?.city || "",
      state: m.address_details?.state || "",
      distance: m.distance == null ? null : Math.round(m.distance * 10) / 10,
      // /site e /links sem página publicada já redirecionam para o cardápio
      landing: m.landing,
      links: m.links,
    })),
  });
}
