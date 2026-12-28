import crypto from "crypto";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

// VALIDAPAY_API_URL / VALIDAPAY_OAUTH_URL: sandbox ou produção (ver .env)
// Um token só com todos os escopos: a ValidaPay reaproveita o token já emitido para a credencial,
// então um segundo token "com outros escopos" volta igual ao primeiro (401 TOKEN EXPIRADO OU INVALIDO).
// A credencial (sandbox e produção) precisa ter todos estes escopos liberados no painel.
const SCOPES = [
  "checkouts/write checkouts/read subscriptions/write subscriptions/read customers/read charges/write",
  // pagamento online (subcontas). proposals/read não está na doc, mas GET /v1/proposals/:formId exige
  "charges/read proposals/write proposals/read subaccounts/read wallet/read wallet/write",
].join(" ");

let cachedToken = null; // { value, expiresAt }

async function getToken() {
  if (cachedToken && Date.now() < cachedToken.expiresAt) return cachedToken.value;

  const res = await fetch(process.env.VALIDAPAY_OAUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: process.env.VALIDAPAY_CLIENT_ID,
      client_secret: process.env.VALIDAPAY_CLIENT_SECRET,
      scope: SCOPES,
    }),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ValidaPay OAuth: ${data?.error || res.status}`);

  // expires_in não é fixo (o servidor reaproveita tokens); margem de 60s
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return cachedToken.value;
}

// Escopos gravados no JWT do access_token (só leitura do payload, não é segredo)
function tokenScopes(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    const scope = payload.scope ?? payload.scopes ?? payload.scp;
    return (
      (Array.isArray(scope) ? scope.join(" ") : scope) || `não informado (claims: ${Object.keys(payload).join(", ")})`
    );
  } catch {
    return "token não é JWT";
  }
}

// subAccount: número da subconta do estabelecimento (header X-Sub-Account) — pagamento online
export async function validapay(path, { method = "GET", body, subAccount } = {}) {
  const token = await getToken();
  const res = await fetch(`${process.env.VALIDAPAY_API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(subAccount ? { "X-Sub-Account": String(subAccount) } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    let message = data?.error?.message || data?.message || `ValidaPay ${res.status}`;
    if (res.status === 401) {
      cachedToken = null;
      // "TOKEN EXPIRADO OU INVALIDO" quase sempre é escopo faltando: diz a rota e os escopos que o token tem
      message = `${message} em ${method} ${path.split("?")[0]} (escopos do token: ${tokenScopes(token)})`;
    }
    const err = new Error(message);
    err.status = res.status;
    err.code = data?.error?.code || data?.code;
    err.details = data?.error?.details;
    throw err;
  }
  return data;
}

// Dias depois do vencimento em que a cobrança ainda pode ser paga; passou disso a ValidaPay
// encerra a assinatura por falta de pagamento (subscription.expired → Free).
export const DAYS_TO_PAY_AFTER_DUE = 7;

// Preços cadastrados na ValidaPay: um produto por plano, com preço mensal e anual
export const PRICE_IDS = {
  plus: { monthly: process.env.VALIDAPAY_PRICE_PLUS_MONTHLY, yearly: process.env.VALIDAPAY_PRICE_PLUS_YEARLY },
  pro: { monthly: process.env.VALIDAPAY_PRICE_PRO_MONTHLY, yearly: process.env.VALIDAPAY_PRICE_PRO_YEARLY },
  business: {
    monthly: process.env.VALIDAPAY_PRICE_BUSINESS_MONTHLY,
    yearly: process.env.VALIDAPAY_PRICE_BUSINESS_YEARLY,
  },
  enterprise: {
    monthly: process.env.VALIDAPAY_PRICE_ENTERPRISE_MONTHLY,
    yearly: process.env.VALIDAPAY_PRICE_ENTERPRISE_YEARLY,
  },
};

// Pagamento online dos pedidos: % do total que vai pra conta master (split no Pix da subconta)
export const PLATFORM_FEE_PERCENT = 5;
// Planos que podem ativar o Pix online (mesma lista em OnlinePayment.jsx, ConfigMenu.jsx e CartDrawer.jsx)
export const ONLINE_PAYMENT_ROLES = ["pro", "business", "enterprise", "admin"];

export const TIER = { plus: 1, pro: 2, business: 3, enterprise: 4 };

// { plan: "plus" | "pro" | "business" | "enterprise", cycle: "monthly" | "yearly" } de um priceId nosso
export function priceInfo(priceId) {
  for (const plan of Object.keys(PRICE_IDS)) {
    for (const cycle of Object.keys(PRICE_IDS[plan])) {
      if (priceId && PRICE_IDS[plan][cycle] === priceId) return { plan, cycle };
    }
  }
  return null;
}

export function planFromPriceId(priceId) {
  return priceInfo(priceId)?.plan ?? null;
}

// Depois de uma troca a assinatura guarda os itens antigos (CANCELED) e o novo;
// o plano vigente é o item recorrente ativo.
export function activePriceId(items = []) {
  const recurring = items.filter((i) => i.type === "RECURRING" && !["CANCELED", "PENDING_UPGRADE"].includes(i.status));
  const item = recurring.find((i) => i.status === "ACTIVE") ?? recurring[0];
  return item?.price?.priceId ?? item?.priceId ?? null;
}

// A conta da ValidaPay é a mesma para todos os produtos da BITE MENU TECNOLOGIA LTDA (Service Menu...).
// IDs dos preços dos outros produtos, separados por vírgula. Vazia = todas as assinaturas são do Bite Menu.
const OTHER_PRODUCTS_PRICE_IDS = (process.env.VALIDAPAY_OTHER_PRODUCTS_PRICE_IDS ?? "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

// Recebe a assinatura completa (com items). Olha todos os itens: depois de encerrada, eles ficam CANCELED.
export function isOtherProduct(sub) {
  const priceIds = [sub?.priceId, ...(sub?.items ?? []).flatMap((i) => [i.priceId, i.price?.priceId])];
  return priceIds.some((id) => OTHER_PRODUCTS_PRICE_IDS.includes(id));
}

// Quando só temos o id: consulta a assinatura (sem outros produtos configurados, nem consulta)
export const isOtherProductSubscription = async (subscriptionId) =>
  OTHER_PRODUCTS_PRICE_IDS.length > 0 && isOtherProduct(await validapay(`/v1/subscriptions/${subscriptionId}`));

// Assinatura em vigor de um e-mail direto na ValidaPay. Não depende do webhook já ter chegado:
// evita o cliente assinar duas vezes enquanto o primeiro pagamento ainda não foi processado.
// Ficam de fora PENDING (PIX gerado e não pago não pode bloquear uma nova tentativa) e as
// com cancelamento agendado (não cobram mais nada).
export async function findLiveSubscription(email) {
  const { items = [] } = await validapay(`/v1/customers?search=${encodeURIComponent(email)}`);
  const customers = items.filter((c) => c.email?.toLowerCase() === email.toLowerCase());

  for (const customer of customers) {
    const detail = await validapay(`/v1/customers/${customer.customerId}`);
    const candidates = (detail.subscriptions ?? []).filter(
      // PAST_DUE/DEFAULT fora do profile = assinatura nunca paga (ex.: boleto cancelado); não bloqueia
      (s) => ["ACTIVE", "TRIALING"].includes(s.status) && !s.cancelAtPeriodEnd,
    );
    for (const live of candidates) {
      if (!(await isOtherProductSubscription(live.subscriptionId))) return live.subscriptionId;
    }
  }
  return null;
}

export const OPEN_INVOICE = ["PENDING", "AWAITING_PAYMENT", "OVERDUE"];
const DAY = 86400000;

// Último momento pra pagar uma cobrança vencida em dueDate; depois disso a assinatura expira (→ Free)
export const payUntil = (dueDate) =>
  dueDate ? new Date(new Date(dueDate).getTime() + DAYS_TO_PAY_AFTER_DUE * DAY).toISOString() : null;

// Boleto emitido, não pago e ainda dentro do prazo de pagamento. Enquanto existir, não geramos
// outra cobrança: boleto leva dias pra compensar e o cliente acabava gerando e pagando outro.
export function openBoleto(sub) {
  return (sub.billingCycles ?? [])
    .flatMap((c) => c.invoices ?? [])
    .find(
      (i) =>
        OPEN_INVOICE.includes(i.status) &&
        (i.paymentType ?? sub.paymentType) === "BOLETO" &&
        (!i.dueDate || new Date(i.dueDate).getTime() + DAYS_TO_PAY_AFTER_DUE * DAY > Date.now()),
    );
}

// Assinatura ainda PENDING com boleto em aberto (primeira compra no boleto, antes da compensação).
// Essas assinaturas ainda não estão no profile e o findLiveSubscription as ignora.
// Lista filtrada direto em /v1/subscriptions: buscar cliente + detalhe do cliente levava 3-4s.
// A lista não traz e-mail nem faturas, então confere os dois na assinatura completa.
export async function findPendingBoletoSubscription(email) {
  const { items = [] } = await validapay(`/v1/subscriptions?status=PENDING&search=${encodeURIComponent(email)}`);
  const candidates = items.filter((s) => s.paymentType === "BOLETO");

  const subs = await Promise.all(candidates.map((s) => validapay(`/v1/subscriptions/${s.subscriptionId}`)));
  return (
    subs.find((sub) => sub.email?.toLowerCase() === email.toLowerCase() && !isOtherProduct(sub) && openBoleto(sub)) ?? null
  );
}

// Conta do Bite Menu dona de uma assinatura: a assinatura guarda a sessão de checkout que a criou
// (checkoutId = cs_...), e a sessão guarda o metadata.userId que mandamos. Não depende do e-mail
// que o cliente digitou na página de pagamento.
export async function userIdFromSubscription(subscriptionId) {
  const sub = await validapay(`/v1/subscriptions/${subscriptionId}`);
  if (sub.metadata?.userId) return sub.metadata.userId;
  if (!sub.checkoutId?.startsWith("cs_")) return null;
  const session = await validapay(`/v1/checkout-sessions/${sub.checkoutId}`);
  return session.metadata?.userId ?? null;
}

const CLAIM_TTL = 2 * 60 * 1000;

async function claimUpgrade(userId, pending) {
  if (pending.claimedAt && Date.now() - pending.claimedAt < CLAIM_TTL) return null;
  const claimed = { ...pending, claimedAt: Date.now() };
  const query = supabaseAdmin
    .from("profiles")
    .update({ pending_upgrade: claimed })
    .eq("id", userId)
    .eq("pending_upgrade->>chargeId", pending.chargeId);
  const { data, error } = await (
    pending.claimedAt
      ? query.eq("pending_upgrade->>claimedAt", String(pending.claimedAt))
      : query.is("pending_upgrade->>claimedAt", null)
  ).select("id");
  if (error) throw error;
  return data.length ? claimed : null;
}

async function waitForUpgrade(userId, chargeId) {
  for (let i = 0; i < 10; i++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    const { data, error } = await supabaseAdmin.from("profiles").select("pending_upgrade").eq("id", userId).single();
    if (error) throw error;
    if (data.pending_upgrade?.chargeId !== chargeId) return;
  }
  throw Object.assign(new Error("Upgrade em processamento"), { code: "PIX_PROCESSING" });
}

// Upgrade no Pix Automático: a ValidaPay jogaria a diferença no próximo débito (plano só mudaria lá).
// Em vez disso, change-plan cobra a diferença num Pix avulso e guarda em profiles.pending_upgrade
// { chargeId, plan, cycle }. Quando esse Pix é pago (polling do modal, Detalhes do Plano ou webhook),
// troca o item sem pró-rata (valor novo só na próxima cobrança) e libera o plano na hora.
// Retorna o status da cobrança, ou null sem upgrade pendente.
// Polling e webhook chegam juntos: só quem grava claimedAt no pending_upgrade faz a troca (dois PUTs
// deixavam dois itens ativos = cobrança em dobro). O outro espera terminar; reserva de mais de 2 min
// é de uma execução que morreu no meio e pode ser retomada.
export async function applyPaidUpgrade(userId) {
  const { data: profile, error } = await supabaseAdmin
    .from("profiles")
    .select("role, validapay_subscription_id, pending_upgrade")
    .eq("id", userId)
    .single();
  if (error) throw error;
  const pending = profile.pending_upgrade;
  if (!pending?.chargeId) return null;

  const { status } = await validapay(`/v1/charges/${pending.chargeId}/status`);
  if (status !== "PAID") {
    // Pix vencido/cancelado: some o pendente para o cliente poder gerar outro
    if (["EXPIRED", "CANCELED", "FAILED"].includes(status)) {
      await supabaseAdmin.from("profiles").update({ pending_upgrade: null }).eq("id", userId);
    }
    return status;
  }

  const claimed = await claimUpgrade(userId, pending);
  if (!claimed) {
    await waitForUpgrade(userId, pending.chargeId);
    return status;
  }

  try {
    await finishUpgrade(userId, profile, pending);
  } catch (err) {
    // Solta a reserva pra próxima chamada (polling, Detalhes do Plano ou webhook) tentar de novo
    const { claimedAt: _, ...released } = pending;
    const { error: releaseError } = await supabaseAdmin
      .from("profiles")
      .update({ pending_upgrade: released })
      .eq("id", userId)
      .eq("pending_upgrade->>claimedAt", String(claimed.claimedAt));
    if (releaseError) console.error("[ValidaPay] Falha ao soltar a reserva do upgrade:", releaseError);
    throw err;
  }
  return status;
}

async function finishUpgrade(userId, profile, pending) {
  const priceId = PRICE_IDS[pending.plan]?.[pending.cycle];
  const sub = await validapay(`/v1/subscriptions/${profile.validapay_subscription_id}`);
  if (priceId && activePriceId(sub.items) !== priceId) {
    await validapay(`/v1/subscriptions/${sub.subscriptionId}/items/${sub.primaryItemId}`, {
      method: "PUT",
      body: { priceId, prorata: { enabled: false } },
    });
  }

  // NFS-e: o Pix avulso não entra nas faturas da assinatura; o cron /api/cron/nfse emite a nota por esta linha
  const { error: nfseError } = await supabaseAdmin
    .from("nfse")
    .insert({ invoice_id: pending.chargeId, subscription_id: sub.subscriptionId, status: "upgrade_pago", payload: { priceId } });
  if (nfseError && nfseError.code !== "23505") console.error("[ValidaPay] Falha ao registrar NFS-e do upgrade:", nfseError);

  const patch = { pending_upgrade: null, ...(profile.role !== "admin" && { role: pending.plan }) };
  const { error: updateError } = await supabaseAdmin.from("profiles").update(patch).eq("id", userId);
  if (updateError) throw updateError;
  console.log(`[ValidaPay] Upgrade pago por Pix avulso: profile ${userId} → ${pending.plan}`);
}

// Usuário autenticado a partir do header "Authorization: Bearer <access_token>" do Supabase.
export async function getUserFromRequest(req) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const { data } = await supabaseAdmin.auth.getUser(token);
  return data?.user ?? null;
}

// X-Webhook-Signature: t=<ms>,v1=<hex>  ->  v1 = HMAC_SHA256(secret, "<t>.<corpo bruto>")
export function isValidSignature(header, rawBody, secret, now = Date.now()) {
  if (!header || !secret) return false;
  const { t, v1 } = Object.fromEntries(header.split(",").map((part) => part.trim().split("=")));
  if (!t || !v1) return false;

  const expected = crypto.createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  if (v1.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected))) return false;

  return Math.abs(now - Number(t)) <= 5 * 60 * 1000; // assinatura capturada não vale pra sempre
}
