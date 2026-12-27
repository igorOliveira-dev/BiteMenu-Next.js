"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { FaPrint } from "react-icons/fa";
import GenericModal from "@/components/GenericModal";
import { formatCurrency } from "@/lib/formatCurrency";
import Select from "@/components/Select";
import { addonName } from "@/lib/stock";
import { useAlert } from "@/providers/AlertProvider";
import { buildEscPos, parseEscPos, hasBluetoothPrinter, hasWebBluetooth, printBluetooth, printRawBT } from "./escpos";

export const paymentLabels = {
  pix: "Pix",
  pix_online: "Pix online (pago)",
  debit: "Débito",
  credit: "Crédito",
  cash: "Dinheiro",
  comanda: "Na comanda (paga no fechamento)",
  stripe: "Stripe",
};

export const serviceLabels = {
  delivery: "Entrega",
  pickup: "Retirada",
  dinein: "No local",
  faceToFace: "Atendimento presencial",
};

// ---- Normalizadores: transformam order/sale num formato comum ----

const computeItemsSubtotal = (itemsList = []) =>
  itemsList.reduce((acc, it) => {
    const qty = Number(it.qty) || 0;
    const unit = Number(it.price) || 0;
    const addsUnit = (it.additionals || []).reduce(
      (sa, a) => sa + (Number(a.price) || 0),
      0,
    );
    return acc + (unit + addsUnit) * qty;
  }, 0);

export function normalizeOrderForPrint(order, { deliveryFeeOnSales } = {}) {
  if (!order) return null;
  const subtotal = computeItemsSubtotal(order.items_list);
  const deliveryFee =
    order.service === "delivery" ? Number(order.delivery_fee) || 0 : 0;
  const discount = Math.min(Number(order.discount) || 0, subtotal);
  const total = subtotal - discount + deliveryFee;
  const changeFor =
    order.payment_method === "cash" && order.change_requested
      ? Number(order.change_for_amount) || 0
      : 0;

  return {
    id: order.id,
    orderNumber: order.order_number ?? null,
    createdAt: order.created_at,
    costumerName: order.costumer_name,
    costumerPhone: order.costumer_phone,
    neighborhood: order.neighborhood,
    address: order.address,
    paymentMethod: order.payment_method,
    service: order.service,
    tableLabel: order.table_label || null,
    itemsList: order.items_list || [],
    subtotal,
    discount,
    deliveryFee,
    total,
    // troco: "para quanto" e quanto levar (null se o pedido editado passou do valor)
    changeFor: changeFor || null,
    changeDue: changeFor > total ? Math.round((changeFor - total) * 100) / 100 : null,
    netTotal: null,
  };
}

export function normalizeSaleForPrint(sale) {
  if (!sale) return null;
  const subtotal = computeItemsSubtotal(sale.items_list);
  const deliveryFee = Number(sale.delivery_fee) || 0;
  const total =
    sale.total != null ? Number(sale.total) : subtotal + deliveryFee;
  // vendas não guardam o desconto: a diferença para o total é o desconto aplicado
  const discount = Math.max(0, Math.round((subtotal + deliveryFee - total) * 100) / 100);

  return {
    id: sale.id,
    createdAt: sale.created_at,
    costumerName: sale.costumer_name,
    costumerPhone: sale.costumer_phone,
    neighborhood: sale.neighborhood,
    address: sale.address,
    paymentMethod: sale.payment_method,
    service: sale.service,
    itemsList: sale.items_list || [],
    subtotal,
    discount,
    deliveryFee,
    total,
    netTotal: sale.net_total != null ? Number(sale.net_total) : null,
  };
}

const defaultModeDescriptions = {
  full: {
    label: "Completo",
    title: "Completo",
    desc: "Via administrativa para conferência e entrega. Exibe todas as informações, incluindo cliente, pagamento, itens e valores.",
  },
  kitchen: {
    label: "Via da cozinha",
    title: "Via da cozinha",
    desc: "Utilizada para preparo. Exibe apenas os itens solicitados, opções e observações, sem dados do cliente ou valores.",
  },
  counter: {
    label: "Comanda de balcão",
    title: "Comanda de balcão",
    desc: "Utilizada para identificação e retirada. Exibe número, cliente, itens e valor total, ocultando dados de contato e pagamento.",
  },
};

// Cabeçalho comum aos 3 modos: logo, título, número em destaque e id curto.
// Vendas não guardam order_number: o id curto vira o destaque.
function PrintHeader({ title, document }) {
  const shortId = `#${document.id?.slice(0, 6)}`;
  const hasNumber = document.orderNumber != null;

  return (
    <div className="print-header">
      <img src="/LogoTipo-sem-fundo.png" alt="Bite Menu" />
      <div className="print-header-info">
        <h1>{title}</h1>
        <p>{new Date(document.createdAt).toLocaleString("pt-BR")}</p>
        {hasNumber && <p>ID {shortId}</p>}
      </div>
      <div className="print-number">
        <span>{hasNumber ? "Nº" : "ID"}</span>
        <strong>{hasNumber ? document.orderNumber : shortId}</strong>
      </div>
    </div>
  );
}

const PRINT_STYLE_KEY = "bitemenu-print-style";
const PAPER_SIZE_KEY = "bitemenu-print-paper";
const paperSizes = ["paper-80mm", "paper-58mm", "paper-a4"];
const PRINT_ORDER_KEY = "bitemenu-print-order";
// como imprimir: janela do navegador, Bluetooth direto ou app RawBT
const PRINT_METHOD_KEY = "bitemenu-print-method";
const printMethods = {
  browser: { label: "Navegador (padrão)", desc: "Abre a janela de impressão do navegador. Funciona com impressoras USB, de rede ou já instaladas no aparelho." },
  bluetooth: { label: "Impressora Bluetooth", desc: "Envia direto para mini impressoras térmicas Bluetooth, sem a janela do navegador. Funciona no Chrome (Android ou computador); no iPhone não." },
  rawbt: { label: "App RawBT (Android)", desc: "Para impressoras Bluetooth que não conectam pelo navegador. Instale o app RawBT, pareie a impressora nele e imprima por aqui." },
};
// impressão automática de pedidos novos: opção por aparelho (só o PC da impressora)
export const AUTO_PRINT_KEY = "bitemenu-auto-print-orders";
export const PRINT_PLAN_ROLES = ["pro", "business", "enterprise", "admin", "designer"];

// blocos reordenáveis da impressão (estilo com cabeçalho). Cabeçalho e
// destaque continuam sempre no topo.
export const PRINT_SECTIONS = [
  { id: "cliente", label: "Cliente e serviço" },
  { id: "endereco", label: "Endereço de entrega" },
  { id: "itens", label: "Itens do pedido" },
  { id: "valores", label: "Pagamento e valores" },
];
const defaultPrintOrder = PRINT_SECTIONS.map((s) => s.id);

export function loadPrintOrder() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PRINT_ORDER_KEY));
    if (
      Array.isArray(saved) &&
      saved.length === defaultPrintOrder.length &&
      defaultPrintOrder.every((id) => saved.includes(id))
    )
      return saved;
  } catch {}
  return defaultPrintOrder;
}

export function savePrintOrder(order) {
  try {
    window.localStorage.setItem(PRINT_ORDER_KEY, JSON.stringify(order));
  } catch {}
}

// linha "rótulo .... valor"
function PrintRow({ label, value, className = "" }) {
  return (
    <div className={`print-row ${className}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

/**
 * Botão + modal de opções + layout oculto de impressão, tudo autocontido.
 * Reutilizável para pedidos (orders) e vendas (sales) — basta passar o
 * `document` já normalizado por normalizeOrderForPrint/normalizeSaleForPrint.
 */
export default function PrintDocumentButton({
  document,
  currency,
  menuName,
  canPrint,
  canCustomizeOrder = false, // ordem dos blocos personalizada (plano Business)
  onDenied,
  triggerClassName,
  triggerLabel = null, // se null, mostra só o ícone
  fileNamePrefix = "documento",
  receiptTitle = "PEDIDO", // cabeçalho impresso no modo "full"
  modeDescriptions = defaultModeDescriptions,
  autoPrint = false, // imprime direto no mount, sem botão/modal (impressão automática)
  onAutoPrinted,
}) {
  // autoPrint só monta no cliente: lê as preferências já no primeiro render
  const saved = (key) => {
    try {
      return autoPrint ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  };
  const [modalOpen, setModalOpen] = useState(false);
  const [printMode, setPrintMode] = useState("full");
  const [paperSize, setPaperSize] = useState(() => {
    const p = saved(PAPER_SIZE_KEY);
    return paperSizes.includes(p) ? p : "paper-80mm";
  });
  // estilo antigo (sem cabeçalho), lembrado neste navegador
  const [classicStyle, setClassicStyle] = useState(
    () => saved(PRINT_STYLE_KEY) === "classic",
  );
  const [printOrder, setPrintOrder] = useState(() =>
    autoPrint && canCustomizeOrder ? loadPrintOrder() : defaultPrintOrder,
  );
  const [printMethod, setPrintMethod] = useState(() => {
    const m = saved(PRINT_METHOD_KEY);
    return printMethods[m] ? m : "browser";
  });
  const customAlert = useAlert();
  const printRef = useRef(null);

  useEffect(() => {
    try {
      setClassicStyle(
        window.localStorage.getItem(PRINT_STYLE_KEY) === "classic",
      );
      const savedPaper = window.localStorage.getItem(PAPER_SIZE_KEY);
      if (paperSizes.includes(savedPaper)) setPaperSize(savedPaper);
      const savedMethod = window.localStorage.getItem(PRINT_METHOD_KEY);
      if (printMethods[savedMethod]) setPrintMethod(savedMethod);
    } catch {}
  }, []);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${fileNamePrefix}-${document?.costumerName || "cliente"}`,
    pageStyle: `
@page {
  size: ${paperSize === "paper-58mm" ? "58mm auto" : paperSize === "paper-80mm" ? "80mm auto" : "A4 portrait"};
  margin: 5mm;
}
`,
    onAfterPrint: onAutoPrinted,
    onPrintError: onAutoPrinted,
  });

  const escPosText = (mode) =>
    buildEscPos(document, {
      mode,
      cols: paperSize === "paper-58mm" ? 32 : 48,
      currency,
      menuName,
      receiptTitle,
      order: printOrder,
    });

  useEffect(() => {
    if (!autoPrint) return;
    // Bluetooth só imprime sozinho se a impressora já foi conectada num clique
    // nesta sessão; senão cai na janela do navegador como antes
    if (printMethod === "bluetooth" && hasBluetoothPrinter())
      printBluetooth(escPosText("full")).then(onAutoPrinted, () => handlePrint());
    else handlePrint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!document) return null;

  // o label da mesa já vem com o prefixo escolhido pelo dono (ex.: "Mesa 5")
  const serviceText = [serviceLabels[document.service], document.tableLabel]
    .filter(Boolean)
    .join(" · ");

  const totalItens = (document.itemsList || []).reduce(
    (acc, item) => acc + (Number(item.qty) || 0),
    0,
  );

  // vendas não guardam order_number: mostram só o id curto (estilo clássico)
  const shortId = `#${document.id?.slice(0, 6)}`;
  const numberLabel =
    document.orderNumber != null
      ? `${document.orderNumber} (${shortId})`
      : shortId;

  // renderiza os blocos na ordem escolhida, com divisória entre eles
  const renderSections = (sections) =>
    printOrder
      .filter((id) => sections[id])
      .map((id, i) => (
        <Fragment key={id}>
          {i > 0 && <hr />}
          {sections[id]}
        </Fragment>
      ));

  const handleConfirmPrint = async () => {
    if (!canPrint) return onDenied?.();
    if (printMethod === "browser") {
      handlePrint();
      return setModalOpen(false);
    }
    try {
      if (printMethod === "rawbt") printRawBT(escPosText(printMode));
      else await printBluetooth(escPosText(printMode));
      setModalOpen(false);
    } catch (err) {
      // NotFoundError = fechou a lista de aparelhos sem escolher
      if (err?.name !== "NotFoundError")
        customAlert(err?.message || "Não foi possível imprimir pelo Bluetooth.", "error");
    }
  };

  const handleToggleClassicStyle = (value) => {
    setClassicStyle(value);
    try {
      window.localStorage.setItem(PRINT_STYLE_KEY, value ? "classic" : "new");
    } catch {}
  };

  return (
    <>
      {!autoPrint && (
        <button
          type="button"
          onClick={() => {
            setPrintOrder(
              canCustomizeOrder ? loadPrintOrder() : defaultPrintOrder,
            );
            setModalOpen(true);
          }}
          title="Imprimir"
          className={
            triggerClassName ||
            "flex cursor-pointer items-center justify-center gap-2 rounded-xl border bg-[var(--translucid)] border-translucid px-3 py-2 text-sm font-medium transition hover:opacity-80"
          }
        >
          <FaPrint />
          {triggerLabel ? (
            <span className="hidden xs:block">{triggerLabel}</span>
          ) : null}
        </button>
      )}

      {modalOpen ? (
        <GenericModal
          title="Imprimir"
          onClose={() => setModalOpen(false)}
          size="md"
        >
          <div className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Tipo da impressão
              </label>
              <Select
                aria-label="Tipo da impressão"
                value={printMode}
                onChange={setPrintMode}
                className="w-full rounded-xl border border-translucid bg-translucid p-3"
                options={["full", "kitchen", "counter"].map((m) => ({ value: m, label: modeDescriptions[m].label }))}
              />
            </div>

            <div className="rounded-xl border border-translucid bg-translucid p-3 text-sm">
              <p className="mb-1 font-medium">
                {modeDescriptions[printMode].title}
              </p>
              <p className="color-gray">{modeDescriptions[printMode].desc}</p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Formato do papel
              </label>
              <Select
                aria-label="Formato do papel"
                value={paperSize}
                onChange={(v) => {
                  setPaperSize(v);
                  try {
                    window.localStorage.setItem(PAPER_SIZE_KEY, v);
                  } catch {}
                }}
                className="w-full rounded-xl border border-translucid bg-translucid p-3"
                options={[
                  { value: "paper-80mm", label: "Bobina 80mm" },
                  { value: "paper-58mm", label: "Bobina 58mm" },
                  { value: "paper-a4", label: "Folha A4" },
                ]}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Impressora
              </label>
              <Select
                aria-label="Impressora"
                value={printMethod}
                onChange={(v) => {
                  setPrintMethod(v);
                  try {
                    window.localStorage.setItem(PRINT_METHOD_KEY, v);
                  } catch {}
                }}
                className="w-full rounded-xl border border-translucid bg-translucid p-3"
                options={Object.entries(printMethods).map(([value, m]) => ({ value, label: m.label }))}
              />
              <p className="mt-2 text-xs color-gray">
                {printMethods[printMethod].desc}
                {printMethod === "bluetooth" && !hasWebBluetooth() && " Este navegador não tem Bluetooth."}
              </p>
            </div>

            {printMethod !== "browser" && (
              <details className="rounded-xl border border-translucid bg-translucid p-3 text-sm">
                <summary className="cursor-pointer font-medium">Prévia do cupom</summary>
                <div
                  className="mx-auto mt-3 overflow-x-auto bg-white p-3 font-mono text-[11px] leading-tight text-black shadow"
                  style={{ width: `calc(${paperSize === "paper-58mm" ? 32 : 48}ch + 1.5rem)` }}
                >
                  {parseEscPos(escPosText(printMode)).map((line, i) => (
                    <div key={i} className="min-h-[1.25em] whitespace-pre-wrap break-all" style={{ textAlign: line.align }}>
                      {line.parts.map((p, j) => (
                        <span key={j} style={{ fontWeight: p.bold ? 700 : 400, fontSize: p.big ? "2em" : undefined }}>
                          {p.text}
                        </span>
                      ))}
                    </div>
                  ))}
                </div>
              </details>
            )}

            {printMethod === "browser" && (
            <div>
              <label className="flex items-center gap-2">
                <span className="switch">
                  <input
                    type="checkbox"
                    checked={!classicStyle}
                    onChange={(e) =>
                      handleToggleClassicStyle(!e.target.checked)
                    }
                  />
                  <span className="slider"></span>
                </span>

                <span className="text-sm">Impressão com cabeçalho</span>
              </label>
            </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={handleConfirmPrint}
                className="w-full cursor-pointer rounded-full bg-verde py-2 text-white transition hover:opacity-90"
              >
                Imprimir
              </button>

              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-full cursor-pointer rounded-full border border-translucid bg-[var(--translucid)] py-2 transition hover:opacity-80"
              >
                Cancelar
              </button>
            </div>
          </div>
        </GenericModal>
      ) : null}

      <div style={{ position: "absolute", left: "-99999px", top: 0 }}>
        <div
          ref={printRef}
          className={`print-layout ${paperSize} ${classicStyle ? "print-classic" : ""}`}
        >
          {classicStyle && printMode === "full" && (
            <>
              <h1>{receiptTitle}</h1>
              <p>
                <strong>Nº:</strong> {numberLabel}
              </p>
              <p>{new Date(document.createdAt).toLocaleString("pt-BR")}</p>
              <hr />
              <p>
                <strong>Cliente:</strong> {document.costumerName}
              </p>
              <p>
                <strong>Telefone:</strong> {document.costumerPhone}
              </p>
              {document.neighborhood && (
                <p>
                  <strong>Bairro:</strong> {document.neighborhood}
                </p>
              )}
              {document.address && (
                <p>
                  <strong>Endereço:</strong> {document.address}
                </p>
              )}
              <p>
                <strong>Pagamento:</strong>{" "}
                {paymentLabels[document.paymentMethod]}
              </p>
              <p>
                <strong>Serviço:</strong> {serviceLabels[document.service]}
              </p>
              <hr />
              {document.itemsList.map((item, index) => (
                <div
                  key={index}
                  style={{ breakInside: "avoid", pageBreakInside: "avoid" }}
                >
                  <strong>
                    {item.qty}x {item.name}
                  </strong>
                  {(item.additionals || []).map((add, i) => (
                    <div key={i}>+ {addonName(add)}</div>
                  ))}
                  {item.note && <div>Obs: {item.note}</div>}
                </div>
              ))}
              <hr />
              <p>
                <strong>Itens:</strong> {totalItens}
              </p>
              <p>
                <strong>Subtotal:</strong>{" "}
                {formatCurrency(document.subtotal, currency)}
              </p>
              {document.discount > 0 && (
                <p>
                  <strong>Desconto:</strong> -
                  {formatCurrency(document.discount, currency)}
                </p>
              )}
              {document.service === "delivery" && (
                <p>
                  <strong>Entrega:</strong>{" "}
                  {formatCurrency(document.deliveryFee, currency)}
                </p>
              )}
              <hr />
              <p style={{ fontSize: "18px", fontWeight: "bold" }}>
                TOTAL: {formatCurrency(document.total, currency)}
              </p>
              {document.changeFor && (
                <p>
                  <strong>Troco para:</strong>{" "}
                  {formatCurrency(document.changeFor, currency)}
                </p>
              )}
              {document.changeDue && (
                <p>
                  <strong>Levar de troco:</strong>{" "}
                  {formatCurrency(document.changeDue, currency)}
                </p>
              )}
              {document.netTotal != null && (
                <p style={{ fontSize: "14px" }}>
                  Líquido: {formatCurrency(document.netTotal, currency)}
                </p>
              )}
            </>
          )}

          {classicStyle && printMode === "kitchen" && (
            <>
              <h1>COZINHA</h1>
              <p>
                <strong>Nº:</strong> {numberLabel}
              </p>
              <p>{new Date(document.createdAt).toLocaleString("pt-BR")}</p>
              <p>
                <strong>
                  {serviceLabels[document.service]?.toUpperCase()}
                </strong>
              </p>
              {document.costumerName && (
                <p>
                  <strong>Cliente:</strong> {document.costumerName}
                </p>
              )}
              <hr />
              {document.itemsList.map((item, index) => (
                <div
                  key={index}
                  style={{ breakInside: "avoid", pageBreakInside: "avoid" }}
                >
                  <h3>
                    {item.qty}x {item.name}
                  </h3>
                  {(item.additionals || []).map((add, i) => (
                    <div key={i}>+ {addonName(add)}</div>
                  ))}
                  {item.note && (
                    <div style={{ fontWeight: "bold" }}>
                      OBS: {item.note.toUpperCase()}
                    </div>
                  )}
                  <hr />
                </div>
              ))}
            </>
          )}

          {classicStyle && printMode === "counter" && (
            <>
              <h1>COMANDA</h1>
              <p>
                <strong>Nº:</strong> {numberLabel}
              </p>
              <p>{new Date(document.createdAt).toLocaleString("pt-BR")}</p>
              {document.costumerName && (
                <p>
                  <strong>Cliente:</strong> {document.costumerName}
                </p>
              )}
              <hr />
              {document.itemsList.map((item, index) => (
                <div
                  key={index}
                  style={{ breakInside: "avoid", pageBreakInside: "avoid" }}
                >
                  <strong>
                    {item.qty}x {item.name}
                  </strong>
                  {(item.additionals || []).map((add, i) => (
                    <div key={i}>+ {addonName(add)}</div>
                  ))}
                  {item.note && <div>Obs: {item.note}</div>}
                </div>
              ))}
              <hr />
              <p>
                <strong>Itens:</strong> {totalItens}
              </p>
              <p style={{ fontSize: "18px", fontWeight: "bold" }}>
                TOTAL: {formatCurrency(document.total, currency)}
              </p>
            </>
          )}

          {!classicStyle && printMode === "full" && (
            <>
              <PrintHeader title={receiptTitle} document={document} />
              {renderSections({
                cliente: (
                  <>
                    {menuName && <p>{menuName}</p>}
                    <p>
                      <strong>Cliente:</strong> {document.costumerName}
                    </p>
                    <p>
                      <strong>Telefone:</strong> {document.costumerPhone}
                    </p>
                    <p>
                      <strong>Serviço:</strong> {serviceText}
                    </p>
                  </>
                ),
                endereco: document.service === "delivery" &&
                  (document.address || document.neighborhood) && (
                    <div className="print-box">
                      <strong>ENDEREÇO DE ENTREGA</strong>
                      {document.address && <div>{document.address}</div>}
                      {document.neighborhood && (
                        <div>Bairro: {document.neighborhood}</div>
                      )}
                    </div>
                  ),
                itens: document.itemsList.map((item, index) => {
                  const adds = item.additionals || [];
                  const unit =
                    (Number(item.price) || 0) +
                    adds.reduce((sa, a) => sa + (Number(a.price) || 0), 0);
                  return (
                    <div key={index} className="print-item">
                      <PrintRow
                        label={
                          <strong>
                            {item.qty}x {item.name}
                          </strong>
                        }
                        value={formatCurrency(
                          unit * (Number(item.qty) || 0),
                          currency,
                        )}
                      />
                      {adds.map((add, i) => (
                        <div key={i} className="print-sub">
                          + {addonName(add)}
                        </div>
                      ))}
                      {item.note && (
                        <div className="print-sub">Obs: {item.note}</div>
                      )}
                    </div>
                  );
                }),
                valores: (
                  <>
                    <PrintRow label="Itens" value={totalItens} />
                    <PrintRow
                      label="Pagamento"
                      value={paymentLabels[document.paymentMethod] || "—"}
                    />
                    <PrintRow
                      label="Subtotal"
                      value={formatCurrency(document.subtotal, currency)}
                    />
                    {document.discount > 0 && (
                      <PrintRow
                        label="Desconto"
                        value={`-${formatCurrency(document.discount, currency)}`}
                      />
                    )}
                    {document.service === "delivery" && (
                      <PrintRow
                        label="Entrega"
                        value={formatCurrency(document.deliveryFee, currency)}
                      />
                    )}
                    <PrintRow
                      className="print-total"
                      label="TOTAL"
                      value={formatCurrency(document.total, currency)}
                    />
                    {document.changeFor && (
                      <PrintRow
                        label="Troco para"
                        value={formatCurrency(document.changeFor, currency)}
                      />
                    )}
                    {document.changeDue && (
                      <PrintRow
                        label={<strong>Levar de troco</strong>}
                        value={<strong>{formatCurrency(document.changeDue, currency)}</strong>}
                      />
                    )}
                    {document.netTotal != null && (
                      <PrintRow
                        label="Líquido"
                        value={formatCurrency(document.netTotal, currency)}
                      />
                    )}
                  </>
                ),
              })}
            </>
          )}

          {!classicStyle && printMode === "kitchen" && (
            <>
              <PrintHeader title="COZINHA" document={document} />
              {serviceText && (
                <div className="print-banner">{serviceText.toUpperCase()}</div>
              )}
              {renderSections({
                cliente: (menuName || document.costumerName) && (
                  <>
                    {menuName && <p>{menuName}</p>}
                    {document.costumerName && (
                      <p>
                        <strong>Cliente:</strong> {document.costumerName}
                      </p>
                    )}
                  </>
                ),
                itens: (
                  <>
                    {document.itemsList.map((item, index) => (
                      <div key={index} className="print-item">
                        <strong>
                          {item.qty}x {item.name}
                        </strong>
                        {(item.additionals || []).map((add, i) => (
                          <div key={i} className="print-sub">
                            + {addonName(add)}
                          </div>
                        ))}
                        {item.note && (
                          <div className="print-note">
                            OBS: {item.note.toUpperCase()}
                          </div>
                        )}
                        <hr />
                      </div>
                    ))}
                    <PrintRow label="Total de itens" value={totalItens} />
                  </>
                ),
              })}
            </>
          )}

          {!classicStyle && printMode === "counter" && (
            <>
              <PrintHeader title="COMANDA" document={document} />
              {document.costumerName && (
                <div className="print-banner">{document.costumerName}</div>
              )}
              {renderSections({
                cliente: (
                  <>
                    {menuName && <p>{menuName}</p>}
                    <p>
                      <strong>Serviço:</strong> {serviceText}
                    </p>
                  </>
                ),
                itens: document.itemsList.map((item, index) => (
                  <div key={index} className="print-item">
                    <strong>
                      {item.qty}x {item.name}
                    </strong>
                    {(item.additionals || []).map((add, i) => (
                      <div key={i} className="print-sub">
                        + {addonName(add)}
                      </div>
                    ))}
                    {item.note && (
                      <div className="print-sub">Obs: {item.note}</div>
                    )}
                  </div>
                )),
                valores: (
                  <>
                    <PrintRow label="Itens" value={totalItens} />
                    <PrintRow
                      className="print-total"
                      label="TOTAL"
                      value={formatCurrency(document.total, currency)}
                    />
                  </>
                ),
              })}
            </>
          )}
        </div>
      </div>
    </>
  );
}
