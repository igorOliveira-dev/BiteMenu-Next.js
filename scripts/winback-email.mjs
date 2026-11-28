// E-mail de reativação (cupom REATIVACAO) pra quem já pagou um plano e hoje está no Free.
// Dry-run (só lista, não envia):  node --env-file=.env.prod scripts/winback-email.mjs
// Ver o HTML:                     node --env-file=.env.prod scripts/winback-email.mjs --html > /tmp/winback.html
// Teste pra um endereço:          node --env-file=.env.prod scripts/winback-email.mjs --test=voce@email.com
// Enviar pra todos:               node --env-file=.env.prod scripts/winback-email.mjs --send
//
// Quem recebe: perfil com role "free", com e-mail, sem descadastro e sem pedido de exclusão, que
//  - era assinante da Stripe e não reassinou (legacy_plan_until preenchido), ou
//  - pagou pelo menos uma cobrança na ValidaPay e não tem assinatura viva lá.
// Rodar --send de novo não duplica: a idempotencyKey do Resend é por perfil.
// Só lê Supabase e ValidaPay (GET); a única escrita é o envio pelo Resend.
import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";

const COUPON = { code: "REATIVACAO", percent: 15 };
// Validade mostrada no e-mail: o cupom na ValidaPay precisa expirar no mesmo dia.
const VALID_UNTIL = "30/11/2026";
// Só Stripe (legacy_plan_until desse dia); outras datas são testes grátis, que nunca pagaram.
const STRIPE_END = "2026-10-28";

const SITE = "https://www.bitemenu.com.br";
const env = process.env;
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "VALIDAPAY_API_URL", "VALIDAPAY_OAUTH_URL", "VALIDAPAY_CLIENT_ID", "VALIDAPAY_CLIENT_SECRET", "CRON_SECRET"]) {
  if (!env[k]) {
    console.error(`Falta ${k} (use --env-file=.env.prod).`);
    process.exit(1);
  }
}
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const SEND = process.argv.includes("--send");
const HTML = process.argv.includes("--html");
const TEST = arg("test");

// ---------- e-mail ----------
// shell/button copiados de src/lib/emails/subscriptionEmails.js (o alias @/ não resolve fora do Next)
const esc = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// mesmo token do descadastro do remarketing (src/lib/emails/remarketingEmails.js)
const unsubQuery = (id) =>
  `u=${id}&t=${crypto.createHmac("sha256", env.CRON_SECRET).update(`unsub:${id}`).digest("hex").slice(0, 32)}`;

const SUBJECT = `Volte para o Bite Menu com ${COUPON.percent}% de desconto`;
const PREVIEW = `Cupom ${COUPON.code} válido até ${VALID_UNTIL}. Seu cardápio continua salvo.`;

function render(profile) {
  const first = (profile.display_name || "").trim().split(" ")[0];
  const body = `
    <p>Olá${first ? `, ${esc(first)}` : ""}!</p>
    <p>Aqui é o Igor, do Bite Menu. Vi que seu plano não está mais ativo e queria te convidar para voltar.</p>
    <p><strong>Seu cardápio, seus produtos e seus pedidos continuam salvos</strong>: é só reativar o plano e tudo volta a funcionar como antes.</p>
    <div style="border:2px dashed #d42020;border-radius:12px;padding:16px;margin:20px 0;text-align:center;background:#fff7f7;">
      <p style="margin:0 0 6px;">Use o cupom no checkout:</p>
      <p style="margin:0 0 6px;font-size:24px;font-weight:bold;letter-spacing:2px;color:#d42020;">${COUPON.code}</p>
      <p style="margin:0;"><strong>${COUPON.percent}% de desconto</strong>, válido até <strong>${VALID_UNTIL}</strong></p>
    </div>
    <p>Você pode pagar com <strong>Pix Automático, cartão ou boleto</strong>, e o plano anual sai com 2 meses grátis.</p>
    <p style="margin: 28px 0;">
      <a href="${SITE}/dashboard/pricing" style="background:#d42020;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">Reativar meu plano</a>
    </p>
    <p>Se preferir não voltar agora, tudo bem. Mas me ajudaria muito saber o motivo: <strong>basta responder este e-mail</strong> contando o que faltou ou o que não funcionou. Eu leio e respondo todos.</p>
    <p style="margin-top:28px;font-size:12px;color:#888;">
      Não quer mais receber e-mails do Bite Menu? <a href="${SITE}/descadastro?${unsubQuery(profile.id)}" style="color:#888;">Descadastrar</a>
    </p>`;
  return `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(PREVIEW)}${"&nbsp;&zwnj;".repeat(60)}</div>
    <div style="background:#f8ecec;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;">
      <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;color:#171717;">
        <img src="${SITE}/LogoMarca-sem-fundo.png" alt="Bite Menu" width="150" style="display:block;margin-bottom:20px;" />
        <h2 style="margin:0 0 16px;font-size:20px;">Volte com ${COUPON.percent}% de desconto</h2>
        <div style="font-size:15px;line-height:1.6;">${body}</div>
        <p style="margin-top:28px;font-size:12px;color:#888;">
          Bite Menu · Dúvidas? Responda este e-mail ou fale com a gente pelo <a href="${SITE}/support" style="color:#888;">suporte</a>.
        </p>
      </div>
    </div>`;
}

if (HTML) {
  console.log(render({ id: "00000000-0000-0000-0000-000000000000", display_name: "Maria Silva" }));
  process.exit(0);
}

// ---------- ValidaPay (somente GET) ----------
// escopos iguais aos de src/lib/validapay.js: a ValidaPay reaproveita o token já emitido pra credencial
const SCOPES =
  "checkouts/write checkouts/read subscriptions/write subscriptions/read customers/read charges/write charges/read proposals/write proposals/read subaccounts/read wallet/read wallet/write";
const tokenRes = await fetch(env.VALIDAPAY_OAUTH_URL, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.VALIDAPAY_CLIENT_ID, client_secret: env.VALIDAPAY_CLIENT_SECRET, scope: SCOPES }),
});
const { access_token } = await tokenRes.json();
if (!access_token) throw new Error(`ValidaPay OAuth: ${tokenRes.status}`);

async function vp(path) {
  const res = await fetch(env.VALIDAPAY_API_URL + path, { headers: { Authorization: `Bearer ${access_token}` } });
  if (!res.ok) throw new Error(`ValidaPay ${res.status} em ${path.split("?")[0]}`);
  return res.json();
}
async function subscriptions(status) {
  const out = [];
  for (let lastKey = ""; ; ) {
    const page = await vp(`/v1/subscriptions?status=${status}${lastKey ? `&lastKey=${encodeURIComponent(lastKey)}` : ""}`);
    out.push(...(page.items || []));
    lastKey = page.pagination?.lastKey;
    if (!lastKey || !page.items?.length) return out;
  }
}
const mail = (s) => (s.customer?.email || "").trim().toLowerCase();

const live = new Set();
for (const status of ["ACTIVE", "PENDING", "PAST_DUE"]) for (const s of await subscriptions(status)) live.add(mail(s));

// e-mail -> fim da última assinatura paga (quem nunca pagou, ex.: adesão do Pix expirada, não entra)
const churned = new Map();
for (const status of ["CANCELED", "EXPIRED"]) {
  for (const s of await subscriptions(status)) {
    if (!mail(s) || live.has(mail(s))) continue;
    const detail = await vp(`/v1/subscriptions/${s.subscriptionId}`);
    if (!detail.billingCycles?.some((c) => c.cycle?.status === "PAID")) continue;
    const ended = (detail.updatedAt || "").slice(0, 10);
    if (ended > (churned.get(mail(s)) || "")) churned.set(mail(s), ended);
  }
}

// ---------- Supabase (somente leitura) ----------
const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
// o Supabase devolve no máximo 1000 linhas por consulta: pagina
const profiles = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db
    .from("profiles")
    .select("id, email, display_name, role, legacy_plan_until, marketing_opt_out_at, deletion_requested_at")
    .eq("role", "free")
    .not("email", "is", null)
    .order("id")
    .range(from, from + 999);
  if (error) throw new Error(`profiles: ${error.message}`);
  profiles.push(...data);
  if (data.length < 1000) break;
}

const list = [];
const skipped = [];
const matched = new Set();
for (const p of profiles) {
  const email = p.email.trim().toLowerCase();
  if (churned.has(email)) matched.add(email);
  const origin = churned.has(email) ? `ValidaPay (saiu em ${churned.get(email)})` : p.legacy_plan_until === STRIPE_END ? "Stripe (não reassinou)" : null;
  if (!origin || live.has(email)) continue;
  if (p.marketing_opt_out_at || p.deletion_requested_at) skipped.push(`${p.email} (${p.deletion_requested_at ? "pediu exclusão" : "descadastrado"})`);
  else list.push({ ...p, origin });
}
const noProfile = [...churned.keys()].filter((e) => !matched.has(e));

console.log(`Assunto: ${SUBJECT}`);
console.log(`\n${list.length} destinatários:`);
for (const p of list) console.log(`  ${p.email.padEnd(40)} ${(p.display_name || "").padEnd(28)} ${p.origin}`);
if (skipped.length) console.log(`\nFora por opção do cliente (${skipped.length}):\n  ${skipped.join("\n  ")}`);
if (noProfile.length) console.log(`\nSaíram da ValidaPay mas não têm perfil Free com esse e-mail (${noProfile.length}), não recebem:\n  ${noProfile.join("\n  ")}`);

if (!SEND && !TEST) {
  console.log("\nDry-run: nada foi enviado. Use --test=<email> ou --send.");
  process.exit(0);
}

// ---------- envio ----------
if (!env.RESEND_API_KEY) throw new Error("RESEND_API_KEY não configurada");
const resend = new Resend(env.RESEND_API_KEY);
const from = env.RESEND_FROM_EMAIL || "Bite Menu <contato@bitemenu.com.br>";

async function send(profile, to, { test = false } = {}) {
  const { error: sendError } = await resend.emails.send(
    {
      from,
      to,
      subject: test ? `[Teste] ${SUBJECT}` : SUBJECT,
      html: render(profile),
      headers: {
        "List-Unsubscribe": `<${SITE}/api/remarketing/unsubscribe?${unsubQuery(profile.id)}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    },
    test ? undefined : { idempotencyKey: `winback-reativacao-${profile.id}` },
  );
  if (sendError) throw new Error(sendError.message || JSON.stringify(sendError));
}

if (TEST) {
  await send(list[0] ?? { id: "00000000-0000-0000-0000-000000000000", display_name: "Teste" }, TEST, { test: true });
  console.log(`\nTeste enviado para ${TEST}.`);
  process.exit(0);
}

let sent = 0;
const failed = [];
for (const p of list) {
  try {
    await send(p, p.email);
    sent++;
  } catch (err) {
    failed.push(`${p.email}: ${err.message}`);
  }
  await new Promise((r) => setTimeout(r, 600)); // limite de envio do Resend
}
console.log(`\n${sent} enviados, ${failed.length} falhas.`);
if (failed.length) console.log(failed.join("\n"));
