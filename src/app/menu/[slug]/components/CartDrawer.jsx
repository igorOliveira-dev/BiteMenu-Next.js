// src/components/components/CartDrawer.jsx
"use client";
import React, { Suspense, useEffect, useLayoutEffect, useState, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { fluid } from "@/lib/fluid";
import {
  FaChevronLeft,
  FaCopy,
  FaTimes,
  FaWhatsapp,
  FaSpinner,
  FaReceipt,
  FaMinus,
  FaPlus,
} from "react-icons/fa";
import MyOrdersModal from "./MyOrdersModal";
import ComandaBillModal from "./ComandaBillModal";
import QrScanner, { comandaIdFromQr } from "@/components/QrScanner";
import { STAFF_PLAN_ROLES } from "@/lib/staff";
import { useCartContext } from "@/contexts/CartContext";
import { refreshCart } from "@/lib/cartPrices";
import { useConfirm } from "@/providers/ConfirmProvider";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { supabase } from "@/lib/supabaseClient";
import { getStoreState } from "@/lib/queries/menus";
import { isAccountRequired } from "@/lib/chat";
import { formatCurrency } from "@/lib/formatCurrency";
import { useAlert } from "@/providers/AlertProvider";
import { useSearchParams, useRouter } from "next/navigation";
import { calculateComboDiscount } from "@/lib/comboDiscount";
import { applyCoupon } from "@/lib/couponDiscount";
import { STOCK_ROLES, stockPayload, addonName } from "@/lib/stock";
import { saveReceipt } from "@/lib/orderReceipts";
import useUser from "@/hooks/useUser";
import useLoyaltyCount from "@/hooks/useLoyaltyCount";
import { loyaltyDiscount } from "@/lib/loyalty";
import SignUpCta from "@/components/SignUpCta";
import { renderWhatsappMessage } from "@/lib/whatsappMessage";
import { getContrastTextColor } from "@/utils/color";
import AddressFields, {
  EMPTY_ADDRESS,
  formatAddress,
} from "@/components/AddressFields";
import { SCHEDULE_ROLES, formatScheduled, isWithinHours, nowLocalInput } from "@/lib/schedule";
import {
  currentPosition,
  distanceKm,
  feeForDistance,
  geocodeAddress,
} from "@/lib/deliveryRadius";

// randomUUID só existe em HTTPS/localhost (ex.: teste pelo IP da rede no celular); getRandomValues existe sempre
const newOrderId = () => {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // versão 4
  b[8] = (b[8] & 0x3f) | 0x80; // variante
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};

// Pedido com o id do cliente logado (histórico em /conta). Se o banco recusar só por causa dele (coluna ou policy de
// tasks/descobrir/orders-customer.sql ainda não aplicadas), grava sem ele: o pedido nunca se perde por causa do histórico.
async function insertOrder(payload, customerId) {
  if (customerId) {
    const res = await supabase
      .from("orders")
      .insert([{ ...payload, customer_id: customerId }]);
    if (!res.error || !["PGRST204", "42703", "42501"].includes(res.error.code))
      return res;
    console.warn("[pedido] gravando sem customer_id:", res.error.message);
  }
  return supabase.from("orders").insert([payload]);
}

// − [qtd] + de cada produto no carrinho, nas cores do cardápio (mesmo visual do − e + do modal do item).
// "−" em 1 tira o produto. O campo aceita digitar; vazio ou 0 ao sair do campo volta para a quantidade anterior
// (tirar o produto é só pelo "−", para não sumir sem querer).
const QTY_MAX = 99;
function QtyStepper({ qty, onChange, name, color, borderColor }) {
  const [text, setText] = useState(String(qty));
  useEffect(() => setText(String(qty)), [qty]);

  const btn = "cursor-pointer p-2 rounded-full border transition hover:opacity-70 disabled:opacity-30 disabled:cursor-default";
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => onChange(qty - 1)}
        aria-label={qty === 1 ? `Remover ${name}` : `Diminuir ${name}`}
        className={btn}
        style={{ color, borderColor }}
      >
        <FaMinus size={11} />
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={`Quantidade de ${name}`}
        value={text}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 2);
          setText(v);
          if (Number(v) > 0) onChange(Math.min(QTY_MAX, Number(v)));
        }}
        onBlur={() => setText(String(qty))}
        onFocus={(e) => e.target.select()}
        className="w-10 rounded-lg border bg-transparent py-1 text-center text-sm font-semibold outline-none"
        style={{ color, borderColor }}
      />
      <button
        type="button"
        onClick={() => onChange(Math.min(QTY_MAX, qty + 1))}
        disabled={qty >= QTY_MAX}
        aria-label={`Aumentar ${name}`}
        className={btn}
        style={{ color, borderColor }}
      >
        <FaPlus size={11} />
      </button>
    </div>
  );
}

// useSearchParams (mesa/balcão) exige Suspense na página cacheada por ISR;
// sem isso o /menu/[slug] estático quebra com erro 500
export default function CartDrawer(props) {
  return (
    <Suspense fallback={null}>
      <CartDrawerContent {...props} />
    </Suspense>
  );
}

function CartDrawerContent({
  menu,
  combos = [],
  open,
  onOpen,
  onClose,
  translucidToUse,
  grayToUse,
  foregroundToUse,
  bgColor,
  isOpen,
  ownerPhone,
  ownerRole,
  checkoutSignal = 0,
}) {
  const cart = useCartContext();
  const confirm = useConfirm();
  const customAlert = useAlert();
  const { user, profile, loading: userLoading } = useUser();
  const searchParams = useSearchParams(); // ← novo
  const router = useRouter(); // ← novo

  const [whatsappURL, setWhatsappURL] = useState(null);
  const [pixOnline, setPixOnline] = useState(null); // { chargeId, emv, qrCode, paid, expired }
  const [myOrdersOpen, setMyOrdersOpen] = useState(false);

  // ── Pedido de mesa (QR code) ──────────────────────────────────────────────
  const tableId = searchParams.get("mesa");
  const [tableInfo, setTableInfo] = useState(null);

  useEffect(() => {
    if (!tableId || !menu?.id) {
      setTableInfo(null);
      return;
    }

    supabase
      .from("tables")
      .select("id,label,active")
      .eq("id", tableId)
      .eq("menu_id", menu.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          console.error("Erro ao identificar mesa:", error);
          setTableInfo(null);
          return;
        }
        setTableInfo(data && data.active !== false ? data : null);
      });
  }, [tableId, menu?.id]);
  // ────────────────────────────────────────────────────────────────────────

  // ── Comanda (tasks/comandas) ─────────────────────────────────────────────
  // Com comandas ligadas, pedido de mesa só é enviado lendo a comanda na câmera e vai para a conta dela.
  // ?comanda=<id> (cliente leu o QR da comanda com o próprio celular): já fica vinculado, sem câmera.
  const comandaParam = searchParams.get("comanda");
  const [comandasEnabled, setComandasEnabled] = useState(false);
  const [comandaInfo, setComandaInfo] = useState(null); // só a da URL; a lida no tablet não fica salva
  const [scanKey, setScanKey] = useState(0);
  const [billOpen, setBillOpen] = useState(false);
  const [lastComandaLabel, setLastComandaLabel] = useState(null);

  const loadComanda = async (id) => {
    const res = await fetch(`/api/comandas?id=${encodeURIComponent(id)}&menu=${menu.id}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      customAlert(data.error || "Comanda não encontrada.", "error");
      return null;
    }
    return data;
  };

  useEffect(() => {
    if (!menu?.id || (!tableId && !comandaParam)) return;
    supabase
      .from("menus")
      .select("comandas_enabled")
      .eq("id", menu.id)
      .maybeSingle()
      .then(({ data }) => setComandasEnabled(!!data?.comandas_enabled));

    if (!comandaParam) return;
    loadComanda(comandaParam).then((data) => {
      if (!data) return;
      setComandaInfo({ id: data.id, label: data.label });
      // sem mesa na URL, a comanda faz o papel da mesa (pedido no local, sem telefone)
      if (!tableId) setTableInfo({ id: null, label: data.label, active: true });
    });
  }, [tableId, comandaParam, menu?.id]);
  // ────────────────────────────────────────────────────────────────────────

  // ── Pedido de balcão (botão "Novo pedido" do painel) ─────────────────────
  // ?balcao=1 só vale se a conta logada é a do dono ou de alguém da equipe deste cardápio:
  // nome/telefone opcionais e o pedido é gravado direto, sem WhatsApp
  const counterRequested = searchParams.get("balcao") === "1";
  const [counterMode, setCounterMode] = useState(false);
  // no balcão quem está logado é o dono/equipe: o pedido não é dele
  const customerId =
    !counterMode && profile?.account_type === "customer" ? profile.id : null;
  // comandas são do Business: dono que caiu de plano volta à mesa normal, mesmo com a opção ligada
  const comandaMode = comandasEnabled && STAFF_PLAN_ROLES.includes(ownerRole) && !!tableInfo && !counterMode;

  useEffect(() => {
    if (!counterRequested || !menu?.id) {
      setCounterMode(false);
      return;
    }

    let active = true;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      let linked = user.id === menu.owner_id;
      if (!linked) {
        const { data: staffMenuId } = await supabase.rpc("staff_menu_id");
        linked = staffMenuId === menu.id;
      }
      if (active) setCounterMode(linked);
    })();

    return () => {
      active = false;
    };
  }, [counterRequested, menu?.id, menu?.owner_id]);
  // ────────────────────────────────────────────────────────────────────────

  // pega apenas os items do menu atual
  const currentItems = cart.getItems(menu?.id);
  const currentTotalItems = cart.totalItems(menu?.id);
  const currentTotalPrice = cart.totalPrice(menu?.id);

  // ── Preço certo ──────────────────────────────────────────────────────────
  // O carrinho fica salvo no aparelho com o preço do dia em que o item entrou. Aqui ele é conferido com o banco:
  // ao abrir o carrinho e, obrigatoriamente, ao confirmar o pedido. Mudou: corrige o carrinho e avisa.
  // Retorna "ok", "changed" ou "error" (não deu para conferir).
  const checkPrices = async () => {
    const ids = [...new Set(currentItems.map((it) => it.id))];
    if (!ids.length) return "ok";
    let fresh;
    try {
      const res = await fetch("/api/orders/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuId: menu.id, ids }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      fresh = await res.json();
    } catch (err) {
      console.error("Erro ao conferir os preços do carrinho:", err);
      return "error";
    }

    const { changes } = refreshCart(currentItems, fresh);
    if (!changes.length) return "ok";
    cart.refresh(menu.id, fresh);
    const text = changes.map((c) =>
      c.removed
        ? `${c.name} não está mais disponível como você escolheu e saiu do carrinho`
        : `${c.name} mudou de ${formatCurrency(c.from, menu?.currency)} para ${formatCurrency(c.to, menu?.currency)}`,
    );
    customAlert(`O cardápio foi atualizado: ${text.join("; ")}. Confira o novo total.`, "info", { duration: 8000 });
    return "changed";
  };

  useEffect(() => {
    if (open && cart.raw.hydrated) checkPrices();
    // só ao abrir: rodar a cada mudança do carrinho repetiria a consulta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cart.raw.hydrated, menu?.id]);

  // Antes de enviar o pedido ou gerar o Pix. false = não envia: volta ao carrinho corrigido, ou tenta de novo.
  const pricesConfirmed = async () => {
    const result = await checkPrices();
    if (result === "changed") resetPurchase();
    if (result === "error") {
      customAlert("Não foi possível conferir os preços do pedido. Verifique sua conexão e tente de novo.", "error");
    }
    return result === "ok";
  };
  // ────────────────────────────────────────────────────────────────────────

  const categoryByItemId = useMemo(() => {
    const map = {};
    (menu?.categories || []).forEach((cat) => {
      (cat.menu_items || []).forEach((it) => {
        map[it.id] = cat.id;
      });
    });
    return map;
  }, [menu?.categories]);

  // mova esta linha para ANTES do useMemo do discountAmount
  const hasPlusPermissions = [
    "plus",
    "pro",
    "business",
    "enterprise",
    "admin",
    "designer",
  ].includes(ownerRole ?? "free");

  const { totalDiscount: comboDiscount } = useMemo(() => {
    if (!hasPlusPermissions) return { totalDiscount: 0 };
    return calculateComboDiscount({
      items: currentItems,
      combos,
      categoryByItemId,
    });
  }, [currentItems, combos, categoryByItemId, hasPlusPermissions]);

  const establishmentPhone = ownerPhone ?? null;

  const DURATION = 380; // = duration-[380ms] do painel e do fundo
  const MOUNT_DELAY = 20;

  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window === "undefined" ? false : window.innerWidth >= 640,
  );

  const timeoutRef = useRef(null);
  const mountTimeoutRef = useRef(null);
  const panelRef = useRef(null);
  const startYRef = useRef(0);
  const draggingRef = useRef(false);
  const dropdownRef = useRef(null);
  const [dragOffset, setDragOffset] = useState(0);
  const pendingModalOpenRef = useRef(false);

  const [purchaseStage, setPurchaseStage] = useState("services");

  const [selectedService, setSelectedService] = useState(null);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [costumerName, setCostumerName] = useState("");
  const [costumerAddressParts, setCostumerAddressParts] =
    useState(EMPTY_ADDRESS);
  const [costumerPhone, setCostumerPhone] = useState("");

  const [costumerNeighborhood, setCostumerNeighborhood] = useState("");
  const [rawDeliveryFee, setDeliveryFeeValue] = useState(0);

  // ── Cupom (só lojas Pro) ─────────────────────────────────────────────────
  // discountAmount e deliveryFeeValue já incluem o cupom, então totais, payload
  // do pedido usam os mesmos valores sem mudanças.
  // ponytail: valida só no navegador (o total do pedido já é calculado aqui);
  // se precisar de blindagem, recalcular o total no servidor.
  const canUseCoupon = ["pro", "business", "enterprise", "admin", "designer"].includes(
    ownerRole ?? "free",
  );
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState(null);

  // Carrinho esvaziou (compra concluída ou "Limpar") → o cupom não vai para a próxima compra
  const cartIsEmpty = (currentItems || []).length === 0;
  useEffect(() => {
    if (!cartIsEmpty) return;
    setCoupon(null);
    setCouponInput("");
  }, [cartIsEmpty]);
  const couponResult = applyCoupon({
    coupon: canUseCoupon ? coupon : null,
    subtotal: Math.max(0, currentTotalPrice - comboDiscount),
    isDelivery: selectedService === "delivery",
  });

  // ── Fidelidade: prêmio na compra seguinte às N compras (tasks/fidelidade/fidelidade-plan.md) ──
  // Item grátis (1 unidade do item escolhido, quando está no carrinho) ou desconto (% ou valor, mínimo opcional).
  // Entra em discountAmount como o cupom, então total, pedido, WhatsApp e Pix online seguem iguais.
  const loyalty = menu?.loyalty; // `locked` se o dono está abaixo do Pro (page.jsx): sem prêmio
  // Reconfere o pedido em aberto quando o carrinho esvazia (acabou de fazer um pedido).
  // ponytail: valida só no navegador, como o cupom
  const { state: loyaltyProgress, hasOpenOrder: loyaltyHasOpenOrder } = useLoyaltyCount(menu?.id, loyalty, cartIsEmpty);
  const loyaltyReady =
    !!customerId &&
    !loyalty?.locked &&
    (loyalty?.type === "discount" || loyalty?.type === "item") &&
    !!loyaltyProgress?.ready;
  const loyaltyCanUse = loyaltyReady && loyaltyHasOpenOrder === false;
  const loyaltyBase = Math.max(
    0,
    currentTotalPrice - comboDiscount - couponResult.discount,
  );
  const loyaltyDiscountValue = loyaltyCanUse
    ? loyaltyDiscount(loyalty, loyaltyBase, currentItems)
    : 0;
  // desconto com valor mínimo: barra contínua acima do cupom até chegar no mínimo
  const loyaltyMin =
    loyaltyCanUse && loyalty.type === "discount"
      ? Number(loyalty.min_order) || 0
      : 0;
  const loyaltyDiscountLabel =
    loyalty?.type === "discount"
      ? `${
          loyalty.discount_type === "fixed"
            ? formatCurrency(loyalty.discount_value, menu?.currency)
            : `${Number(loyalty.discount_value).toLocaleString("pt-BR")}%`
        } de desconto`
      : "";

  const discountAmount =
    comboDiscount + couponResult.discount + loyaltyDiscountValue;
  const deliveryFeeValue = couponResult.freeShipping ? 0 : rawDeliveryFee;
  const appliedCouponCode =
    couponResult.discount > 0 || couponResult.freeShipping ? coupon.code : null;

  const handleApplyCoupon = async () => {
    const code = couponInput.trim();
    if (!code) return;
    const { data, error } = await supabase.rpc("get_coupon", {
      p_menu_id: menu.id,
      p_code: code,
    });
    if (error || !data?.[0])
      return customAlert("Cupom inválido ou expirado.", "error");
    setCoupon(data[0]);
  };

  // Conta 1 uso no banco ao confirmar o pedido (a função só incrementa se ainda
  // há usos/validade). false = esgotou: tira o cupom para o cliente ver o novo total.
  // Erro de rede/RPC não bloqueia a venda.
  const consumeCoupon = async () => {
    if (!appliedCouponCode) return true;
    const { data, error } = await supabase.rpc("use_coupon", {
      p_menu_id: menu.id,
      p_code: appliedCouponCode,
    });
    if (error) {
      console.error("use_coupon error:", error);
      return true;
    }
    if (data) return true;
    setCoupon(null);
    setCouponInput("");
    customAlert(
      "Este cupom atingiu o limite de usos ou expirou. Confira o novo total.",
      "error",
    );
    return false;
  };

  // Valida e dá baixa no estoque (plano Business) ao confirmar, tudo ou nada.
  // Faltou algo: nada é baixado e o cliente ajusta o carrinho. Erro de rede/RPC não bloqueia a venda.
  const consumeStock = async () => {
    if (!STOCK_ROLES.includes(ownerRole)) return true;
    const { data, error } = await supabase.rpc("consume_stock", {
      p_menu_id: menu.id,
      p_items: stockPayload(currentItems),
    });
    if (error || typeof data?.ok !== "boolean") {
      console.error("consume_stock error:", error || data);
      return true;
    }
    if (data.ok) return true;
    customAlert(
      `Estoque insuficiente: ${data.missing.map((s) => `${s.name} (restam ${s.available})`).join(", ")}. Ajuste o carrinho.`,
      "error",
    );
    return false;
  };
  // ────────────────────────────────────────────────────────────────────────

  const [showWhatsappButtonOnPixStage, setShowWhatsappButtonOnPixStage] =
    useState(false);

  const [finalValue, setFinalValue] = useState(0);

  const [search, setSearch] = useState("");
  const [isOpenDropdown, setIsOpenDropdown] = useState(false);

  const [needsChange, setNeedsChange] = useState(null);
  const [changeForAmount, setChangeForAmount] = useState("");

  // delivery_zones é lazy-loaded ao abrir o carrinho (não vem mais na query principal)
  const [deliveryZones, setDeliveryZones] = useState([]);
  const filteredZones = deliveryZones.filter((zone) =>
    zone.name.toLowerCase().includes(search.toLowerCase()),
  );

  const canUseZones =
    menu?.delivery_fee_mode === "zones" &&
    hasPlusPermissions &&
    deliveryZones.length > 0;

  // taxa por raio: delivery_radius também é lazy-loaded; coordenadas do cliente vêm do endereço ou do GPS
  const [deliveryRadius, setDeliveryRadius] = useState(null);
  const [customerCoords, setCustomerCoords] = useState(null);
  const [radiusStatus, setRadiusStatus] = useState("");
  const canUseRadius =
    menu?.delivery_fee_mode === "radius" &&
    hasPlusPermissions &&
    deliveryRadius?.lat != null &&
    deliveryRadius?.tiers?.length > 0;
  const customerDistance =
    canUseRadius && customerCoords
      ? distanceKm(
          { lat: deliveryRadius.lat, lng: deliveryRadius.lng },
          customerCoords,
        )
      : null;
  const radiusFee =
    customerDistance != null
      ? feeForDistance(deliveryRadius.tiers, customerDistance)
      : null;

  const locateCustomer = async (fromAddress) => {
    setRadiusStatus("loading");
    const pos = fromAddress
      ? await geocodeAddress(costumerAddressParts)
      : await currentPosition();
    setRadiusStatus(pos ? "" : fromAddress ? "notFound" : "denied");
    setCustomerCoords(pos);
  };
  // com bairros de entrega, o bairro vem da zona escolhida
  const costumerAddress = formatAddress(
    canUseZones
      ? { ...costumerAddressParts, neighborhood: costumerNeighborhood }
      : costumerAddressParts,
  );

  const serviceOptions = [
    {
      id: "delivery",
      label:
        !canUseZones && !canUseRadius
          ? `Entrega ${normalizeMoney(menu.delivery_fee) > 0 ? `(${formatCurrency(normalizeMoney(menu.delivery_fee), menu?.currency)})` : ""}`
          : "Entrega",
    },
    { id: "pickup", label: "Retirada" },
    { id: "dinein", label: "Comer no local" },
    { id: "faceToFace", label: "Atendimento presencial" },
  ];

  const availableServiceOptions = serviceOptions.filter((option) =>
    (menu?.services || []).includes(option.id),
  );

  const paymentOptions = [
    { id: "cash", label: "Dinheiro" },
    { id: "debit", label: "Débito" },
    { id: "credit", label: "Crédito" },
    { id: "pix", label: "PIX" },
  ];

  // agendamento (Business): data/hora opcional, vazio = pedido para agora
  const [scheduledFor, setScheduledFor] = useState("");
  // config do dono, lazy fora da query principal (se a coluna faltar, fica desativado)
  const [scheduleCfg, setScheduleCfg] = useState({ mode: "off", min: 0 });
  useEffect(() => {
    if (!open || !menu?.id || !SCHEDULE_ROLES.includes(ownerRole)) return;
    supabase
      .from("menus")
      .select("schedule_mode, schedule_min_minutes")
      .eq("id", menu.id)
      .maybeSingle()
      .then(({ data }) => data && setScheduleCfg({ mode: data.schedule_mode || "off", min: data.schedule_min_minutes || 0 }));
  }, [open, menu?.id, ownerRole]);
  const canSchedule = SCHEDULE_ROLES.includes(ownerRole) && scheduleCfg.mode !== "off" && !tableInfo && !counterMode;
  const scheduleRequired = canSchedule && scheduleCfg.mode === "required";
  const scheduledIso = canSchedule && scheduledFor ? new Date(scheduledFor).toISOString() : null;
  const scheduleOutOfHours = !!scheduledIso && !isWithinHours(menu?.hours, menu?.timezone, scheduledIso);
  // Pix online (subconta ValidaPay): "pix_online" em menu.payments, exclusivo com o PIX com chave.
  // Só delivery e retirada; em mesa e balcão não é oferecido.
  const pixOnlineAvailable =
    (menu?.payments || []).includes("pix_online") &&
    ["pro", "business", "enterprise", "admin"].includes(ownerRole) && // ONLINE_PAYMENT_ROLES
    !tableInfo &&
    !counterMode;

  const availablePaymentsOptions = paymentOptions.filter((option) =>
    (menu?.payments || []).includes(option.id),
  );
  // pedido agendado: o Pix online (cobrança expira) vira PIX normal
  if (pixOnlineAvailable) {
    availablePaymentsOptions.push(
      scheduledIso ? { id: "pix", label: "PIX" } : { id: "pix_online", label: "PIX" },
    );
  }
  useEffect(() => {
    if (!pixOnlineAvailable) return;
    if (scheduledIso && selectedPayment === "pix_online") setSelectedPayment("pix");
    else if (!scheduledIso && selectedPayment === "pix") setSelectedPayment("pix_online");
  }, [scheduledIso, selectedPayment, pixOnlineAvailable]);

  function normalizeMoney(value) {
    const num = Number(String(value ?? "").replace(",", "."));
    return Number.isFinite(num) ? num : 0;
  }

  function normalizeText(value) {
    return String(value ?? "")
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function normalizeDeliveryZones(zones = []) {
    if (!Array.isArray(zones)) return [];

    return zones
      .map((zone, index) => ({
        id: zone?.id || `zone-${index}-${Math.random().toString(36).slice(2)}`,
        name: String(zone?.name ?? "").trim(),
        shipping_fee: normalizeMoney(zone?.shipping_fee),
      }))
      .filter((zone) => zone.name.length > 0);
  }

  function getSelectedDeliveryFee(
    menu,
    neighborhood,
    hasPlusPermissions,
    zones,
  ) {
    if (!menu) return 0;

    const canUseZones =
      menu.delivery_fee_mode === "zones" && hasPlusPermissions;

    if (canUseZones) {
      const normalizedNeighborhood = normalizeText(neighborhood);
      const matchedZone = (zones || []).find(
        (zone) => normalizeText(zone.name) === normalizedNeighborhood,
      );
      return matchedZone ? normalizeMoney(matchedZone.shipping_fee) : 0;
    }

    return normalizeMoney(menu.delivery_fee);
  }

  // Lazy load delivery_zones apenas quando o carrinho abre e o menu usa cobrança por zona
  useEffect(() => {
    if (!open) return;
    if (menu?.delivery_fee_mode !== "zones") return;
    if (!hasPlusPermissions) return;
    if (deliveryZones.length > 0) return;

    supabase
      .from("menus")
      .select("delivery_zones")
      .eq("id", menu.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.delivery_zones) {
          setDeliveryZones(normalizeDeliveryZones(data.delivery_zones));
        }
      });
  }, [
    open,
    menu?.id,
    menu?.delivery_fee_mode,
    hasPlusPermissions,
    deliveryZones.length,
  ]);

  useEffect(() => {
    if (
      !open ||
      menu?.delivery_fee_mode !== "radius" ||
      !hasPlusPermissions ||
      deliveryRadius
    )
      return;

    supabase
      .from("menus")
      .select("delivery_radius")
      .eq("id", menu.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data?.delivery_radius) setDeliveryRadius(data.delivery_radius);
      });
  }, [
    open,
    menu?.id,
    menu?.delivery_fee_mode,
    hasPlusPermissions,
    deliveryRadius,
  ]);

  // tempo médio de entrega: lazy-loaded fora da query principal, se a coluna faltar só não aparece
  const [deliveryTime, setDeliveryTime] = useState(null);
  useEffect(() => {
    if (!open || selectedService !== "delivery" || deliveryTime !== null) return;
    supabase
      .from("menus")
      .select("delivery_time")
      .eq("id", menu.id)
      .maybeSingle()
      .then(({ data }) => setDeliveryTime(data?.delivery_time || ""));
  }, [open, selectedService, menu?.id, deliveryTime]);

  // endereço mudou: a distância calculada não vale mais
  useEffect(() => {
    setCustomerCoords(null);
    setRadiusStatus("");
  }, [costumerAddressParts]);

  useEffect(() => {
    if (tableInfo) {
      setSelectedService("dinein");
      return;
    }

    if (availableServiceOptions.length === 1) {
      setSelectedService(availableServiceOptions[0].id);
    }
  }, [availableServiceOptions, tableInfo]);

  useEffect(() => {
    if (selectedService != null) {
      setPurchaseStage("costumerInfos");
    }
  }, [selectedService]);

  // ── Convite para criar conta (só visitante) ──────────────────────────────
  const showSignUpCta = !userLoading && !user;
  const signUpCtaColors = {
    text: foregroundToUse,
    muted: grayToUse,
    surface: translucidToUse,
    accent: menu?.details_color,
  };
  // volta para este cardápio (mantém ?mesa=); com ?finalizar= a compra reabre na mesma etapa
  const menuReturnPath = (service) => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("finalizar");
    if (service) params.set("finalizar", service);
    const qs = params.toString();
    return `/menu/${menu?.slug}${qs ? `?${qs}` : ""}`;
  };

  // Conta exigida pelo dono (Configurações > Atendimento ao cliente) e ninguém logado. Lido do banco porque o cardápio
  // é cacheado. Balcão (dono/equipe logados) e comanda (tablet compartilhado da mesa) ficam de fora.
  // ponytail: valida só no navegador, como cupom e fidelidade
  const needsAccount = async () => {
    if (counterMode || comandaMode) return false;
    const { data } = await supabase.auth.getSession();
    if (data?.session) return false;
    return isAccountRequired(menu.id);
  };

  // "Continuar compra": confere loja aberta e mínimos e abre a finalização. Também chamado pelo atendente IA (checkoutSignal).
  const continuePurchase = async () => {
    // controle manual vale mais que o horário: confere o estado atual no banco
    const { data: store } = await getStoreState(
      supabase,
      menu.id,
    );
    const openNow = store?.manual_control
      ? store.is_open
      : isOpen;

    if (!openNow) {
      customAlert(`${menu.title} está fechado no momento!`);
      return;
    }

    // Mínimo fixo do sistema (R$2,00)
    if (drawerSubtotal < 2) {
      customAlert(
        `O valor mínimo para realizar um pedido é de ${formatCurrency(2, menu?.currency)}`,
      );
      return;
    }

    if (hasPlusPermissions) {
      if (
        menu.minimum_order_value &&
        drawerSubtotal < menu.minimum_order_value
      ) {
        customAlert(
          `O valor mínimo para pedidos neste estabelecimento é de ${formatCurrency(
            menu.minimum_order_value,
            menu?.currency,
          )}`,
        );
        return;
      }
    }

    // o carrinho fica salvo no aparelho; na volta, ?finalizar= reabre a compra
    if (await needsAccount()) {
      customAlert("Entre na sua conta ou crie uma para finalizar o pedido. Seu carrinho fica guardado.", "info", { duration: 6000 });
      router.push(`/login?tipo=cliente&next=${encodeURIComponent(menuReturnPath("1"))}`);
      return;
    }

    setIsPurchaseModalOpen(true);
  };

  // Atendente IA pediu para fechar o pedido: mesmo caminho do botão (0 = nunca pediu)
  useEffect(() => {
    if (checkoutSignal) continuePurchase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkoutSignal]);

  // Voltou do cadastro/login aberto no checkout: reabre o carrinho e a compra onde estava
  const resumeService = searchParams.get("finalizar");
  useEffect(() => {
    if (resumeService == null || !cart.raw.hydrated || !menu?.id) return;
    router.replace(menuReturnPath(null), { scroll: false });
    if (!cart.totalItems(menu.id)) return;
    onOpen?.();
    // ponytail: só o horário (isOpen) é conferido aqui; o "Continuar compra" também lê o controle manual e o mínimo
    if (!isOpen) return;
    needsAccount().then((blocked) => {
      if (blocked) return; // voltou sem entrar: o "Continuar compra" pede a conta de novo
      if (availableServiceOptions.some((option) => option.id === resumeService)) {
        setSelectedService(resumeService);
      }
      setIsPurchaseModalOpen(true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resumeService, cart.raw.hydrated, menu?.id]);
  // ────────────────────────────────────────────────────────────────────────

  // limpar bairro se o estabelecimento não receber mais bairro
  useEffect(() => {
    if (!(
      menu?.delivery_fee_mode === "zones" &&
      hasPlusPermissions &&
      deliveryZones.length > 0
    )) {
      setCostumerNeighborhood("");
      setSearch("");
      setIsOpenDropdown(false);
    }
  }, [menu?.delivery_fee_mode, hasPlusPermissions, deliveryZones.length]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setIsDesktop(window.innerWidth >= 640);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (open) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (mountTimeoutRef.current) clearTimeout(mountTimeoutRef.current);

      setIsMounted(true);
      setIsVisible(false);

      mountTimeoutRef.current = setTimeout(
        () => setIsVisible(true),
        MOUNT_DELAY,
      );
      return;
    }

    if (!open && isMounted) {
      setIsVisible(false);
      timeoutRef.current = setTimeout(() => setIsMounted(false), DURATION);
    }
  }, [open, isMounted]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (mountTimeoutRef.current) clearTimeout(mountTimeoutRef.current);
    };
  }, []);

  // detectar clique fora do dropdown
  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpenDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // lock body scroll
  useEffect(() => {
    if (typeof window === "undefined") return;
    const docEl = document.documentElement;
    const body = document.body;
    const scrollY = window.scrollY || window.pageYOffset;

    if (open) {
      body.dataset.scrollY = scrollY;
      docEl.style.overscrollBehavior = "none";
      body.style.overscrollBehavior = "none";
      body.style.position = "fixed";
      body.style.top = `-${scrollY}px`;
      body.style.width = "100%";
    } else {
      docEl.style.overscrollBehavior = "";
      body.style.overscrollBehavior = "";
      body.style.position = "";
      body.style.top = "";
      body.style.width = "";
      const prevY = parseInt(body.dataset.scrollY || "0", 10);
      window.scrollTo(0, prevY);
      delete body.dataset.scrollY;
    }
  }, [open]);

  // saiu do cardápio com o carrinho aberto (ex.: login para finalizar): solta a trava, senão a próxima página
  // herda o body fixo e deslocado e aparece rolada
  useLayoutEffect(
    () => () => {
      const body = document.body;
      document.documentElement.style.overscrollBehavior = "";
      body.style.overscrollBehavior = "";
      body.style.position = "";
      body.style.top = "";
      body.style.width = "";
      delete body.dataset.scrollY;
    },
    [],
  );

  // Ler dados no local storage (no balcão não: os dados são de cada cliente atendido)
  useEffect(() => {
    if (!open) return;
    if (typeof window === "undefined") return;
    if (counterRequested) return;

    try {
      const stored = localStorage.getItem("customerInfo");
      const {
        name = "",
        phone = "",
        address = "",
        addressParts,
      } = stored ? JSON.parse(stored) : {};
      // aparelho primeiro; o que faltar vem da conta do cliente logado (igual ao /conta > Dados pessoais)
      const account = profile?.account_type === "customer" ? profile : null;
      setCostumerName(name || account?.display_name || "");
      setCostumerPhone(phone || (account?.phone ? String(account.phone) : ""));
      // endereço salvo no formato antigo (texto livre) vira a rua, pro cliente completar
      setCostumerAddressParts(
        addressParts?.street
          ? addressParts
          : account?.address_details?.street
            ? { ...EMPTY_ADDRESS, ...account.address_details }
            : address
              ? { ...EMPTY_ADDRESS, street: address }
              : {
                  ...EMPTY_ADDRESS,
                  ...addressParts,
                  cep: addressParts?.cep || account?.cep || "",
                },
      );
    } catch (error) {
      console.warn("⚠ Erro ao ler customerInfo do localStorage", error);
    }
    // só quando a conta muda: rodar a cada render do perfil apagaria o que o cliente está digitando
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, counterRequested, profile?.id]);

  // calcular taxa de entrega
  useEffect(() => {
    if (selectedService !== "delivery") {
      setDeliveryFeeValue(0);
      return;
    }

    const fee = canUseRadius
      ? (radiusFee ?? 0)
      : getSelectedDeliveryFee(
          menu,
          costumerNeighborhood,
          hasPlusPermissions,
          deliveryZones,
        );
    setDeliveryFeeValue(fee);
  }, [
    menu,
    selectedService,
    costumerNeighborhood,
    hasPlusPermissions,
    deliveryZones,
    canUseRadius,
    radiusFee,
  ]);

  const drawerSubtotal = cart.totalPrice(menu?.id) || 0;
  const drawerSubtotalAfterDiscount = Math.max(
    0,
    drawerSubtotal - discountAmount,
  );
  const drawerTotal =
    drawerSubtotalAfterDiscount +
    (selectedService === "delivery" ? deliveryFeeValue : 0);

  // guardar no local storage
  const saveCustomerInfo = () => {
    if (typeof window === "undefined") return;
    if (counterRequested) return;
    const customerInfo = {
      name: costumerName,
      phone: costumerPhone,
      address: costumerAddress,
      addressParts: costumerAddressParts,
    };
    localStorage.setItem("customerInfo", JSON.stringify(customerInfo));
    console.log("💾 LocalStorage salvo no fechamento:", customerInfo);
  };

  const handleTouchStart = (e) => {
    if (isDesktop) return;
    if (!e.touches?.length) return;
    if (e.target.closest(".cart-scrollable")) return;
    draggingRef.current = true;
    startYRef.current = e.touches[0].clientY;
    setDragOffset(0);
  };

  const handleTouchMove = (e) => {
    if (isDesktop || !draggingRef.current) return;
    const currentY = e.touches[0].clientY;
    const deltaY = currentY - startYRef.current;
    if (deltaY > 0) {
      const maxOffset =
        (panelRef.current?.clientHeight || window.innerHeight) * 0.9;
      setDragOffset(Math.min(deltaY, maxOffset));
    }
  };

  const handleTouchEnd = () => {
    if (isDesktop || !draggingRef.current) return;
    draggingRef.current = false;
    const panelHeight = panelRef.current?.clientHeight || window.innerHeight;
    const threshold = Math.min(120, panelHeight * 0.25);
    if (dragOffset >= threshold) {
      setDragOffset(0);
      onClose?.();
    } else {
      setDragOffset(0);
    }
  };

  const basePanelClasses =
    "ml-auto absolute bottom-0 sm:right-0 w-full h-[90dvh] rounded-t-3xl sm:rounded-none sm:h-full sm:w-[480px] flex flex-col z-60 transform transition-transform duration-[380ms] ease-in-out";

  const transformClass = isDesktop
    ? isVisible
      ? "translate-x-0"
      : "translate-x-full"
    : isVisible
      ? "translate-y-0"
      : "translate-y-full";

  const backdropClasses = `absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity duration-[380ms] ${
    isVisible
      ? "opacity-100 pointer-events-auto"
      : "opacity-0 pointer-events-none"
  }`;

  const panelStyle = {
    backgroundColor: bgColor,
    color: foregroundToUse,
    willChange: "transform, opacity",
    ...(dragOffset > 0 && draggingRef.current
      ? { transform: `translateY(${dragOffset}px)`, transition: "none" }
      : dragOffset > 0
        ? {
            transform: `translateY(0px)`,
            transition: `transform ${DURATION}ms var(--ease-fluid)`,
          }
        : {}),
  };

  const resetPurchase = () => {
    setIsPurchaseModalOpen(false);
    if (tableInfo) {
      setPurchaseStage("costumerInfos");
      setSelectedService("dinein");
    } else {
      setPurchaseStage("services");
      setSelectedService(null);
    }
    setSelectedPayment(null);
    setShowWhatsappButtonOnPixStage(false);
    setWhatsappURL(null);
    setDeliveryFeeValue(0);
    setNeedsChange(null);
    setChangeForAmount("");
  };

  const handleServiceSelect = (id) => {
    setSelectedService(id);
  };

  // ── Helper: montar URL do WhatsApp (extraído para reutilização) ──────────
  function buildWhatsappURL({
    items,
    subtotal,
    discount = 0,
    deliveryFee,
    total,
    costumerName,
    costumerPhone,
    costumerAddress,
    costumerNeighborhood,
    selectedService,
    selectedPayment,
    paymentLabel,
    needsChange,
    changeForAmount,
    orderId,
  }) {
    const itemsList = (items || [])
      .map((it) => {
        const addons =
          it.additionals?.length > 0
            ? `\n   + ${it.additionals.map(addonName).join(", ")}`
            : "";
        const note = it.note ? `\n   Obs: ${it.note}` : "";
        return `• ${it.qty}x ${it.name}${addons}${note}`;
      })
      .join("\n\n");

    const isDelivery = selectedService === "delivery";

    // valor vazio = a linha da tag some da mensagem
    const customTemplate = ["business", "enterprise", "admin", "designer"].includes(ownerRole)
      ? menu?.whatsapp_template
      : null;
    const message = renderWhatsappMessage(customTemplate, {
      estabelecimento: menu.title,
      itens: itemsList,
      subtotal: formatCurrency(subtotal, menu?.currency),
      desconto: discount > 0 ? formatCurrency(discount, menu?.currency) : "",
      cupom: appliedCouponCode || "",
      fidelidade:
        loyaltyDiscountValue > 0
          ? `${loyalty.type === "item" ? loyalty.reward : loyaltyDiscountLabel} (-${formatCurrency(loyaltyDiscountValue, menu?.currency)})`
          : "",
      frete: isDelivery ? formatCurrency(deliveryFee, menu?.currency) : "",
      total: formatCurrency(total, menu?.currency),
      nome: costumerName,
      telefone: costumerPhone,
      bairro: isDelivery && canUseZones ? costumerNeighborhood : "",
      endereco: isDelivery ? costumerAddress : "",
      pagamento:
        paymentLabel ||
        paymentOptions.find((p) => p.id === selectedPayment)?.label ||
        "-",
      troco:
        selectedPayment === "cash" && needsChange
          ? formatCurrency(normalizeMoney(changeForAmount), menu?.currency)
          : "",
      servico:
        serviceOptions.find((s) => s.id === selectedService)?.label || "-",
      agendamento: scheduledIso ? formatScheduled(scheduledIso) : "",
      // só com o pedido salvo no sistema: cliente acompanha em /conta, dono abre no painel
      link: orderId ? `${window.location.origin}/pedido/${orderId}` : "",
    });

    const rawPhone =
      establishmentPhone || menu?.owner_phone || menu?.phone || null;
    if (!rawPhone) return null;

    const normalized = String(rawPhone).replace(/\D/g, "");
    return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
  }
  // ────────────────────────────────────────────────────────────────────────

  // ── Validação comum ──────────────────────────────────────────────────────
  function validateCustomerFields() {
    if (!counterMode && !comandaMode && costumerName.trim().length < 3) {
      customAlert("O nome deve ter pelo menos 3 letras.", "error");
      return false;
    }

    if (scheduleRequired && !scheduledFor) {
      customAlert("Escolha a data e hora do agendamento.", "error");
      return false;
    }
    if (scheduledIso && new Date(scheduledIso) < new Date(Date.now() + scheduleCfg.min * 60000 - 60000)) {
      customAlert(`O agendamento precisa ser com pelo menos ${scheduleCfg.min} min de antecedência.`, "error");
      return false;
    }
    if (scheduleOutOfHours) {
      customAlert("Esse horário está fora do funcionamento. Escolha um horário em que o estabelecimento esteja aberto.", "error");
      return false;
    }

    if (!tableInfo && !counterMode && costumerPhone.length < 5) {
      customAlert("Número de telefone inválido.", "error");
      return false;
    }

    if (selectedService === "delivery" && canUseZones) {
      if (costumerNeighborhood.trim().length < 2) {
        customAlert("Selecione seu bairro.", "error");
        return false;
      }

      const matchedZone = deliveryZones.find(
        (zone) =>
          normalizeText(zone.name) === normalizeText(costumerNeighborhood),
      );

      if (!matchedZone) {
        customAlert(
          "No momento, este bairro não está disponível para entrega.",
          "error",
        );
        return false;
      }
    }

    if (
      selectedService === "delivery" &&
      costumerAddressParts.street.trim().length < 3
    ) {
      customAlert("Informe a rua do endereço.", "error");
      return false;
    }

    if (selectedService === "delivery" && canUseRadius) {
      if (!customerCoords) {
        customAlert("Calcule a taxa de entrega antes de continuar.", "error");
        return false;
      }
      if (radiusFee === null) {
        customAlert(
          "No momento, seu endereço está fora da área de entrega.",
          "error",
        );
        return false;
      }
    }

    if (!selectedService) {
      customAlert("Erro inesperado", "error");
      resetPurchase();
      return false;
    }

    return true;
  }
  // ────────────────────────────────────────────────────────────────────────

  // trava de clique duplo: um segundo clique durante a confirmação não repete pedido, cupom, estoque nem Pix
  const submittingRef = useRef(false);
  const submitOnce = async (fn) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      await fn();
    } finally {
      submittingRef.current = false;
    }
  };

  const confirmCashChange = () => submitOnce(confirmCashChangeOnce);
  const confirmCashChangeOnce = async () => {
    if (needsChange === null) {
      customAlert("Selecione se precisa de troco.", "error");
      return;
    }

    if (needsChange) {
      const amount = normalizeMoney(changeForAmount);
      if (amount <= drawerTotal) {
        customAlert(
          "O valor para troco deve ser maior que o total do pedido.",
          "error",
        );
        return;
      }
    }

    if (!(await pricesConfirmed())) return;
    if (!(await consumeCoupon()) || !(await consumeStock())) return;

    if (tableInfo || counterMode) {
      await finalizeTableOrder();
      return;
    }

    whatsappConfirmation();

    if (menu.pix_key !== null) {
      // dinheiro nunca usa pix, então sempre vai pro whatsapp
    }
    setPurchaseStage("whatsapp");
  };

  const confirmPurchase = () => submitOnce(confirmPurchaseOnce);
  const confirmPurchaseOnce = async () => {
    saveCustomerInfo();

    if (!validateCustomerFields()) return;

    if (!selectedPayment) {
      customAlert("Selecione a forma de pagamento", "error");
      return;
    }

    if (!(await pricesConfirmed())) return;

    // mesmo carrinho com Pix em aberto: mostra o mesmo QR (sem gerar outro nem consumir cupom/estoque de novo)
    if (selectedPayment === "pix_online" && resumePixOnline()) return;

    if (!(await consumeCoupon()) || !(await consumeStock())) return;

    if (tableInfo || counterMode) {
      // no balcão o caixa recebe o PIX na hora: sem a etapa de envio do comprovante
      if (tableInfo && selectedPayment === "pix" && menu.pix_key !== null) {
        finalizeTableOrder({ goToStage: "sendPix" });
      } else {
        finalizeTableOrder();
      }
      return;
    }

    if (selectedPayment === "pix_online") {
      startPixOnline();
      return;
    }

    whatsappConfirmation();

    if (selectedPayment === "pix" && menu.pix_key !== null) {
      setPurchaseStage("sendPix");
    } else {
      setPurchaseStage("whatsapp");
    }
  };

  // ── Pedido na comanda: valida, lê a comanda (se não veio na URL) e envia ──
  const confirmComandaOrder = () => {
    saveCustomerInfo();
    if (!validateCustomerFields()) return;
    if (comandaInfo) sendComandaOrder(comandaInfo);
    else setPurchaseStage("scanComanda");
  };

  const sendComandaOrder = (comanda) =>
    submitOnce(async () => {
      if (!(await pricesConfirmed())) return;
      if (!(await consumeCoupon()) || !(await consumeStock())) return;
      await finalizeTableOrder({ comanda });
    });

  const onComandaScanned = async (text) => {
    const id = comandaIdFromQr(text);
    const data = id ? await loadComanda(id) : null;
    if (!id) customAlert("Esse QR Code não é de uma comanda.", "error");
    if (!data) {
      setScanKey((k) => k + 1); // lê de novo
      return;
    }
    sendComandaOrder({ id: data.id, label: data.label });
  };

  // ── Pedido de mesa ou de balcão: sem WhatsApp, cai direto na aba Pedidos ─
  const finalizeTableOrder = async ({ goToStage = "tableSuccess", comanda = null } = {}) => {
    const deliveryFee =
      !tableInfo && selectedService === "delivery" ? deliveryFeeValue : 0;
    const subtotal = (currentItems || []).reduce((acc, item) => {
      const base = (Number(item.price) || 0) * (Number(item.qty) || 0);
      const extrasPerItem = (item.additionals || []).reduce(
        (s, a) => s + (Number(a.price) || 0),
        0,
      );
      const extras = extrasPerItem * (Number(item.qty) || 0);
      return acc + base + extras;
    }, 0);

    const total = Math.max(0, subtotal - discountAmount) + deliveryFee;
    setFinalValue(total);
    setPurchaseStage("confirmingTable");

    const payload = {
      id: newOrderId(),
      menu_id: menu?.id || null,
      costumer_name: costumerName || null,
      costumer_phone: costumerPhone || null,
      // comanda: forma de pagamento só no fechamento. "comanda" e não null: as listas de pedidos
      // filtram payment_method.neq.stripe, e null some desse filtro
      payment_method: comanda ? "comanda" : selectedPayment || null,
      change_requested: !comanda && selectedPayment === "cash" ? needsChange : null,
      change_for_amount:
        !comanda && selectedPayment === "cash" && needsChange
          ? normalizeMoney(changeForAmount)
          : null,
      service: tableInfo ? "dinein" : selectedService,
      table_id: tableInfo?.id ?? null,
      table_label: comanda
        ? tableInfo?.id ? `${tableInfo.label} · ${comanda.label}` : comanda.label
        : tableInfo?.label ?? null,
      ...(comanda && { comanda_id: comanda.id }),
      items_list: (currentItems || []).map((it) => ({
        name: it.name,
        qty: it.qty,
        price: it.price,
        image_url: it.image_url || null,
        additionals: it.additionals || [],
        note: it.note || "",
      })),
      neighborhood:
        !tableInfo && selectedService === "delivery" && canUseZones
          ? costumerNeighborhood
          : null,
      address:
        !tableInfo && selectedService === "delivery" ? costumerAddress : null,
      delivery_fee: deliveryFee,
      discount: discountAmount,
      is_paid: false,
      total,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const ANIM_MS = 1100;

    const [{ error }] = await Promise.all([
      insertOrder(payload, customerId),
      new Promise((resolve) => setTimeout(resolve, ANIM_MS)),
    ]);

    if (error) {
      console.error("Erro ao registrar pedido da mesa:", error);
      customAlert("Erro ao enviar pedido. Tente novamente.", "error");
      setPurchaseStage("costumerInfos");
      return;
    }

    // no balcão o pedido é do cliente, não de quem registrou: fica fora de "Meus pedidos" deste aparelho
    if (!counterMode) {
      saveReceipt(menu?.id, {
        id: `local-${Date.now()}`,
        orderId: payload.id,
        menuTitle: menu?.title,
        menuSlug: menu?.slug,
        createdAt: payload.created_at,
        costumerName: payload.costumer_name,
        paymentMethod: payload.payment_method,
        service: payload.service,
        tableLabel: payload.table_label,
        itemsList: payload.items_list,
        subtotal,
        deliveryFee: 0,
        discount: discountAmount,
        total,
        isPaid: false,
      });
    }

    cart.clear(menu?.id);
    setLastComandaLabel(comanda?.label ?? null);
    if (counterMode) {
      // próximo cliente do balcão começa em branco
      setCostumerName("");
      setCostumerPhone("");
      setCostumerAddressParts(EMPTY_ADDRESS);
      setCostumerNeighborhood("");
      setSearch("");
    }
    setPurchaseStage(goToStage);
  };
  // ────────────────────────────────────────────────────────────────────────

  const whatsappConfirmation = () => {
    const subtotal = (currentItems || []).reduce((acc, item) => {
      const base = (Number(item.price) || 0) * (Number(item.qty) || 0);
      const extrasPerItem = (item.additionals || []).reduce(
        (s, a) => s + (Number(a.price) || 0),
        0,
      );
      const extras = extrasPerItem * (Number(item.qty) || 0);
      return acc + base + extras;
    }, 0);

    const discountedSubtotal = Math.max(0, subtotal - discountAmount);
    const deliveryFee = selectedService === "delivery" ? deliveryFeeValue : 0;
    const total = discountedSubtotal + deliveryFee;

    setFinalValue(total);

    // id gerado aqui (não pelo banco) para o link do pedido já ir na mensagem
    const orderId =
      menu.orders === "site_whatsapp" ? newOrderId() : null;

    const url = buildWhatsappURL({
      orderId,
      items: currentItems,
      subtotal,
      discount: discountAmount,
      deliveryFee,
      total,
      costumerName,
      costumerPhone,
      costumerAddress,
      costumerNeighborhood,
      selectedService,
      selectedPayment,
      needsChange,
      changeForAmount,
    });

    if (!url) {
      customAlert("Telefone do estabelecimento não encontrado.", "error");
      return;
    }

    setWhatsappURL(url);

    // mesma data no comprovante e no pedido: /conta junta os dois sem repetir o pedido
    const orderCreatedAt = new Date().toISOString();
    saveReceipt(menu?.id, {
      id: `local-${Date.now()}`,
      orderId,
      menuTitle: menu?.title,
      menuSlug: menu?.slug,
      createdAt: orderCreatedAt,
      costumerName,
      paymentMethod: selectedPayment,
      service: selectedService,
      tableLabel: null,
      itemsList: currentItems || [],
      subtotal,
      deliveryFee,
      discount: discountAmount,
      total,
      isPaid: false,
    });

    (async () => {
      try {
        if (menu.orders === "site_whatsapp") {
          const payload = {
            id: orderId,
            menu_id: menu?.id || null,
            costumer_name: costumerName || null,
            costumer_phone: costumerPhone || null,
            payment_method: selectedPayment || null,
            change_requested: selectedPayment === "cash" ? needsChange : null,
            change_for_amount:
              selectedPayment === "cash" && needsChange
                ? normalizeMoney(changeForAmount)
                : null,
            service: selectedService || null,
            items_list: (currentItems || []).map((it) => ({
              name: it.name,
              qty: it.qty,
              price: it.price,
              image_url: it.image_url || null,
              additionals: it.additionals || [],
              note: it.note || "",
            })),
            neighborhood:
              selectedService === "delivery" && canUseZones
                ? costumerNeighborhood
                : null,
            address: selectedService === "delivery" ? costumerAddress : null,
            delivery_fee: deliveryFee,
            discount: discountAmount,
            is_paid: false,
            total,
            ...(scheduledIso && { scheduled_for: scheduledIso }),
            created_at: orderCreatedAt,
            updated_at: new Date().toISOString(),
          };

          const { data, error } = await insertOrder(payload, customerId);

          if (error) {
            console.error("❌ Erro ao salvar pedido no Supabase:", error);
            customAlert(
              "Erro ao salvar pedido no sistema. Tentamos avisar o estabelecimento via WhatsApp.",
              "error",
            );
          } else {
            console.log("✅ Pedido salvo com sucesso no Supabase:", data);
          }
        }
      } catch (err) {
        console.error("⚠ Erro inesperado ao salvar pedido:", err);
      }

      cart.clear(menu.id);
    })();
  };

  // ── Pix online: cobrança na subconta do estabelecimento; o pedido só entra em orders depois de pago
  // ponytail: cupom e estoque já foram consumidos antes do Pix; Pix abandonado não devolve
  // Pix em aberto fica salvo por cardápio: retoma o mesmo QR e, se o carrinho mudar, o servidor cancela o anterior
  const pixStorageKey = `pixOnline:${menu?.id}`;
  const readPendingPix = () => {
    try {
      return JSON.parse(localStorage.getItem(pixStorageKey));
    } catch {
      return null;
    }
  };
  const savePendingPix = (value) => {
    try {
      if (value) localStorage.setItem(pixStorageKey, JSON.stringify(value));
      else localStorage.removeItem(pixStorageKey);
    } catch {}
  };
  const pixSignature = () =>
    JSON.stringify([
      drawerTotal,
      selectedService,
      (currentItems || []).map((it) => [it.name, it.qty, it.price, it.additionals, it.note]),
    ]);

  const resumePixOnline = () => {
    const pending = readPendingPix();
    if (!pending || pending.signature !== pixSignature()) return false;
    setFinalValue(pending.total);
    setWhatsappURL(pending.whatsappURL);
    setPixOnline(pending);
    setPurchaseStage("pixOnline");
    return true;
  };

  const pixStartingRef = useRef(false);
  const startPixOnline = async () => {
    if (pixStartingRef.current) return;
    pixStartingRef.current = true;
    try {
      await createPixOnline();
    } finally {
      pixStartingRef.current = false;
    }
  };

  const createPixOnline = async () => {
    const deliveryFee = selectedService === "delivery" ? deliveryFeeValue : 0;
    const total = drawerTotal;
    setFinalValue(total);
    setPixOnline(null);
    setPurchaseStage("pixOnline");

    const whatsappLink = buildWhatsappURL({
      items: currentItems,
      subtotal: drawerSubtotal,
      discount: discountAmount,
      deliveryFee,
      total,
      costumerName,
      costumerPhone,
      costumerAddress,
      costumerNeighborhood,
      selectedService,
      selectedPayment,
      paymentLabel: "Pix online (pago)",
    });
    setWhatsappURL(whatsappLink);

    const payload = {
      costumer_name: costumerName || null,
      costumer_phone: costumerPhone || null,
      service: selectedService || null,
      items_list: (currentItems || []).map((it) => ({
        name: it.name,
        qty: it.qty,
        price: it.price,
        image_url: it.image_url || null,
        additionals: it.additionals || [],
        note: it.note || "",
      })),
      neighborhood:
        selectedService === "delivery" && canUseZones ? costumerNeighborhood : null,
      address: selectedService === "delivery" ? costumerAddress : null,
      delivery_fee: deliveryFee,
      discount: discountAmount,
      total,
    };

    try {
      const res = await fetch("/api/orders/pix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // o anterior é cancelado no servidor antes de gerar o novo (evita pagar os dois)
        body: JSON.stringify({ menuId: menu.id, payload, previousChargeId: readPendingPix()?.chargeId }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.previousPaid) savePendingPix(null); // o anterior já foi pago: não tenta mais cancelar
        throw new Error(data.error);
      }
      const pix = {
        ...data,
        receipt: { payload, subtotal: drawerSubtotal },
        signature: pixSignature(),
        whatsappURL: whatsappLink,
      };
      savePendingPix(pix);
      setPixOnline(pix);
    } catch (err) {
      customAlert(err.message || "Não foi possível gerar o Pix.", "error");
      setPurchaseStage("costumerInfos");
    }
  };

  const pixChargeId = purchaseStage === "pixOnline" && !pixOnline?.paid ? pixOnline?.chargeId : null;
  useEffect(() => {
    if (!pixChargeId) return;
    const timer = setInterval(async () => {
      const res = await fetch(`/api/orders/pix?chargeId=${pixChargeId}`).catch(() => null);
      const { status } = (await res?.json().catch(() => null)) ?? {};
      if (status === "PAID") {
        clearInterval(timer);
        const { payload, subtotal } = pixOnline.receipt;
        saveReceipt(menu?.id, {
          id: `local-${Date.now()}`,
          menuTitle: menu?.title,
          createdAt: new Date().toISOString(),
          costumerName: payload.costumer_name,
          paymentMethod: "pix_online",
          service: payload.service,
          tableLabel: null,
          itemsList: payload.items_list,
          subtotal,
          deliveryFee: payload.delivery_fee,
          discount: payload.discount,
          total: payload.total,
          isPaid: true,
        });
        cart.clear(menu?.id);
        savePendingPix(null);
        setPixOnline((p) => ({ ...p, paid: true }));
      } else if (["EXPIRED", "CANCELED", "FAILED", "UNKNOWN"].includes(status)) {
        clearInterval(timer);
        savePendingPix(null);
        setPixOnline((p) => ({ ...p, expired: true }));
      }
    }, 3000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pixChargeId]);
  // ────────────────────────────────────────────────────────────────────────

  if (!isMounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex">
      <div
        className={backdropClasses}
        onClick={() => onClose?.()}
        aria-hidden="true"
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Carrinho"
        className={`${basePanelClasses} ${transformClass}`}
        style={panelStyle}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        {/* HEADER */}
        <div className="sticky top-0 bg-inherit z-10 flex items-center justify-between p-4">
          <h3 className="font-bold">
            Seu carrinho (
            {typeof cart.totalItems === "function"
              ? cart.totalItems(menu?.id)
              : currentItems.length}
            )
          </h3>
          <div className="flex items-center gap-4">
            {comandaMode && (
              <button
                onClick={() => setBillOpen(true)}
                className="cursor-pointer flex items-center gap-1 text-sm opacity-80 hover:opacity-100 transition"
                style={{ color: foregroundToUse }}
                aria-label="Ver conta da comanda"
              >
                <FaReceipt />
                <span>Conta</span>
              </button>
            )}
            <button
              onClick={() => setMyOrdersOpen(true)}
              className="cursor-pointer flex items-center gap-1 text-sm opacity-80 hover:opacity-100 transition"
              style={{ color: foregroundToUse }}
              aria-label="Meus pedidos"
            >
              <FaReceipt />
              <span className="hidden xs:inline">Meus pedidos</span>
            </button>
            <button
              onClick={() => onClose?.()}
              className="cursor-pointer text-xl"
              aria-label="Fechar carrinho"
            >
              <FaTimes />
            </button>
          </div>
        </div>

        {/* ITENS */}
        <div className="flex-1 min-h-0 overflow-y-auto cart-scrollable px-4 space-y-4 py-4">
          {!currentItems || currentItems.length === 0 ? (
            <div className="py-10 text-center" style={{ color: grayToUse }}>
              Carrinho vazio
            </div>
          ) : (
            currentItems.map((it, idx) => {
              const addonsTotal = (it.additionals || []).reduce(
                (s, a) => s + Number(a.price || 0),
                0,
              );
              return (
                <div
                  key={idx}
                  className="p-3 rounded-2xl flex flex-col"
                  style={{ backgroundColor: translucidToUse }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline">
                      <span className="truncate min-w-0 max-w-[280px]">
                        {it.name}
                      </span>
                      <span style={{ color: grayToUse }} className="ml-1">
                        {it.qty}x
                      </span>
                    </div>
                    {it.additionals?.length > 0 && (
                      <div
                        className="text-sm line-clamp-2"
                        style={{ color: grayToUse }}
                      >
                        + {it.additionals.map(addonName).join(", ")}
                      </div>
                    )}
                    {it.note && (
                      <div
                        className="text-sm mt-1 line-clamp-2"
                        style={{ color: grayToUse }}
                      >
                        Obs: {it.note}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-4 gap-2">
                    <p className="font-bold text-xl">
                      {formatCurrency(
                        (it.price + addonsTotal) * it.qty,
                        menu?.currency,
                      )}
                    </p>
                    <QtyStepper
                      qty={it.qty}
                      name={it.name}
                      onChange={(q) => cart.updateQty(menu.id, idx, q)}
                      color={foregroundToUse}
                      borderColor={grayToUse}
                    />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* FOOTER: no fluxo (não fixed), abaixo da lista. A altura muda com cupom/fidelidade/descontos;
            fixed com margem fixa na lista fazia ele cobrir os últimos itens. */}
        {currentItems && currentItems.length > 0 && (
          <div className="shrink-0 w-full bg-inherit z-10 p-4">
            {loyaltyMin > 0 && (
              <div className="mb-3">
                <p className="text-xs mb-1.5" style={{ color: grayToUse }}>
                  {loyaltyBase < loyaltyMin ? (
                    <>
                      Faltam{" "}
                      <strong style={{ color: foregroundToUse }}>
                        {formatCurrency(loyaltyMin - loyaltyBase, menu?.currency)}
                      </strong>{" "}
                      para usar seu prêmio da fidelidade: {loyaltyDiscountLabel}
                    </>
                  ) : (
                    <>
                      Prêmio da fidelidade liberado:{" "}
                      <strong style={{ color: foregroundToUse }}>
                        {loyaltyDiscountLabel}
                      </strong>
                    </>
                  )}
                </p>
                <div
                  role="progressbar"
                  aria-label="Valor mínimo para o prêmio da fidelidade"
                  aria-valuemin={0}
                  aria-valuemax={loyaltyMin}
                  aria-valuenow={Math.min(loyaltyBase, loyaltyMin)}
                  className="h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: translucidToUse }}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${Math.min(100, (loyaltyBase / loyaltyMin) * 100)}%`,
                      backgroundColor: menu.details_color,
                    }}
                  />
                </div>
              </div>
            )}
            {canUseCoupon &&
              (coupon ? (
                <div
                  className="flex items-center justify-between text-sm mb-2"
                  style={{ color: grayToUse }}
                >
                  <span>
                    Cupom {coupon.code}
                    {couponResult.belowMin
                      ? ` (pedido mínimo ${formatCurrency(coupon.min_order, menu?.currency)})`
                      : coupon.type === "free_shipping"
                        ? couponResult.freeShipping
                          ? " – frete grátis"
                          : " – frete grátis na entrega"
                        : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCoupon(null);
                      setCouponInput("");
                    }}
                    className="cursor-pointer underline"
                  >
                    Remover
                  </button>
                </div>
              ) : (
                <div className="flex gap-2 mb-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Cupom de desconto"
                    className="flex-1 min-w-0 rounded-xl bg-translucid px-3 py-2 text-sm uppercase"
                    style={{
                      backgroundColor: translucidToUse,
                      color: foregroundToUse,
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="cursor-pointer rounded-full px-3 py-2 text-sm font-semibold"
                    style={{
                      backgroundColor: translucidToUse,
                      color: foregroundToUse,
                    }}
                  >
                    Aplicar
                  </button>
                </div>
              ))}
            {discountAmount > 0 && (
              <>
                <div
                  className="flex items-center justify-between text-sm mb-1"
                  style={{ color: grayToUse }}
                >
                  <span>Subtotal</span>
                  <span>{formatCurrency(drawerSubtotal, menu?.currency)}</span>
                </div>
                {discountAmount - loyaltyDiscountValue > 0 && (
                  <div
                    className="flex items-center justify-between text-sm mb-1"
                    style={{ color: menu.details_color }}
                  >
                    <span>Desconto</span>
                    <span>
                      -
                      {formatCurrency(
                        discountAmount - loyaltyDiscountValue,
                        menu?.currency,
                      )}
                    </span>
                  </div>
                )}
                {loyaltyDiscountValue > 0 && (
                  <div
                    className="flex items-center justify-between text-sm mb-1"
                    style={{ color: menu.details_color }}
                  >
                    <span>
                      {loyalty.type === "item"
                        ? `Fidelidade: ${loyalty.reward}`
                        : "Prêmio da fidelidade"}
                    </span>
                    <span>
                      -{formatCurrency(loyaltyDiscountValue, menu?.currency)}
                    </span>
                  </div>
                )}
              </>
            )}
            {loyaltyCanUse &&
              loyalty.type === "item" &&
              loyaltyDiscountValue === 0 &&
              !cartIsEmpty && (
                <p className="text-xs mb-2" style={{ color: grayToUse }}>
                  Seu prêmio da fidelidade: {loyalty.reward}. Adicione o item ao
                  carrinho e ele sai de graça.
                </p>
              )}
            {loyaltyReady && loyaltyHasOpenOrder && (
              <p className="text-xs mb-2" style={{ color: grayToUse }}>
                Seu prêmio da fidelidade ficou no pedido em aberto neste estabelecimento.
              </p>
            )}
            <div className="flex items-center justify-between mb-2">
              <div className="font-semibold">Total</div>
              <div className="text-xl font-bold">
                {formatCurrency(drawerTotal, menu?.currency)}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={continuePurchase}
                className="cursor-pointer flex-1 py-2 rounded-full hover:opacity-90 text-white font-bold transition"
                style={{
                  backgroundColor: menu.details_color,
                  color: getContrastTextColor(menu.details_color),
                }}
              >
                Continuar compra
              </button>
              <button
                onClick={async () => {
                  const ok = await confirm(
                    "Quer mesmo limpar o carrinho deste estabelecimento?",
                  );
                  if (!ok) return;
                  cart.clear(menu.id);
                }}
                className="cursor-pointer py-2 px-4 rounded-full border opacity-75 hover:opacity-100 transition"
              >
                Limpar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* MODAL DE COMPRA */}
      {isPurchaseModalOpen && (
        <div
          ref={fluid}
          className="fluid-overlay fixed inset-0 z-65 flex items-center justify-center"
          style={{ color: foregroundToUse }}
        >
          <div className={backdropClasses} aria-hidden="true" />
          <div
            className="fluid-panel relative rounded-2xl p-6 w-[90%] max-w-md z-70 max-h-[100dvh] overflow-y-auto overscroll-contain"
            style={{ backgroundColor: bgColor }}
          >
            {purchaseStage === "confirmingTable" && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                style={{ zIndex: 5 }}
              >
                <rect
                  x="0"
                  y="0"
                  width="100%"
                  height="100%"
                  rx="16"
                  ry="16"
                  fill="none"
                  stroke={menu.details_color}
                  strokeWidth="3"
                  strokeLinecap="round"
                  pathLength="100"
                  strokeDasharray="25 75"
                  style={{ animation: "lineLoopAnim 1.1s linear infinite" }}
                />
              </svg>
            )}

            {/* fluid-body: o painel acompanha a altura de cada etapa (src/lib/fluid.js) */}
            <div className="fluid-body">
            <div className="flex items-center gap-4 mb-4">
              {purchaseStage !== "confirmingTable" && (
                <FaChevronLeft
                  className="cursor-pointer"
                  onClick={() => resetPurchase()}
                />
              )}
              <div>
                <h3 className="font-bold">
                  {purchaseStage === "services"
                    ? "Como deseja realizar o pedido?"
                    : purchaseStage === "costumerInfos"
                      ? "Confirmar compra"
                      : purchaseStage === "cashChange"
                        ? "Pagamento em dinheiro"
                        : purchaseStage === "confirmingTable"
                          ? "Enviando pedido..."
                          : purchaseStage === "scanComanda"
                          ? "Mostre sua comanda"
                          : purchaseStage === "sendPix"
                            ? "Envio do PIX"
                            : purchaseStage === "pixOnline"
                            ? pixOnline?.paid
                              ? "Pagamento confirmado!"
                              : "Pague com Pix"
                            : purchaseStage === "whatsapp"
                              ? "Confirmação no WhatsApp"
                              : purchaseStage === "tableSuccess"
                                ? "Pedido enviado!"
                                : null}
                </h3>
                {purchaseStage === "costumerInfos" && (
                  <p style={{ color: grayToUse }} className="text-sm">
                    (
                    {tableInfo
                      ? tableInfo.label
                      : selectedService === "delivery"
                        ? "entrega"
                        : selectedService === "pickup"
                          ? "retirada"
                          : selectedService === "dinein"
                            ? "Comer no local"
                            : selectedService === "faceToFace"
                              ? "Atendimento presencial"
                              : null}
                    )
                  </p>
                )}
              </div>
            </div>

            <div key={purchaseStage} className="fluid-step">
            {purchaseStage === "services" ? (
              <div className="flex flex-col gap-2">
                {availableServiceOptions.map((option) => (
                  <button
                    key={option.id}
                    className="cursor-pointer p-2 hover:opacity-90 transition rounded-full font-semibold"
                    style={{
                      backgroundColor: menu.details_color,
                      color: getContrastTextColor(menu.details_color),
                    }}
                    onClick={() => handleServiceSelect(option.id)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            ) : purchaseStage === "costumerInfos" ? (
              <div className="flex flex-col gap-2">
                {showSignUpCta && (
                  <SignUpCta
                    next={menuReturnPath(selectedService || "")}
                    colors={signUpCtaColors}
                    onBeforeLeave={saveCustomerInfo}
                  />
                )}
                <div>
                  {counterMode && (
                    <p
                      className="mb-2 rounded-xl p-3 text-sm"
                      style={{ backgroundColor: translucidToUse }}
                    >
                      Pedido de balcão: nome e telefone são opcionais e o pedido
                      vai direto para Pedidos recebidos.
                    </p>
                  )}
                  <label className="block text-sm font-medium">
                    {counterMode
                      ? "Nome do cliente (opcional):"
                      : "Digite seu nome:"}
                  </label>
                  <input
                    type="text"
                    placeholder="Nome"
                    value={costumerName}
                    onChange={(e) => {
                      setCostumerName(e.target.value);
                    }}
                    maxLength={40}
                    className="w-full px-3 py-2 rounded-xl mb-2"
                    style={{ backgroundColor: translucidToUse }}
                  />
                </div>
                {!tableInfo && (
                  <div>
                    <label className="block text-sm font-medium">
                      {counterMode
                        ? "Telefone do cliente (opcional):"
                        : "Digite seu número para contato:"}
                    </label>
                    <PhoneInput
                      country="br"
                      value={costumerPhone}
                      onChange={(value) => setCostumerPhone(value)}
                      inputProps={{ required: !counterMode }}
                      inputClass="!w-full !px-3 !py-2 !border !rounded-xl !focus:outline-none !focus:ring-2 !focus:ring-current !pl-14"
                      buttonClass="!border-r !bg-transparent !rounded-l"
                      containerClass="!flex !items-center !mb-2"
                      inputStyle={{
                        backgroundColor: translucidToUse,
                      }}
                    />
                  </div>
                )}
                {selectedService === "delivery" && (
                  <>
                    {canUseZones && (
                      <div>
                        <label className="block text-sm font-medium">
                          Digite seu bairro:
                        </label>
                        <div ref={dropdownRef} className="relative mb-2">
                          <input
                            type="text"
                            placeholder="Digite seu bairro..."
                            value={search}
                            onChange={(e) => {
                              setSearch(e.target.value);
                              setIsOpenDropdown(true);
                            }}
                            onFocus={() => setIsOpenDropdown(true)}
                            className="w-full px-3 py-2 rounded-xl"
                            style={{
                              backgroundColor: translucidToUse,
                              color: foregroundToUse,
                            }}
                          />

                          {/* DROPDOWN */}
                          {isOpenDropdown && (
                            <div
                              className="absolute w-full mt-1 max-h-60 overflow-y-auto rounded-xl z-50"
                              style={{
                                backgroundColor: bgColor,
                                border: `1px solid ${translucidToUse}`,
                              }}
                            >
                              {filteredZones.length === 0 ? (
                                <div
                                  className="p-2 text-sm"
                                  style={{ color: grayToUse }}
                                >
                                  Nenhum bairro encontrado
                                </div>
                              ) : (
                                filteredZones.map((zone) => (
                                  <div
                                    key={zone.id}
                                    onClick={() => {
                                      setCostumerNeighborhood(zone.name);
                                      setSearch(zone.name);
                                      setIsOpenDropdown(false);
                                    }}
                                    className="p-2 cursor-pointer hover:opacity-80"
                                    style={{ color: foregroundToUse }}
                                  >
                                    {zone.name} —{" "}
                                    {formatCurrency(
                                      zone.shipping_fee,
                                      menu?.currency,
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>

                        {costumerNeighborhood.trim() && (
                          <p
                            className="text-sm mb-2"
                            style={{ color: grayToUse }}
                          >
                            Taxa de entrega:{" "}
                            <strong style={{ color: foregroundToUse }}>
                              {formatCurrency(deliveryFeeValue, menu?.currency)}
                            </strong>
                          </p>
                        )}
                      </div>
                    )}

                    {deliveryTime && (
                      <p className="text-sm mb-2" style={{ color: grayToUse }}>
                        Tempo médio de entrega:{" "}
                        <strong style={{ color: foregroundToUse }}>{deliveryTime}</strong>
                      </p>
                    )}

                    <div>
                      <label className="block text-sm font-medium mb-1">
                        Endereço de entrega:
                      </label>
                      <div className="mb-2">
                        <AddressFields
                          value={costumerAddressParts}
                          onChange={setCostumerAddressParts}
                          hideNeighborhood={canUseZones}
                          inputClassName="w-full px-3 py-2 rounded-xl"
                          inputStyle={{ backgroundColor: translucidToUse }}
                        />
                      </div>
                    </div>

                    {canUseRadius && (
                      <div className="mb-2 text-sm">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => locateCustomer(true)}
                            disabled={radiusStatus === "loading"}
                            className="cursor-pointer rounded-full px-4 py-2 font-semibold disabled:opacity-50"
                            style={{ backgroundColor: translucidToUse }}
                          >
                            Calcular taxa de entrega
                          </button>
                          <button
                            type="button"
                            onClick={() => locateCustomer(false)}
                            disabled={radiusStatus === "loading"}
                            className="cursor-pointer rounded-full px-4 py-2 disabled:opacity-50"
                            style={{ backgroundColor: translucidToUse }}
                          >
                            Usar minha localização
                          </button>
                        </div>
                        <p className="mt-1" style={{ color: grayToUse }}>
                          {radiusStatus === "loading"
                            ? "Calculando..."
                            : radiusStatus === "notFound"
                              ? "Não achamos seu endereço no mapa. Confira os dados ou use sua localização."
                              : radiusStatus === "denied"
                                ? "Não foi possível obter sua localização."
                                : customerDistance == null
                                  ? "Preencha o endereço e calcule a taxa."
                                  : radiusFee === null
                                    ? `Fora da área de entrega (${customerDistance.toFixed(1)} km).`
                                    : null}
                        </p>
                        {customerDistance != null && radiusFee !== null && (
                          <p style={{ color: grayToUse }}>
                            Distância: {customerDistance.toFixed(1)} km · Taxa
                            de entrega:{" "}
                            <strong style={{ color: foregroundToUse }}>
                              {formatCurrency(deliveryFeeValue, menu?.currency)}
                            </strong>
                          </p>
                        )}
                      </div>
                    )}
                  </>
                )}
                {canSchedule && (
                  <div>
                    <label className="block text-sm font-medium mb-1">
                      {scheduleRequired ? "Agendar para:" : "Agendar para (opcional):"}
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduledFor}
                      min={nowLocalInput(scheduleCfg.min)}
                      onChange={(e) => setScheduledFor(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl mb-2"
                      style={{ backgroundColor: translucidToUse }}
                      aria-invalid={scheduleOutOfHours}
                    />
                    {scheduleOutOfHours && (
                      <p className="text-sm text-red-500 -mt-1 mb-2">
                        Fora do horário de funcionamento. Escolha outro horário.
                      </p>
                    )}
                  </div>
                )}
                {comandaMode ? (
                  <>
                    <p
                      className="rounded-xl p-3 text-sm"
                      style={{ backgroundColor: translucidToUse }}
                    >
                      {comandaInfo
                        ? `O pedido vai para a conta da ${comandaInfo.label}. O pagamento é feito no fechamento da comanda.`
                        : "Ao confirmar, mostre o QR Code da sua comanda para a câmera. O pagamento é feito no fechamento da comanda."}
                    </p>
                    <p className="mt-2">
                      Valor do pedido:{" "}
                      <strong>{formatCurrency(drawerTotal, menu?.currency)}</strong>
                    </p>
                    <button
                      onClick={confirmComandaOrder}
                      className="cursor-pointer hover:opacity-90 py-2 px-4 font-bold transition rounded-full"
                      style={{
                        backgroundColor: menu.details_color,
                        color: getContrastTextColor(menu.details_color),
                      }}
                    >
                      {comandaInfo ? "Confirmar pedido" : "Ler comanda e confirmar"}
                    </button>
                  </>
                ) : (
                <>
                  <div>
                    <label className="block text-sm font-medium">
                      Forma de pagamento:
                    </label>
                    <div className="flex flex-wrap gap-4 mt-1 mb-2">
                      {availablePaymentsOptions.map((option) => (
                        <label
                          key={option.id}
                          className="flex items-center space-x-2 cursor-pointer"
                        >
                          <input
                            type="radio"
                            name="payment"
                            value={option.id}
                            checked={selectedPayment === option.id}
                            onChange={() => setSelectedPayment(option.id)}
                            className="peer appearance-none w-6 h-6 border-2 rounded-full transition-all duration-150 flex items-center justify-center relative"
                            style={{
                              borderColor: grayToUse,
                              color: grayToUse,
                              backgroundColor:
                                selectedPayment === option.id
                                  ? menu.details_color
                                  : "transparent",
                            }}
                          />
                          <span
                            className="relative after:content-['✓'] after:absolute after:text-sm after:font-bold after:top-[3px] after:left-[-25px] peer-checked:after:opacity-100 after:opacity-0 after:text-[var(--check-color)] transition-opacity duration-150"
                            style={{ "--check-color": grayToUse }}
                          >
                            {option.label}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <p className="mt-2">
                    Valor final:{" "}
                    <strong>
                      {formatCurrency(drawerTotal, menu?.currency)}
                    </strong>
                  </p>
                  <button
                    onClick={() => {
                      if (selectedPayment === "cash") {
                        saveCustomerInfo();
                        if (!validateCustomerFields()) return;
                        if (!selectedPayment) {
                          customAlert(
                            "Selecione a forma de pagamento",
                            "error",
                          );
                          return;
                        }
                        setPurchaseStage("cashChange");
                        return;
                      }

                      confirmPurchase();
                    }}
                    className="cursor-pointer hover:opacity-90 py-2 px-4 font-bold transition rounded-full disabled:opacity-50"
                    style={{
                      backgroundColor: menu.details_color,
                      color: getContrastTextColor(menu.details_color),
                    }}
                  >
                    Confirmar
                  </button>
                </>
                )}
              </div>
            ) : purchaseStage === "scanComanda" ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-center" style={{ color: grayToUse }}>
                  Aponte o QR Code da comanda para a câmera para enviar o pedido.
                </p>
                <QrScanner key={scanKey} onResult={onComandaScanned} color={menu.details_color} />
                <button
                  onClick={() => setPurchaseStage("costumerInfos")}
                  className="cursor-pointer py-2 px-4 rounded-full font-semibold"
                  style={{ backgroundColor: translucidToUse }}
                >
                  Voltar
                </button>
              </div>
            ) : purchaseStage === "cashChange" ? (
              <div className="flex flex-col gap-3">
                <p style={{ color: grayToUse }} className="text-sm">
                  Total do pedido:{" "}
                  <strong style={{ color: foregroundToUse }}>
                    {formatCurrency(drawerTotal, menu?.currency)}
                  </strong>
                </p>

                <label className="block text-sm font-medium">
                  Precisa de troco?
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setNeedsChange(true)}
                    className="flex-1 py-2 rounded-full font-semibold cursor-pointer transition"
                    style={{
                      backgroundColor:
                        needsChange === true
                          ? menu.details_color
                          : translucidToUse,
                      color:
                        needsChange === true
                          ? getContrastTextColor(menu.details_color)
                          : foregroundToUse,
                    }}
                  >
                    Sim
                  </button>
                  <button
                    onClick={() => {
                      setNeedsChange(false);
                      setChangeForAmount("");
                    }}
                    className="flex-1 py-2 rounded-full font-semibold cursor-pointer transition"
                    style={{
                      backgroundColor:
                        needsChange === false
                          ? menu.details_color
                          : translucidToUse,
                      color:
                        needsChange === false
                          ? getContrastTextColor(menu.details_color)
                          : foregroundToUse,
                    }}
                  >
                    Não
                  </button>
                </div>

                {needsChange === true && (
                  <div>
                    <label className="block text-sm font-medium">
                      Troco para quanto?
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="Ex: 50,00"
                      value={changeForAmount}
                      onChange={(e) => setChangeForAmount(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl"
                      style={{ backgroundColor: translucidToUse }}
                    />
                  </div>
                )}

                <button
                  onClick={confirmCashChange}
                  className="cursor-pointer hover:opacity-90 py-2 px-4 font-bold transition rounded-full mt-2"
                  style={{
                    backgroundColor: menu.details_color,
                    color: getContrastTextColor(menu.details_color),
                  }}
                >
                  Confirmar
                </button>
              </div>
            ) : purchaseStage === "confirmingTable" ? (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <FaSpinner
                  className="animate-spin text-2xl"
                  style={{ color: menu.details_color }}
                />
                <p style={{ color: grayToUse }} className="text-sm">
                  Enviando seu pedido para a {tableInfo?.label || "mesa"}...
                </p>
              </div>
            ) : purchaseStage === "sendPix" ? (
              <div >
                <p style={{ color: grayToUse }} className="text-center text-sm">
                  Chave PIX:
                </p>
                <div
                  className="cursor-pointer rounded-full text-sm p-2 flex items-center justify-center gap-2 text-center hover:opacity-80 transition mt-1"
                  style={{ backgroundColor: translucidToUse }}
                  onClick={() =>
                    navigator.clipboard
                      .writeText(menu.pix_key)
                      .then(() => {
                        customAlert("Chave PIX copiada!");
                        setShowWhatsappButtonOnPixStage(true);
                      })
                      .catch(() => customAlert("Erro ao copiar link", "error"))
                  }
                >
                  <FaCopy />
                  {menu.pix_key}
                </div>
                <p className="text-center mt-2">
                  Valor final:{" "}
                  <strong className="text-2xl">
                    {formatCurrency(finalValue, menu?.currency)}
                  </strong>
                </p>
                <p className="text-center p-2" style={{ color: grayToUse }}>
                  {tableInfo
                    ? "Após fazer o PIX, mostre o comprovante para o estabelecimento."
                    : "Após fazer o PIX, envie o comprovante pelo WhatsApp!"}
                </p>
                {tableInfo ? (
                  showWhatsappButtonOnPixStage && (
                    <button
                      onClick={() => setPurchaseStage("tableSuccess")}
                      className="cursor-pointer w-full py-2 px-4 rounded-full font-bold text-white flex items-center justify-center gap-2 mt-2"
                      style={{ backgroundColor: menu.details_color }}
                    >
                      Concluir pedido
                    </button>
                  )
                ) : (
                  <a href={whatsappURL || "#"} rel="noopener noreferrer">
                    <span
                      className="cursor-pointer py-2 px-4 rounded-full font-bold flex items-center justify-center gap-2 mt-2"
                      style={{
                        backgroundColor: menu.details_color,
                        color: getContrastTextColor(menu.details_color),
                      }}
                    >
                      <FaWhatsapp />
                      Enviar confirmação
                    </span>
                  </a>
                )}
              </div>
            ) : purchaseStage === "pixOnline" ? (
              <div
                className="flex flex-col items-center gap-2 text-center"
                
              >
                {!pixOnline ? (
                  <FaSpinner
                    className="animate-spin text-2xl my-6"
                    style={{ color: menu.details_color }}
                  />
                ) : pixOnline.paid ? (
                  <>
                    {/* mesmo passo final do pedido comum: confirmação no WhatsApp */}
                    <p className="text-sm" style={{ color: grayToUse }}>
                      {`Pagamento recebido! Para confirmar a compra, envie a mensagem de confirmação ao WhatsApp de ${menu.title}.`}
                    </p>
                    <p className="font-semibold">
                      Total pago:{" "}
                      <strong>{formatCurrency(finalValue, menu?.currency)}</strong>
                    </p>
                    <a href={whatsappURL || "#"} rel="noopener noreferrer" className="w-full">
                      <span
                        className="cursor-pointer py-2 px-4 rounded-full font-bold flex items-center justify-center gap-2"
                        style={{
                          backgroundColor: menu.details_color,
                          color: getContrastTextColor(menu.details_color),
                        }}
                      >
                        <FaWhatsapp />
                        Enviar confirmação
                      </span>
                    </a>
                  </>
                ) : pixOnline.expired ? (
                  <>
                    <p className="text-sm" style={{ color: grayToUse }}>
                      Este Pix expirou. Gere um novo para concluir o pedido.
                    </p>
                    <button
                      onClick={() =>
                        submitOnce(async () => {
                          if (await pricesConfirmed()) await startPixOnline();
                        })
                      }
                      className="cursor-pointer w-full py-2 px-4 rounded-full font-bold"
                      style={{
                        backgroundColor: menu.details_color,
                        color: getContrastTextColor(menu.details_color),
                      }}
                    >
                      Gerar novo Pix
                    </button>
                  </>
                ) : (
                  <>
                    {pixOnline.qrCode && (
                      <img
                        src={pixOnline.qrCode}
                        alt="QR Code do Pix"
                        className="w-52 h-52 rounded-xl bg-white p-2"
                      />
                    )}
                    <p>
                      Valor:{" "}
                      <strong className="text-2xl">
                        {formatCurrency(finalValue, menu?.currency)}
                      </strong>
                    </p>
                    <button
                      onClick={() =>
                        navigator.clipboard
                          .writeText(pixOnline.emv)
                          .then(() => customAlert("Código Pix copiado!"))
                          .catch(() => customAlert("Erro ao copiar código", "error"))
                      }
                      className="cursor-pointer w-full py-2 px-4 rounded-full font-bold flex items-center justify-center gap-2"
                      style={{
                        backgroundColor: menu.details_color,
                        color: getContrastTextColor(menu.details_color),
                      }}
                    >
                      <FaCopy />
                      Copiar código Pix
                    </button>
                    <p className="text-xs flex items-center gap-2" style={{ color: grayToUse }}>
                      <FaSpinner className="animate-spin" />
                      Aguardando pagamento. Não feche esta tela.
                    </p>
                  </>
                )}
              </div>
            ) : purchaseStage === "tableSuccess" ? (
              <div
                className="flex flex-col items-center gap-2 text-center"
                
              >
                <p className="text-sm" style={{ color: grayToUse }}>
                  {counterMode
                    ? "Pedido registrado! Ele já aparece em Pedidos recebidos."
                    : lastComandaLabel
                    ? `Pedido lançado na ${lastComandaLabel} e já está na cozinha!`
                    : `Seu pedido foi enviado para a ${tableInfo?.label || "mesa"} e já está na cozinha!`}
                </p>
                {finalValue > 0 && (
                  <p className="mt-2 font-semibold">
                    Total:{" "}
                    <strong>
                      {formatCurrency(finalValue, menu?.currency)}
                    </strong>
                  </p>
                )}
                <button
                  onClick={() => resetPurchase()}
                  className="cursor-pointer w-full py-2 px-4 rounded-full font-bold text-white flex items-center justify-center gap-2 mt-2"
                  style={{ backgroundColor: menu.details_color }}
                >
                  Fechar
                </button>
              </div>
            ) : purchaseStage === "whatsapp" ? (
              <div>
                <p className="text-sm" style={{ color: grayToUse }}>
                  {`Para confirmar a compra, você deve enviar uma mensagem de confirmação ao WhatsApp de ${menu.title}`}
                </p>
                {finalValue > 0 && (
                  <p className="text-center mt-2 font-semibold">
                    Total pago:{" "}
                    <strong>
                      {formatCurrency(finalValue, menu?.currency)}
                    </strong>
                  </p>
                )}
                <a href={whatsappURL || "#"} rel="noopener noreferrer">
                  <span
                    className="cursor-pointer py-2 px-4 rounded-full font-bold flex items-center justify-center gap-2 mt-2"
                    style={{
                      backgroundColor: menu.details_color,
                      color: getContrastTextColor(menu.details_color),
                    }}
                  >
                    <FaWhatsapp />
                    Enviar confirmação
                  </span>
                </a>
              </div>
            ) : null}
            </div>

            {/* depois do pedido, abaixo do botão de confirmação: o pedido feito já entra no histórico da conta */}
            {showSignUpCta &&
              (["whatsapp", "tableSuccess"].includes(purchaseStage) ||
                (purchaseStage === "pixOnline" && pixOnline?.paid)) && (
                <div className="mt-4">
                  <SignUpCta
                    next={menuReturnPath(null)}
                    colors={signUpCtaColors}
                    title="Guarde este pedido"
                    text="Crie sua conta grátis e veja este pedido no seu histórico. Nos próximos, seus dados já vêm preenchidos."
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {billOpen && (
        <ComandaBillModal
          menu={menu}
          comanda={comandaInfo}
          loadComanda={loadComanda}
          onClose={() => setBillOpen(false)}
          bgColor={bgColor}
          foregroundToUse={foregroundToUse}
          grayToUse={grayToUse}
          translucidToUse={translucidToUse}
        />
      )}

      <MyOrdersModal
        menu={menu}
        isOpen={myOrdersOpen}
        onClose={() => setMyOrdersOpen(false)}
        foregroundToUse={foregroundToUse}
        translucidToUse={translucidToUse}
      />
    </div>,
    document.body,
  );
}
