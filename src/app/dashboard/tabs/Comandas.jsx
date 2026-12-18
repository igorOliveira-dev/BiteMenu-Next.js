"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "react-qr-code";
import useMenu from "@/hooks/useMenu";
import useOwnerRole from "@/hooks/useOwnerRole";
import { supabase } from "@/lib/supabaseClient";
import { useAlert } from "@/providers/AlertProvider";
import { useConfirm } from "@/providers/ConfirmProvider";
import GenericModal from "@/components/GenericModal";
import Skeleton, { SkeletonList } from "@/components/Skeleton";
import { formatCurrency } from "@/lib/formatCurrency";
import { addonName } from "@/lib/stock";
import { getContrastTextColor, contrastRatio } from "@/utils/color";
import QrCodeModal from "./components/menu/QrCodeModal";
import UpdatePlanModal from "./components/UpdatePlanModal";
import { getTableLimitByRole } from "./Tables";
import PlanLockNotice, { BUSINESS_LIMIT_TEXT } from "@/app/dashboard/components/PlanLockNotice";
import { STAFF_PLAN_ROLES } from "@/lib/staff";
import {
  FaPlus,
  FaMinus,
  FaQrcode,
  FaTrash,
  FaPrint,
  FaSyncAlt,
  FaReceipt,
  FaMoneyBillWave,
  FaCreditCard,
  FaRegClock,
  FaCheck,
  FaPen,
} from "react-icons/fa";
import { FaPix } from "react-icons/fa6";

const PAYMENTS = [
  { value: "cash", label: "Dinheiro", Icon: FaMoneyBillWave },
  { value: "debit", label: "Débito", Icon: FaCreditCard },
  { value: "credit", label: "Crédito", Icon: FaCreditCard },
  { value: "pix", label: "PIX", Icon: FaPix },
];
const QTY_PRESETS = [10, 20, 30, 50];

const hhmm = (iso) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const itemTotal = (it) =>
  ((Number(it.price) || 0) + (it.additionals || []).reduce((s, a) => s + (Number(a.price) || 0), 0)) *
  (Number(it.qty) || 0);

// Comandas (tasks/comandas): cartão com QR que o cliente mostra na câmera para pedir ou ver a conta.
// Conta em aberto = pedidos da comanda com is_paid = false; fechar marca como pagos e libera a comanda.
const Comandas = ({ onOpenOrder }) => {
  const { menu } = useMenu();
  const ownerRole = useOwnerRole(menu?.owner_id);
  const customAlert = useAlert();
  const confirm = useConfirm();

  const [comandas, setComandas] = useState([]);
  const [open, setOpen] = useState({}); // comanda_id -> pedidos em aberto
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(10);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [qrComanda, setQrComanda] = useState(null);
  const [billComanda, setBillComanda] = useState(null);
  const [payment, setPayment] = useState("cash");
  const [closing, setClosing] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const printRef = useRef(null);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  const comandaUrl = (c) => `${baseUrl}/menu/${menu?.slug}?comanda=${c.id}`;

  const fetchAll = async () => {
    if (!menu?.id) return;
    const [{ data, error }, { data: orders }] = await Promise.all([
      supabase.from("comandas").select("*").eq("menu_id", menu.id).order("created_at", { ascending: true }),
      supabase
        .from("orders")
        .select("id, comanda_id, total, discount, items_list, created_at")
        .eq("menu_id", menu.id)
        .eq("is_paid", false)
        .not("comanda_id", "is", null)
        .order("created_at", { ascending: true }),
    ]);
    if (error) {
      // tabela ainda não criada (tasks/comandas/comandas.sql): esconde a seção
      console.error("Erro ao buscar comandas:", error);
      setComandas(null);
    } else setComandas(data || []);

    const byComanda = {};
    (orders || []).forEach((o) => (byComanda[o.comanda_id] ||= []).push(o));
    setOpen(byComanda);
    setLoading(false);
  };

  useEffect(() => {
    if (!menu?.id) return;
    setEnabled(!!menu.comandas_enabled);
    fetchAll();
  }, [menu?.id]);

  if (loading || comandas === null)
    return (
      <div className="p-4 sm:p-6 flex flex-col gap-4 max-w-[1024px]">
        <div className="space-y-2">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-3 w-full max-w-md" />
        </div>
        <SkeletonList count={4} className="h-[88px] rounded-xl" gap="grid grid-cols-2 gap-3 sm:grid-cols-4" />
      </div>
    );

  // comandas são do Business (mesma lista de planos dos logins da equipe)
  if (ownerRole && !STAFF_PLAN_ROLES.includes(ownerRole))
    return (
      <div className="p-4 sm:p-6 flex flex-col gap-4 max-w-[1024px]">
        <div className="flex flex-col gap-4">
          <h2 className="font-semibold">Comandas</h2>
          <PlanLockNotice
            plan="business"
            text="Comandas com QR Code: o cliente mostra a comanda para a câmera para pedir ou ver a conta, e você fecha cada conta separadamente no painel."
          />
        </div>
      </div>
    );

  const toggleEnabled = async () => {
    const next = !enabled;
    setEnabled(next);
    const { error } = await supabase.from("menus").update({ comandas_enabled: next }).eq("id", menu.id);
    if (error) {
      setEnabled(!next);
      customAlert("Erro ao salvar.", "error");
    }
  };

  const createComandas = async () => {
    const qty = Math.max(1, Math.min(100, Number(quantity) || 1));
    if (!ownerRole) return customAlert("Aguarde, carregando informações do seu plano...", "error");
    if (comandas.length + qty > getTableLimitByRole(ownerRole)) return setPlanModalOpen(true);

    // continua a numeração a partir da maior já criada
    const last = Math.max(0, ...comandas.map((c) => parseInt(c.label.replace(/\D/g, ""), 10) || 0));
    setSaving(true);
    const { error } = await supabase
      .from("comandas")
      .insert(Array.from({ length: qty }, (_, i) => ({ menu_id: menu.id, label: `Comanda ${last + i + 1}` })));
    setSaving(false);
    if (error) {
      console.error("Erro ao criar comandas:", error);
      return customAlert("Erro ao criar comandas.", "error");
    }
    customAlert(`${qty} comanda(s) criada(s)!`, "success");
    setIsCreateOpen(false);
    fetchAll();
  };

  const deleteComanda = async (c) => {
    if (open[c.id]?.length) return customAlert("Feche a conta antes de remover a comanda.", "error");
    if (!(await confirm(`Remover "${c.label}"? O QR Code impresso dela deixa de funcionar.`))) return;
    const { error } = await supabase.from("comandas").delete().eq("id", c.id);
    if (error) return customAlert("Erro ao remover comanda.", "error");
    setComandas((prev) => prev.filter((x) => x.id !== c.id));
  };

  const closeComanda = async () => {
    const ids = (open[billComanda.id] || []).map((o) => o.id);
    if (!(await confirm(`Fechar a ${billComanda.label}? Os pedidos ficam como pagos e a comanda fica livre.`))) return;
    setClosing(true);
    const { error } = await supabase.from("orders").update({ is_paid: true, payment_method: payment }).in("id", ids);
    setClosing(false);
    if (error) {
      console.error("Erro ao fechar comanda:", error);
      return customAlert("Erro ao fechar comanda.", "error");
    }
    customAlert(`${billComanda.label} fechada!`, "success");
    setBillComanda(null);
    fetchAll();
  };

  // Arte da comanda com a identidade do cardápio: faixa na cor dos detalhes com logo e nome,
  // fundo na cor do cardápio. O QR fica sempre preto no branco (leitura confiável na câmera).
  const accent = menu?.details_color || "#e11d48";
  const bg = menu?.background_color || "#ffffff";
  const bgText = getContrastTextColor(bg);
  // número na cor dos detalhes só se ela aparecer bem sobre o fundo
  const numberColor = contrastRatio(accent, bg) >= 3 ? accent : bgText;

  // abre uma janela só com as comandas (QR já renderizado como SVG), espera o logo carregar e imprime
  const printAll = () => {
    const w = window.open("", "_blank");
    if (!w) return customAlert("Permita pop-ups para imprimir.", "error");
    w.document.write(`<html><head><style>
      *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
      body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;margin:0}
      @page{margin:8mm}
      .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}
      .card{border-radius:14px;overflow:hidden;background:${bg};color:${bgText};text-align:center;
        break-inside:avoid;border:1px solid rgba(0,0,0,.15)}
      .head{background:${accent};color:${getContrastTextColor(accent)};padding:10px 8px;display:flex;
        align-items:center;justify-content:center;gap:8px;min-height:52px}
      .logo{width:36px;height:36px;border-radius:50%;object-fit:cover;background:#fff;border:2px solid #fff;flex-shrink:0}
      .name{font-weight:700;font-size:14px;line-height:1.15;overflow:hidden;display:-webkit-box;
        -webkit-line-clamp:2;-webkit-box-orient:vertical}
      .lbl{font-size:10px;letter-spacing:3px;text-transform:uppercase;margin-top:10px;opacity:.75}
      .num{font-size:34px;font-weight:800;line-height:1;color:${numberColor};margin:2px 0 8px}
      .qr{background:#fff;border-radius:10px;padding:8px;display:inline-block;line-height:0}
      .qr svg{width:120px;height:120px}
      .foot{font-size:9.5px;padding:8px 10px 10px;opacity:.8;line-height:1.3}
    </style></head><body>${printRef.current.innerHTML}</body></html>`);
    w.document.close();
    w.document.title = `Comandas - ${menu.title}`;
    const imgs = [...w.document.images].map((img) =>
      img.complete ? null : new Promise((r) => (img.onload = img.onerror = r)),
    );
    Promise.all(imgs).then(() => setTimeout(() => w.print(), 100));
  };

  const lastNumber = Math.max(0, ...comandas.map((c) => parseInt(c.label.replace(/\D/g, ""), 10) || 0));
  const qty = Math.max(1, Math.min(100, Number(quantity) || 1));
  const limit = ownerRole ? getTableLimitByRole(ownerRole) : Infinity;
  const sorted = [...comandas].sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { numeric: true }));
  const billOrders = billComanda ? open[billComanda.id] || [] : [];
  const billTotal = billOrders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const billDiscount = billOrders.reduce((s, o) => s + (Number(o.discount) || 0), 0);
  const billItemsCount = billOrders.reduce(
    (s, o) => s + (o.items_list || []).reduce((n, it) => n + (Number(it.qty) || 0), 0),
    0,
  );

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-4 max-w-[1024px]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Comandas</h2>
          <p className="text-xs color-gray mt-1">
            Imprima uma comanda com QR Code para cada cliente. Com as comandas ligadas, o pedido feito na mesa só é
            enviado depois que o cliente mostra a comanda para a câmera, e vai para a conta dela. O cliente também vê a
            conta pela comanda. Você fecha a conta aqui.
          </p>
        </div>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="cursor-pointer shrink-0 px-3 py-2 bg-azul hover:opacity-90 text-white font-semibold rounded-full transition flex items-center gap-2 text-sm"
        >
          <FaPlus /> Comandas
        </button>
      </div>

      <label className="flex items-center gap-3 cursor-pointer rounded-xl border border-translucid bg-[var(--low-translucid)] p-3">
        <input type="checkbox" checked={enabled} onChange={toggleEnabled} className="w-5 h-5 accent-[var(--azul)]" />
        <span className="text-sm">
          <strong>Usar comandas</strong>
          <span className="block text-xs color-gray">
            Pedidos pelo QR Code da mesa (ou tablet) exigem ler a comanda. Desligado, a mesa funciona como antes.
          </span>
        </span>
      </label>

      {comandas.length > 0 && (
        <div className="flex gap-2">
          <button
            onClick={printAll}
            className="cursor-pointer px-3 py-2 bg-translucid rounded-xl border border-translucid flex items-center gap-2 text-sm"
          >
            <FaPrint /> Imprimir todas
          </button>
          <button
            onClick={fetchAll}
            className="cursor-pointer px-3 py-2 bg-translucid rounded-xl border border-translucid flex items-center gap-2 text-sm"
          >
            <FaSyncAlt /> Atualizar contas
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {sorted.map((c) => {
          const orders = open[c.id] || [];
          const total = orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
          return (
            <div
              key={c.id}
              className={`rounded-xl border p-3 flex flex-col gap-2 ${
                orders.length ? "border-green-500/60 bg-green-500/10" : "border-translucid bg-[var(--low-translucid)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium truncate">{c.label}</span>
                <span className="text-xs color-gray">{orders.length ? "Em consumo" : "Livre"}</span>
              </div>
              {orders.length > 0 && <strong>{formatCurrency(total, menu?.currency)}</strong>}
              <div className="flex items-center gap-2">
                {orders.length > 0 && (
                  <button
                    onClick={() => setBillComanda(c)}
                    className="cursor-pointer flex-1 p-2 bg-verde text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1"
                  >
                    <FaReceipt /> Conta
                  </button>
                )}
                <button
                  onClick={() => setQrComanda(c)}
                  className="cursor-pointer p-2 bg-translucid rounded-xl border border-translucid"
                  aria-label="Ver QR Code"
                >
                  <FaQrcode />
                </button>
                <button
                  onClick={() => deleteComanda(c)}
                  className="cursor-pointer p-2 bg-translucid color-gray hover:text-brand-red rounded-xl border border-translucid"
                  aria-label="Remover comanda"
                >
                  <FaTrash />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* fonte da impressão: fica escondida, printAll copia o HTML */}
      <div ref={printRef} className="hidden">
        <div className="grid">
          {sorted.map((c) => (
            <div key={c.id} className="card">
              <div className="head">
                {menu?.logo_url && <img className="logo" src={menu.logo_url} alt="" />}
                <span className="name">{menu?.title}</span>
              </div>
              <div className="lbl">Comanda</div>
              {/* "Comanda 12" vira "12" em destaque; nome sem número aparece inteiro */}
              <div className="num">{c.label.replace(/^comanda\s*/i, "") || c.label}</div>
              <div className="qr">
                <QRCode value={comandaUrl(c)} size={120} />
              </div>
              <div className="foot">Mostre esta comanda para a câmera para fazer o pedido ou ver sua conta</div>
            </div>
          ))}
        </div>
      </div>

      {isCreateOpen && (
        <GenericModal title="Criar comandas" onClose={() => setIsCreateOpen(false)} wfull size="md">
          <div className="flex flex-col gap-5">
            <p className="text-sm color-gray -mt-2">
              Cada comanda ganha um QR Code próprio. Depois é só imprimir, recortar e entregar ao cliente na chegada.
            </p>

            <div className="rounded-2xl border border-translucid bg-[var(--low-translucid)] p-4 flex flex-col items-center gap-3">
              <span className="text-xs uppercase tracking-widest color-gray">Quantidade</span>
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setQuantity(Math.max(1, qty - 1))}
                  className="cursor-pointer w-11 h-11 rounded-full border border-translucid bg-translucid flex items-center justify-center hover:opacity-80 transition"
                  aria-label="Diminuir"
                >
                  <FaMinus />
                </button>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-24 text-center text-4xl font-bold bg-transparent outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                  aria-label="Quantidade de comandas"
                />
                <button
                  onClick={() => setQuantity(Math.min(100, qty + 1))}
                  className="cursor-pointer w-11 h-11 rounded-full border border-translucid bg-translucid flex items-center justify-center hover:opacity-80 transition"
                  aria-label="Aumentar"
                >
                  <FaPlus />
                </button>
              </div>
              <div className="flex gap-2 flex-wrap justify-center">
                {QTY_PRESETS.map((n) => (
                  <button
                    key={n}
                    onClick={() => setQuantity(n)}
                    className={`cursor-pointer px-3 py-1 rounded-full text-sm border transition ${
                      qty === n ? "bg-azul text-white border-transparent" : "border-translucid hover:bg-translucid"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between">
                <span className="color-gray">Numeração</span>
                <strong>
                  {qty === 1 ? `Comanda ${lastNumber + 1}` : `Comanda ${lastNumber + 1} até ${lastNumber + qty}`}
                </strong>
              </div>
              {limit !== Infinity && (
                <div className="flex flex-col gap-1">
                  <div className="flex justify-between">
                    <span className="color-gray">Uso do plano</span>
                    <span className={comandas.length + qty > limit ? "text-brand-red font-semibold" : ""}>
                      {comandas.length + qty} de {limit}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-translucid overflow-hidden">
                    <div
                      className={`h-full rounded-full ${comandas.length + qty > limit ? "bg-red-500" : "bg-azul"}`}
                      style={{ width: `${Math.min(100, ((comandas.length + qty) / limit) * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={createComandas}
              disabled={saving}
              className="cursor-pointer py-3 bg-verde hover:opacity-90 disabled:opacity-60 text-white font-semibold rounded-full transition"
            >
              {saving ? "Criando..." : qty === 1 ? "Criar 1 comanda" : `Criar ${qty} comandas`}
            </button>
          </div>
        </GenericModal>
      )}

      {billComanda && (
        <GenericModal title={`Conta da ${billComanda.label}`} onClose={() => setBillComanda(null)} wfull size="lg">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2 text-xs -mt-2">
              <span className="rounded-full px-2.5 py-1 bg-green-500/15 text-green-600 font-semibold">Em consumo</span>
              {billOrders[0] && (
                <span className="rounded-full px-2.5 py-1 bg-translucid flex items-center gap-1">
                  <FaRegClock /> Aberta às {hhmm(billOrders[0].created_at)}
                </span>
              )}
              <span className="rounded-full px-2.5 py-1 bg-translucid">
                {billOrders.length} {billOrders.length === 1 ? "pedido" : "pedidos"} · {billItemsCount}{" "}
                {billItemsCount === 1 ? "item" : "itens"}
              </span>
            </div>

            <div className="flex flex-col gap-3 max-h-[45vh] overflow-y-auto pr-1">
              {billOrders.map((o, idx) => (
                <div key={o.id} className="rounded-2xl border border-translucid overflow-hidden">
                  <div className="flex justify-between items-center px-3 py-2 bg-[var(--low-translucid)] text-xs color-gray">
                    <span>
                      Pedido {idx + 1} · {hhmm(o.created_at)}
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="font-semibold">{formatCurrency(o.total, menu?.currency)}</span>
                      {/* abre o pedido na aba Pedidos; ao salvar lá, a conta reflete (lê os pedidos de novo ao voltar) */}
                      <button
                        type="button"
                        onClick={() => onOpenOrder?.(o.id)}
                        className="cursor-pointer flex items-center gap-1 hover:opacity-80"
                        aria-label={`Editar pedido ${idx + 1}`}
                      >
                        <FaPen /> Editar
                      </button>
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--translucid)]">
                    {(o.items_list || []).map((it, i) => (
                      <div key={i} className="flex items-start gap-3 px-3 py-2 text-sm">
                        <span className="shrink-0 min-w-7 h-6 px-1.5 rounded-md bg-translucid flex items-center justify-center text-xs font-bold">
                          {it.qty}x
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium">{it.name}</p>
                          {(it.additionals || []).length > 0 && (
                            <p className="text-xs color-gray">+ {it.additionals.map(addonName).join(", ")}</p>
                          )}
                          {it.note && <p className="text-xs color-gray italic">Obs: {it.note}</p>}
                        </div>
                        <span className="shrink-0 tabular-nums">{formatCurrency(itemTotal(it), menu?.currency)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-2xl bg-[var(--low-translucid)] border border-translucid p-4 flex flex-col gap-1">
              {billDiscount > 0 && (
                <div className="flex justify-between text-sm color-gray">
                  <span>Descontos</span>
                  <span>-{formatCurrency(billDiscount, menu?.currency)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline">
                <span className="font-semibold">Total a pagar</span>
                <span className="text-2xl font-bold tabular-nums">{formatCurrency(billTotal, menu?.currency)}</span>
              </div>
            </div>

            <div>
              <span className="text-xs uppercase tracking-widest color-gray block mb-2">Forma de pagamento</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PAYMENTS.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    onClick={() => setPayment(value)}
                    className={`cursor-pointer relative rounded-xl border p-3 flex flex-col items-center gap-1.5 text-sm transition ${
                      payment === value
                        ? "border-azul bg-azul/10 font-semibold"
                        : "border-translucid hover:bg-translucid"
                    }`}
                    aria-pressed={payment === value}
                  >
                    {payment === value && <FaCheck className="absolute top-2 right-2 text-xs text-azul" />}
                    <Icon className="text-lg" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={closeComanda}
              disabled={closing}
              className="cursor-pointer py-3 bg-verde hover:opacity-90 disabled:opacity-60 text-white font-semibold rounded-full transition"
            >
              {closing ? "Fechando..." : `Receber ${formatCurrency(billTotal, menu?.currency)} e fechar comanda`}
            </button>
          </div>
        </GenericModal>
      )}

      <QrCodeModal
        isOpen={Boolean(qrComanda)}
        onClose={() => setQrComanda(null)}
        url={qrComanda ? comandaUrl(qrComanda) : ""}
        externalUrl={qrComanda ? `https://external.bitemenu.com.br/menu/${menu.slug}?comanda=${qrComanda.id}` : ""}
        filename={`comanda-${qrComanda?.label || ""}`}
        title={qrComanda?.label}
        onToast={customAlert}
      />

      {planModalOpen && (
        <UpdatePlanModal
          onClose={() => setPlanModalOpen(false)}
          title="Você atingiu o limite de comandas"
          text={BUSINESS_LIMIT_TEXT}
          ctaText="Falar com o suporte"
          onCta={() => (window.location.href = "/support")}
        />
      )}
    </div>
  );
};

export default Comandas;
