// Aviso por e-mail do limite de 30 pedidos no Free (tasks/limite-pedidos), só para quem já chegou a 20 pedidos num mês.
// O resto do Free é avisado pelo painel. Precisa do limite-pedidos.sql rodado antes.
// Dry-run (só lista, não envia):  node --env-file=.env scripts/free-order-limit-email.mjs
// Ver o HTML:                     node --env-file=.env scripts/free-order-limit-email.mjs --html > /tmp/limite.html
// Teste pra um endereço:          node --env-file=.env scripts/free-order-limit-email.mjs --test=voce@email.com
// Enviar pra todos:               node --env-file=.env scripts/free-order-limit-email.mjs --send
//
// Aviso de mudança do serviço, não marketing: vai também pra quem saiu do remarketing, por isso não leva cupom.
// Rodar --send de novo não duplica: quem já recebeu fica em free_limit_notices.
import { createClient } from "@supabase/supabase-js";
import { Resend } from "resend";

const LIMIT = 30;
const NEAR = 20;
const START = "29/01/2027"; // igual a src/consts/freeOrderLimit.js e ao SQL
const SUBJECT = "Mudança no plano Free a partir de 29/01";
const SITE = "https://www.bitemenu.com.br";

const env = process.env;
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const SEND = process.argv.includes("--send");
const TEST = arg("test");

const esc = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const monthName = (ymd) => new Date(`${ymd}T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", timeZone: "UTC" });

// visual copiado de scripts/winback-email.mjs
function render({ display_name, count, month }) {
  const first = (display_name || "").trim().split(" ")[0];
  const reached = `Você chegou a <strong>${count} pedidos em ${monthName(month)}</strong>`;
  const body = `
    <p>Olá${first ? `, ${esc(first)}` : ""}!</p>
    <p>Aqui é o Igor, do Bite Menu. A partir de <strong>${START}</strong>, o plano Free passa a incluir <strong>${LIMIT} pedidos por mês</strong> no painel.</p>
    <p>${count > LIMIT ? `${reached}, então quero te avisar com antecedência.` : `${reached} e está perto desse limite, então quero te avisar com antecedência.`}</p>
    <p><strong>O que não muda:</strong> seus clientes continuam pedindo normalmente pelo cardápio e enviando os pedidos para o seu WhatsApp.</p>
    <p><strong>O que muda:</strong> do ${LIMIT + 1}º pedido do mês em diante, os itens e o endereço ficam bloqueados na aba Pedidos, e o pedido não pode ser finalizado como venda. Pedidos de mesa e os que você registra no balcão não contam.</p>
    <p>Os pedidos de janeiro já entram na contagem do mês, mas nenhum pedido recebido antes de ${START} será bloqueado.</p>
    <p>Para continuar com pedidos sem limite no painel, o plano Plus custa R$ 29,90 por mês.</p>
    <p style="margin: 28px 0;">
      <a href="${SITE}/dashboard/pricing?plan=plus" style="background:#d42020;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;">Ver o plano Plus</a>
    </p>
    <p>Ficou com dúvida? <strong>Basta responder este e-mail.</strong></p>`;
  return `<div style="background:#f8ecec;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;">
      <div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:28px;color:#171717;">
        <img src="${SITE}/LogoMarca-sem-fundo.png" alt="Bite Menu" width="150" style="display:block;margin-bottom:20px;" />
        <h2 style="margin:0 0 16px;font-size:20px;">O plano Free vai mudar em ${START}</h2>
        <div style="font-size:15px;line-height:1.6;">${body}</div>
        <p style="margin-top:28px;font-size:12px;color:#888;">
          Você recebeu este aviso porque a mudança afeta sua conta. Detalhes nos <a href="${SITE}/termos-de-uso" style="color:#888;">Termos de Uso</a>.
        </p>
      </div>
    </div>`;
}

const SAMPLE = { display_name: "Maria Silva", count: 48, month: "2026-12-01" };
if (process.argv.includes("--html")) {
  console.log(render(SAMPLE));
  process.exit(0);
}

const need = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", ...(SEND || TEST ? ["RESEND_API_KEY"] : [])];
for (const k of need) {
  if (!env[k]) {
    console.error(`Falta ${k} (use --env-file=.env).`);
    process.exit(1);
  }
}

const resend = SEND || TEST ? new Resend(env.RESEND_API_KEY) : null;
async function send(to, data, { test = false, key } = {}) {
  const { error } = await resend.emails.send(
    {
      from: env.RESEND_FROM_EMAIL || "Bite Menu <contato@bitemenu.com.br>",
      to,
      subject: test ? `[Teste] ${SUBJECT}` : SUBJECT,
      html: render(data),
    },
    key ? { idempotencyKey: key } : undefined,
  );
  if (error) throw new Error(error.message || JSON.stringify(error));
}

if (TEST) {
  await send(TEST, SAMPLE, { test: true });
  console.log(`Teste enviado para ${TEST}.`);
  process.exit(0);
}

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const read = async (label, query) => {
  const { data, error } = await query;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
};

// menos de 1000 linhas (corte do Supabase): só entram meses com 20+ pedidos
const usage = await read(
  "order_usage",
  db.from("order_usage").select("month, count, menus!inner(owner_id)").gte("count", NEAR).order("count", { ascending: false }),
);
const peak = new Map(); // dono -> maior mês
for (const u of usage) if (!peak.has(u.menus.owner_id)) peak.set(u.menus.owner_id, u);

const already = new Set((await read("free_limit_notices", db.from("free_limit_notices").select("profile_id"))).map((n) => n.profile_id));

const list = [];
const ids = [...peak.keys()];
for (let i = 0; i < ids.length; i += 100) {
  const profiles = await read(
    "profiles",
    db.from("profiles").select("id, email, display_name").eq("role", "free").not("email", "is", null).is("deletion_requested_at", null).in("id", ids.slice(i, i + 100)),
  );
  for (const p of profiles) if (!already.has(p.id)) list.push({ ...p, count: peak.get(p.id).count, month: peak.get(p.id).month });
}
list.sort((a, b) => b.count - a.count);

const over = list.filter((p) => p.count > LIMIT).length;
console.log(`Assunto: ${SUBJECT}\n${list.length} destinatários (${over} acima de ${LIMIT}, ${list.length - over} de ${NEAR} a ${LIMIT}); ${already.size} já avisados.`);
for (const p of list) console.log(`  ${p.email.padEnd(40)} ${String(p.count).padStart(4)} em ${monthName(p.month)}`);

if (!SEND) {
  console.log("\nDry-run: nada foi enviado. Use --test=<email> ou --send.");
  process.exit(0);
}

let sent = 0;
const failed = [];
for (const p of list) {
  try {
    await send(p.email, p, { key: `free-order-limit-${p.id}` });
    sent++;
    const { error } = await db.from("free_limit_notices").insert({ profile_id: p.id, audience: p.count > LIMIT ? "over" : "near" });
    if (error) failed.push(`${p.email}: enviado, mas não registrado (${error.message})`);
  } catch (err) {
    failed.push(`${p.email}: ${err.message}`);
  }
  await new Promise((r) => setTimeout(r, 600)); // limite de envio do Resend
}
console.log(`\n${sent} enviados, ${failed.length} problemas.`);
if (failed.length) console.log(failed.join("\n"));
