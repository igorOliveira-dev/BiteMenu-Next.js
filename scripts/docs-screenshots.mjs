// Gera as imagens dos guias do /docs em public/docs-img/, navegando no site com contas de exemplo.
//   DOCS_OWNER_EMAIL=... DOCS_CUSTOMER_EMAIL=... DOCS_PASSWORD=... npm run docs:screenshots
//   npm run docs:screenshots -- --only pedidos,cel-carrinho      (só algumas imagens)
// Opcional: DOCS_BASE_URL (padrão produção), DOCS_MENU_SLUG (padrão lanchoneteexemplo).
// Precisa do Google Chrome instalado (usa o playwright-core com channel "chrome").
// A conta do estabelecimento precisa ter um cardápio com itens, pedidos e mesas. As telas de recursos
// pagos (marcadas com plan) só saem certas se a conta tiver esse plano; com plano menor, elas são puladas.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = process.env.DOCS_BASE_URL || "https://www.bitemenu.com.br";
const SLUG = process.env.DOCS_MENU_SLUG || "lanchoneteexemplo";
const OWNER = process.env.DOCS_OWNER_EMAIL;
const CUSTOMER = process.env.DOCS_CUSTOMER_EMAIL;
const PASSWORD = process.env.DOCS_PASSWORD;
const OUT = "public/docs-img/";
const onlyArg = process.argv.find((a, i) => process.argv[i - 1] === "--only") || process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const ONLY = onlyArg ? new Set(onlyArg.split(",")) : null;

const W = (p, ms = 1200) => p.waitForTimeout(ms);
const dash = async (p, tab = "") => {
  await p.goto(`${BASE}/dashboard${tab ? `?tab=${tab}` : ""}`, { waitUntil: "networkidle" });
  await W(p, 3500);
  // os guias falam até o Business: esconde o grupo Ferramentas do menu (só Enterprise)
  await p.evaluate(() => {
    document.querySelector("nextjs-portal")?.remove(); // selo do next dev, quando DOCS_BASE_URL é local
    document.querySelectorAll("button").forEach((b) => {
      if (["ferramentas", "landing page", "links", "atendente ia", "layout personalizado"].includes(b.innerText.trim().toLowerCase())) b.style.display = "none";
    });
  });
};
const configSection = async (p, id) => {
  await dash(p, "configMenu");
  const s = p.locator(`section#${id}`);
  if (!(await s.isVisible())) return false;
  await s.locator("button[aria-expanded]").first().click();
  await W(p, 900);
  await s.scrollIntoViewIfNeeded();
  return s;
};
// botão ⋮ do card do item (o último botão do card)
const itemMenu = (p, name) => p.getByText(name, { exact: true }).first().locator("xpath=ancestor::div[.//button][1]").locator("button").last();
const openItem = async (p, name) => {
  await dash(p);
  await itemMenu(p, name).click();
  await W(p, 600);
  await p.getByText("Editar item").first().click();
  await W(p, 1000);
};
const menuPage = async (p) => {
  await p.goto(`${BASE}/menu/${SLUG}`, { waitUntil: "networkidle" });
  await W(p, 2500);
};
const addToCart = async (p, names) => {
  for (const n of names) {
    await p.getByText(n).first().click();
    await W(p, 900);
    await p.getByRole("button", { name: /ao carrinho/ }).click();
    await W(p, 900);
  }
  await W(p, 2500);
};
const toCheckout = async (p) => {
  await addToCart(p, ["X-Burger Clássico", "Batata Frita"]);
  await p.getByText("Carrinho", { exact: true }).last().click();
  await W(p);
};

// who: owner | customer | public; mobile: tela de celular; shot: função que prepara a tela.
// Retornar um locator tira print só daquele elemento; retornar false pula a imagem.
const SHOTS = {
  cadastro: { who: "public", shot: (p) => p.goto(`${BASE}/register`, { waitUntil: "networkidle" }) },
  "painel-cardapio": { who: "owner", shot: (p) => dash(p) },
  "criar-categoria": {
    who: "owner",
    shot: async (p) => {
      await dash(p);
      await p.getByRole("button", { name: "+ Categoria" }).click();
      await W(p, 800);
    },
  },
  "ordenar-itens": {
    who: "owner",
    shot: async (p) => {
      await dash(p);
      await p.getByRole("button", { name: "Ordenar itens" }).click();
      await W(p, 1000);
    },
  },
  "criar-item": { who: "owner", shot: (p) => openItem(p, "X-Burger Clássico") },
  "grupos-de-opcoes": {
    who: "owner",
    shot: async (p) => {
      await openItem(p, "X-Burger Clássico");
      await p.getByRole("button", { name: /Grupos de opções/ }).click();
      await W(p, 800);
    },
  },
  "configurar-grupo": {
    who: "owner",
    shot: async (p) => {
      await openItem(p, "X-Burger Clássico");
      await p.getByRole("button", { name: /Grupos de opções/ }).click();
      await W(p, 800);
      await p.getByPlaceholder(/Nome do grupo/).first().locator("xpath=..").locator("button").last().click();
      await W(p, 500);
      await p.getByText("Configurar obrigatoriedade").first().click();
      await W(p, 800);
    },
  },
  variacao: {
    who: "owner",
    shot: async (p) => {
      await openItem(p, "Smash Duplo Cheddar");
      await p.getByRole("button", { name: /^Variação/ }).first().click();
      await W(p, 800);
    },
  },
  "item-acoes": {
    who: "owner",
    shot: async (p) => {
      await dash(p);
      await itemMenu(p, "X-Burger Clássico").click();
      await W(p, 600);
    },
  },
  "config-basico": { who: "owner", shot: (p) => configSection(p, "basico") },
  "config-servicos": { who: "owner", shot: (p) => configSection(p, "servicos") },
  // chat e conta obrigatória: a conta de exemplo precisa das opções ativadas e de um pedido feito com conta, com conversa
  "config-atendimento": { who: "owner", shot: (p) => configSection(p, "atendimento") },
  chat: {
    who: "owner",
    shot: async (p) => {
      await dash(p, "chat");
      const c = p.locator("main li button").first();
      if (!(await c.count())) return false;
      await c.click();
      await W(p, 1500);
    },
  },
  "chat-pedido": {
    who: "owner",
    shot: async (p) => {
      await dash(p, "orders");
      const b = p.getByRole("button", { name: /^Conversar sobre o pedido/ }).first();
      if (!(await b.count())) return false;
      await b.click();
      await W(p, 1500);
    },
  },
  "config-pagamentos": { who: "owner", shot: (p) => configSection(p, "pagamentos") },
  "config-aparencia": { who: "owner", shot: (p) => configSection(p, "aparencia") },
  "config-horarios": { who: "owner", shot: (p) => configSection(p, "horarios") },
  "abertura-loja": {
    who: "owner",
    shot: async (p) => {
      await dash(p);
      await p.getByText(/^Loja (aberta|fechada)$/).first().click();
      await W(p, 1000);
    },
  },
  compartilhar: {
    who: "owner",
    shot: async (p) => {
      await dash(p);
      await p.getByRole("button", { name: /Opções de compartilhamento/ }).click();
      await W(p, 1200);
    },
  },
  pedidos: { who: "owner", shot: (p) => dash(p, "orders") },
  "pedido-detalhes": {
    who: "owner",
    shot: async (p) => {
      await dash(p, "orders");
      await p.getByRole("button", { name: "Ver detalhes" }).first().click();
      await W(p, 1000);
    },
  },
  "configurar-pedidos": {
    who: "owner",
    shot: async (p) => {
      await dash(p, "orders");
      await p.getByText("Configurar pedidos").first().click();
      await W(p, 900);
    },
  },
  imprimir: {
    who: "owner",
    plan: "pro",
    shot: async (p) => {
      await dash(p, "orders");
      await p.getByRole("button", { name: "Imprimir" }).first().click();
      await W(p, 1000);
    },
  },
  vendas: { who: "owner", shot: (p) => dash(p, "sales") },
  mesas: { who: "owner", shot: (p) => dash(p, "tables") },
  "dashboard-vendas": {
    who: "owner",
    plan: "pro",
    shot: async (p) => {
      await dash(p, "salesDashboard");
      // Insights com IA é só do Enterprise
      await p.evaluate(() => {
        const t = [...document.querySelectorAll("main *")].find((e) => !e.children.length && e.textContent.trim() === "Insights com IA");
        const card = t?.closest("[class*='rounded']")?.parentElement?.closest("[class*='rounded']") || t?.closest("[class*='rounded']");
        if (card) card.style.display = "none";
      });
    },
  },
  "mensagem-whatsapp": { who: "owner", plan: "business", shot: (p) => dash(p, "whatsappMessage") },
  equipe: { who: "owner", plan: "business", shot: (p) => dash(p, "team") },
  estoque: { who: "owner", plan: "business", shot: (p) => dash(p, "stock") },
  comandas: {
    who: "owner",
    plan: "business",
    shot: async (p) => {
      await dash(p, "tables");
      await p.locator("button[aria-pressed]", { hasText: "Comandas" }).first().click();
      await W(p, 2000);
    },
  },
  ...Object.fromEntries(
    [
      ["combos", "Combos", "plus"],
      ["cupons", "Cupons", "pro"],
      ["fidelidade", "Fidelidade", "pro"],
    ].map(([name, label, plan]) => [
      name,
      {
        who: "owner",
        plan,
        shot: async (p) => {
          await dash(p);
          await p.getByRole("button", { name: label, exact: true }).first().click();
          await W(p, 1000);
        },
      },
    ]),
  ),
  planos: {
    who: "owner",
    shot: async (p) => {
      await p.goto(`${BASE}/dashboard/pricing`, { waitUntil: "networkidle" });
      await W(p, 2500);
    },
  },
  conta: {
    who: "owner",
    shot: async (p) => {
      await dash(p, "account");
      // não expõe o e-mail da conta de exemplo
      await p.evaluate(() =>
        document.querySelectorAll("main *").forEach((e) => {
          if (!e.children.length && /@/.test(e.textContent)) e.textContent = "contato@ferroebrasa.com.br";
        }),
      );
    },
  },

  "cel-cardapio": { who: "public", mobile: true, shot: menuPage },
  "cel-chat": {
    who: "customer",
    mobile: true,
    shot: async (p) => {
      await p.goto(`${BASE}/conta?aba=pedidos`, { waitUntil: "networkidle" });
      await W(p, 3000);
      const b = p.getByRole("button", { name: /^Conversar sobre o pedido/ }).first();
      if (!(await b.count())) return false;
      await b.click();
      await W(p, 1500);
    },
  },
  "cel-item": {
    who: "public",
    mobile: true,
    shot: async (p) => {
      await menuPage(p);
      await p.getByText("Burger da Casa com Fritas").first().click();
      await W(p, 900);
    },
  },
  "cel-item-opcoes": {
    who: "public",
    mobile: true,
    shot: async (p) => {
      await menuPage(p);
      await p.getByText("X-Burger Clássico").first().click();
      await W(p, 900);
      await p.getByRole("button", { name: /Bacon/ }).click();
      await p.locator("textarea").first().fill("Sem tomate, por favor");
    },
  },
  "cel-carrinho": {
    who: "public",
    mobile: true,
    shot: async (p) => {
      await menuPage(p);
      await toCheckout(p);
    },
  },
  "cel-servico": {
    who: "public",
    mobile: true,
    shot: async (p) => {
      await menuPage(p);
      await toCheckout(p);
      await p.getByRole("button", { name: /Continuar compra/ }).click();
      await W(p);
    },
  },
  "cel-dados": {
    who: "public",
    mobile: true,
    shot: async (p) => {
      await menuPage(p);
      await toCheckout(p);
      await p.getByRole("button", { name: /Continuar compra/ }).click();
      await W(p);
      await p.getByRole("button", { name: "Retirada" }).click();
      await W(p);
      await p.getByPlaceholder("Nome").fill("Maria Souza");
      await p.locator("input[type=tel]").fill("");
      await p.locator("input[type=tel]").type("11987654321");
      await p.getByText("Crédito", { exact: true }).last().click();
    },
  },
  // envia um pedido de verdade para a conta do estabelecimento (fica na aba Pedidos dela)
  "cel-whatsapp": {
    who: "customer",
    mobile: true,
    shot: async (p) => {
      await SHOTS["cel-dados"].shot(p);
      await p.getByRole("button", { name: "Confirmar" }).click();
      await W(p, 4000);
    },
  },
  "cadastro-cliente": {
    who: "public",
    mobile: true,
    shot: async (p) => {
      await p.goto(`${BASE}/register`, { waitUntil: "networkidle" });
      await W(p, 1500);
      const tab = p.getByText(/Sou cliente|Cliente/).first();
      if (await tab.count()) await tab.click();
    },
  },
  "cel-conta-cliente": {
    who: "customer",
    mobile: true,
    shot: async (p) => {
      await p.goto(`${BASE}/conta`, { waitUntil: "networkidle" });
      await W(p, 3000);
    },
  },
  "cel-descobrir": {
    who: "public",
    mobile: true,
    shot: async (p) => {
      await p.goto(`${BASE}/descobrir`, { waitUntil: "networkidle" });
      await W(p, 3500);
    },
  },
};

async function login(ctx, email) {
  const p = await ctx.newPage();
  await p.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await p.getByPlaceholder(/Seu email/).fill(email);
  await p.getByPlaceholder("Sua senha").fill(PASSWORD);
  await p.keyboard.press("Enter");
  await W(p, 5000);
  await p.close();
}

const names = Object.keys(SHOTS).filter((n) => !ONLY || ONLY.has(n));
const needs = new Set(names.map((n) => SHOTS[n].who));
if ((needs.has("owner") && !OWNER) || (needs.has("customer") && !CUSTOMER) || ((needs.has("owner") || needs.has("customer")) && !PASSWORD)) {
  console.error("Defina DOCS_OWNER_EMAIL, DOCS_CUSTOMER_EMAIL e DOCS_PASSWORD (contas de exemplo, nunca uma conta real).");
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const contexts = {};
async function contextFor(who, mobile) {
  // contas logadas são reaproveitadas; visitante começa limpo (sem carrinho das capturas anteriores)
  const key = `${who}-${mobile ? "m" : "d"}`;
  if (contexts[key]) return contexts[key];
  const ctx = await browser.newContext(
    mobile
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  );
  // sem banner de cookies, avisos de novidade nem a pesquisa "como conheceu"
  await ctx.addInitScript(() => {
    localStorage.setItem("cookie-consent", "denied");
    localStorage.setItem("bite_menu_address_update_notice", "off");
    localStorage.setItem("bite_menu_pix_online_notice", "off");
    localStorage.setItem("bite_menu_acquisition_modal_state", JSON.stringify({ accessCount: 0, dismissCount: 999 }));
  });
  if (who === "owner") await login(ctx, OWNER);
  if (who === "customer") await login(ctx, CUSTOMER);
  return (contexts[key] = ctx);
}

let failed = 0;
for (const name of names) {
  const { who, mobile, plan, shot } = SHOTS[name];
  const ctx = await contextFor(who, mobile);
  const p = await ctx.newPage();
  try {
    const target = await shot(p);
    await W(p, 800);
    if (target === false) {
      console.log(`- ${name}: tela não encontrada, pulei`);
    } else if (plan && (await p.getByText(/Disponível a partir do plano|Melhore seu plano para/).count())) {
      console.log(`- ${name}: precisa do plano ${plan} na conta de exemplo, pulei`);
    } else {
      const path = `${OUT}${name}.png`;
      if (target && typeof target.screenshot === "function") {
        // botão flutuante do Bite Menu IA cobre o canto das seções
        await p.evaluate(() =>
          document.querySelectorAll("body *").forEach((e) => {
            if (getComputedStyle(e).position === "fixed" && e.innerText?.trim() === "Bite Menu IA") e.style.display = "none";
          }),
        );
        await target.screenshot({ path });
      }
      else await p.screenshot({ path });
      console.log(`✓ ${name}`);
    }
  } catch (err) {
    failed++;
    console.log(`✗ ${name}: ${err.message.split("\n")[0]}`);
  }
  await p.close();
  if (who === "public") await ctx.close(), delete contexts[`${who}-${mobile ? "m" : "d"}`];
}
await browser.close();
process.exit(failed ? 1 : 0);
