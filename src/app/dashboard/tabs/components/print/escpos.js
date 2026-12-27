// Impressão em impressoras térmicas Bluetooth (as mini de celular) sem passar
// pela janela de impressão do navegador: monta o cupom em texto ESC/POS e manda
// direto pro aparelho (Web Bluetooth) ou pelo app RawBT (Android).
import { formatCurrency } from "@/lib/formatCurrency";
import { addonName } from "@/lib/stock";
import { paymentLabels, serviceLabels } from "./PrintDocumentButton";

const ESC = "\x1b";
const GS = "\x1d";
const INIT = `${ESC}@`;
const CENTER = `${ESC}a\x01`;
const LEFT = `${ESC}a\x00`;
const BOLD = `${ESC}E\x01`;
const NOBOLD = `${ESC}E\x00`;
const BIG = `${GS}!\x11`;
const NORMAL = `${GS}!\x00`;

// ponytail: tira acentos e símbolos fora do ASCII — cada mini impressora usa
// uma tabela de caracteres diferente, ASCII puro sai igual em todas.
const clean = (s) =>
  String(s ?? "")
    .replace(/€/g, "EUR")
    .replace(/£/g, "GBP")
    .replace(/¥/g, "JPY")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7E\n]/g, " ");

/** Cupom em texto ESC/POS (só ASCII + comandos), no mesmo layout da impressão com cabeçalho. */
export function buildEscPos(doc, { mode = "full", cols = 32, currency, menuName, receiptTitle = "PEDIDO", order }) {
  const money = (v) => formatCurrency(v, currency);
  const txt = (s) => `${clean(s)}\n`;
  const row = (l, r) => {
    l = clean(l);
    r = clean(r);
    const gap = cols - l.length - r.length;
    return gap > 0 ? `${l}${" ".repeat(gap)}${r}\n` : `${l}\n${r.padStart(cols)}\n`;
  };
  const line = `${"-".repeat(cols)}\n`;

  const serviceText = [serviceLabels[doc.service], doc.tableLabel].filter(Boolean).join(" - ");
  const totalItens = doc.itemsList.reduce((acc, it) => acc + (Number(it.qty) || 0), 0);
  const shortId = `#${doc.id?.slice(0, 6)}`;
  const hasNumber = doc.orderNumber != null;
  const title = { full: receiptTitle, kitchen: "COZINHA", counter: "COMANDA" }[mode];

  let out = INIT + CENTER + BOLD + txt(title) + NOBOLD;
  out += BIG + txt(hasNumber ? `No ${doc.orderNumber}` : shortId) + NORMAL;
  out += txt(new Date(doc.createdAt).toLocaleString("pt-BR"));
  if (hasNumber) out += txt(`ID ${shortId}`);
  const banner = mode === "kitchen" ? serviceText.toUpperCase() : mode === "counter" ? doc.costumerName : null;
  if (banner) out += BOLD + BIG + txt(banner) + NORMAL + NOBOLD;
  out += LEFT + line;

  const item = (it, { price, loudNote } = {}) => {
    const adds = it.additionals || [];
    const label = `${it.qty}x ${it.name}`;
    let s = BOLD;
    if (price) {
      const unit = (Number(it.price) || 0) + adds.reduce((sa, a) => sa + (Number(a.price) || 0), 0);
      s += row(label, money(unit * (Number(it.qty) || 0)));
    } else s += txt(label);
    s += NOBOLD;
    adds.forEach((a) => (s += txt(`  + ${addonName(a)}`)));
    if (it.note) s += loudNote ? BOLD + txt(`  OBS: ${it.note.toUpperCase()}`) + NOBOLD : txt(`  Obs: ${it.note}`);
    return s;
  };
  const total = BOLD + row("TOTAL", money(doc.total)) + NOBOLD;

  const sections = {
    full: {
      cliente:
        (menuName ? txt(menuName) : "") +
        txt(`Cliente: ${doc.costumerName || ""}`) +
        txt(`Telefone: ${doc.costumerPhone || ""}`) +
        txt(`Servico: ${serviceText}`),
      endereco:
        doc.service === "delivery" &&
        (doc.address || doc.neighborhood) &&
        BOLD +
          txt("ENDERECO DE ENTREGA") +
          NOBOLD +
          (doc.address ? txt(doc.address) : "") +
          (doc.neighborhood ? txt(`Bairro: ${doc.neighborhood}`) : ""),
      itens: doc.itemsList.map((it) => item(it, { price: true })).join(""),
      valores:
        row("Itens", totalItens) +
        row("Pagamento", paymentLabels[doc.paymentMethod] || "-") +
        row("Subtotal", money(doc.subtotal)) +
        (doc.discount > 0 ? row("Desconto", `-${money(doc.discount)}`) : "") +
        (doc.service === "delivery" ? row("Entrega", money(doc.deliveryFee)) : "") +
        total +
        (doc.changeFor ? row("Troco para", money(doc.changeFor)) : "") +
        (doc.changeDue ? BOLD + row("Levar de troco", money(doc.changeDue)) + NOBOLD : "") +
        (doc.netTotal != null ? row("Liquido", money(doc.netTotal)) : ""),
    },
    kitchen: {
      cliente:
        (menuName || doc.costumerName) &&
        (menuName ? txt(menuName) : "") + (doc.costumerName ? txt(`Cliente: ${doc.costumerName}`) : ""),
      itens: doc.itemsList.map((it) => item(it, { loudNote: true }) + line).join("") + row("Total de itens", totalItens),
    },
    counter: {
      cliente: (menuName ? txt(menuName) : "") + txt(`Servico: ${serviceText}`),
      itens: doc.itemsList.map((it) => item(it)).join(""),
      valores: row("Itens", totalItens) + total,
    },
  }[mode];

  out += order
    .filter((id) => sections[id])
    .map((id) => sections[id])
    .join(line);

  // avança o papel pra destacar; corte só nas que têm guilhotina (as mini ignoram)
  return `${out}${ESC}d\x04${GS}V\x42\x00`;
}

// ---- Web Bluetooth (Chrome no Android/PC; não funciona no iPhone) ----

// serviços BLE usados pelas mini impressoras térmicas mais comuns
const PRINTER_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
];
// 20 bytes cabe em qualquer conexão BLE (MTU mínimo); mais lento, mas não falha
const CHUNK = 20;

// impressora escolhida fica na memória enquanto o painel estiver aberto,
// assim a impressão automática reaproveita sem pedir de novo
let device = null;
let characteristic = null;

export const hasBluetoothPrinter = () => !!device;
export const hasWebBluetooth = () => typeof navigator !== "undefined" && !!navigator.bluetooth;

async function connect() {
  const server = await device.gatt.connect();
  for (const service of await server.getPrimaryServices()) {
    for (const c of await service.getCharacteristics()) {
      if (c.properties.write || c.properties.writeWithoutResponse) return c;
    }
  }
  throw new Error("Essa impressora não aceitou a conexão. Tente pelo app RawBT.");
}

/** Precisa vir de um clique na primeira vez (o navegador abre a lista de aparelhos). */
export async function printBluetooth(text) {
  if (!hasWebBluetooth())
    throw new Error("Este navegador não tem Bluetooth. Use o Chrome no Android ou no computador, ou o app RawBT.");
  try {
    if (!device) {
      device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: PRINTER_SERVICES });
      characteristic = null;
    }
    if (!characteristic || !device.gatt.connected) characteristic = await connect();

    const bytes = Uint8Array.from(text, (ch) => ch.charCodeAt(0));
    for (let i = 0; i < bytes.length; i += CHUNK) {
      const part = bytes.slice(i, i + CHUNK);
      if (characteristic.properties.write) await characteristic.writeValueWithResponse(part);
      else {
        await characteristic.writeValueWithoutResponse(part);
        await new Promise((r) => setTimeout(r, 20)); // sem confirmação: dá folga pro buffer
      }
    }
  } catch (err) {
    // falhou: na próxima tentativa pergunta a impressora de novo
    device = null;
    characteristic = null;
    throw err;
  }
}

// ---- RawBT: app Android que fala com impressoras Bluetooth clássicas (SPP) ----
// Se o app não estiver instalado, o Android abre a Play Store.
export function printRawBT(text) {
  window.location.href = `intent:base64,${btoa(text)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}

// ---- Prévia: lê o mesmo texto ESC/POS e devolve linhas com estilo, pra
// mostrar na tela exatamente o que vai pra impressora ----
export function parseEscPos(text) {
  const lines = [];
  let parts = [];
  let align = "left";
  let bold = false;
  let big = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ESC || ch === GS) {
      const cmd = text[i + 1];
      const arg = text.charCodeAt(i + 2);
      if (ch === ESC && cmd === "@") i += 1;
      else if (ch === GS && cmd === "V") i += 3; // corte: 4 bytes
      else {
        if (ch === ESC && cmd === "a") align = arg === 1 ? "center" : "left";
        if (ch === ESC && cmd === "E") bold = arg === 1;
        if (ch === GS && cmd === "!") big = arg !== 0;
        i += 2; // demais comandos: 3 bytes (avanço de papel é ignorado)
      }
    } else if (ch === "\n") {
      lines.push({ align, parts });
      parts = [];
    } else {
      const last = parts[parts.length - 1];
      if (last && last.bold === bold && last.big === big) last.text += ch;
      else parts.push({ text: ch, bold, big });
    }
  }
  if (parts.length) lines.push({ align, parts });
  return lines;
}
