"use client";

import { Fragment, useEffect, useState, useRef, useMemo } from "react";
import useMenu from "@/hooks/useMenu";
import { formatCurrency } from "@/lib/formatCurrency";
import { useAlert } from "@/providers/AlertProvider";
import { supabase } from "@/lib/supabaseClient";
import { updateMenuById } from "@/lib/queries/menus";
import { getOrdersSummary } from "@/lib/queries/orders";
import Loading from "@/components/Loading";
import { SkeletonList } from "@/components/Skeleton";
import { formatScheduled } from "@/lib/schedule";
import {
  FaCheck,
  FaTrash,
  FaMoneyBill,
  FaChevronDown,
  FaChevronLeft,
  FaChevronRight,
  FaPlus,
  FaSyncAlt,
  FaPhoneAlt,
  FaClipboardList,
  FaWhatsapp,
  FaPrint,
  FaLock,
  FaUtensils,
  FaMotorcycle,
  FaShoppingBag,
  FaChair,
  } from "react-icons/fa";
import GenericModal from "@/components/GenericModal";
import OrderChat from "@/components/OrderChat";
import useOrderChats from "@/hooks/useOrderChats";
import { useConfirm } from "@/providers/ConfirmProvider";
import OrdersFilter from "./components/orders/OrdersFilter";
import useModalBackHandler from "@/hooks/useModalBackHandler";
import useUser from "@/hooks/useUser";
import { LOYALTY_ROLES, isLoyaltyOn, loyaltyState } from "@/lib/loyalty";
import UpdatePlanModal from "./components/UpdatePlanModal";
import FreeOrderLimitNotice from "../components/FreeOrderLimitNotice";
import { goToPlan } from "../components/PlanLockNotice";
import { FREE_ORDER_LIMIT, isOrderLocked } from "@/consts/freeOrderLimit";
import { mapsUrl } from "@/components/AddressFields";
import PrintDocumentButton, {
  AUTO_PRINT_KEY,
  PRINT_PLAN_ROLES,
  normalizeOrderForPrint,
} from "./components/print/PrintDocumentButton";
import PrintOrderModal from "./components/print/PrintOrderModal";
import { ORDER_STATUS, ORDER_STATUS_STYLE, STAFF_PLAN_ROLES, paidPillClass } from "@/lib/staff";
import { staffApi } from "./Team";
import { IconPessoa, IconPrato } from "@/components/BrandIcons";
import Select from "@/components/Select";
import { addonName } from "@/lib/stock";

const PAGE_SIZE = 10;

// Avançar a etapa pelo painel (rótulo do botão pela etapa de destino)
const ADVANCE_LABEL = {
  preparing: "Começar preparo",
  ready: "Marcar pronto",
  out_for_delivery: "Saiu para entrega",
  delivered: "Marcar entregue",
};
const STATUS_FLOW = Object.keys(ORDER_STATUS);

// Taxa do Pix online (mesmo valor de PLATFORM_FEE_PERCENT em src/lib/validapay.js, que é só do servidor).
// A tarifa da ValidaPay sai à parte e aparece no extrato da subconta.
const PLATFORM_FEE = 0.05;

const paymentLabels = {
  pix: "Pix",
  pix_online: "Pix online (pago)",
  debit: "Débito",
  credit: "Crédito",
  cash: "Dinheiro",
  comanda: "Na comanda (paga no fechamento)",
  stripe: "Stripe",
};

const serviceIcons = {
  delivery: FaMotorcycle,
  pickup: FaShoppingBag,
  dinein: IconPrato,
  faceToFace: IconPessoa,
};

const chipClass =
  "inline-flex items-center gap-1.5 rounded-full border border-translucid bg-[var(--translucid)] px-2.5 py-1 color-gray";

// Só dígitos, com 55 quando o cliente digitou apenas DDD + número
const whatsappLink = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits.length <= 11 ? `55${digits}` : digits}`;
};

// Pedido acima do limite do Free (tasks/limite-pedidos): no lugar dos itens. O contato fica visível porque o
// cliente pode não ter enviado a mensagem do WhatsApp, e aí o dono só sabe do pedido por aqui.
const LockedOrder = ({ order, className = "" }) => {
  const link = whatsappLink(order.costumer_phone);
  return (
    <div className={`flex flex-col gap-2 rounded-xl border border-translucid p-3 text-sm ${className}`}>
      <p className="flex items-center gap-2 font-semibold">
        <FaLock className="shrink-0 text-xs opacity-70" /> Itens e endereço bloqueados
      </p>
      <p className="color-gray">
        Este pedido passou dos {FREE_ORDER_LIMIT} do mês no Free. Os detalhes estão na mensagem que o cliente envia no seu
        WhatsApp. Assine o Plus para ver aqui.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => goToPlan("plus")} className="cta-button text-sm">
          Desbloquear com o Plus
        </button>
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-xl border border-translucid bg-[var(--translucid)] px-3 py-2 font-medium transition hover:opacity-80"
          >
            <FaWhatsapp /> {order.costumer_phone}
          </a>
        )}
      </div>
    </div>
  );
};

// "14:32" se for hoje, senão "12/10 14:32"
const formatOrderTime = (value) => {
  const date = new Date(value);
  const time = date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  if (date.toDateString() === new Date().toDateString()) return time;
  return `${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ${time}`;
};

const serviceLabels = {
  delivery: "Entrega",
  pickup: "Retirada",
  dinein: "No local",
  faceToFace: "Atendimento presencial",
};

const SectionCard = ({
  title,
  subtitle,
  children,
  icon = null,
  open,
  onToggle,
  summary,
}) => (
  <section className="rounded-2xl border border-translucid bg-[var(--low-translucid)] overflow-hidden shadow-sm">
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-[var(--low-translucid)] cursor-pointer"
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon ? <div className="mt-0.5 opacity-80">{icon}</div> : null}
        <div className="min-w-0">
          <h3 className="text-base font-semibold leading-tight">{title}</h3>
          {!open && summary ? (
            <p className="mt-1 truncate text-xs color-gray">{summary}</p>
          ) : subtitle ? (
            <p className="mt-1 text-xs color-gray">{subtitle}</p>
          ) : null}
        </div>
      </div>

      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-translucid bg-translucid transition-transform ${
          open ? "rotate-180" : "rotate-0"
        }`}
      >
        <FaChevronDown className="text-xs" />
      </span>
    </button>

    <div
      className="grid transition-[grid-template-rows] duration-300 ease-in-out"
      style={{ display: "grid", gridTemplateRows: open ? "1fr" : "0fr" }}
    >
      <div className="overflow-hidden">
        <div className="border-t border-translucid p-4">{children}</div>
      </div>
    </div>
  </section>
);

const Orders = ({
  setSelectedTab,
  reloadTrigger,
  setOrderQuantityChangeTrigger,
  staff = false, // login da equipe (caixa): só os pedidos, sem as configurações do cardápio
  chatEnabled = false, // chat ativado e, no caixa, liberado pelo dono (tasks/chat)
  onChatRead,
  openOrderId = "", // id do pedido vindo da Agenda: a aba já abre com os detalhes dele
}) => {
  const { menu, loading } = useMenu();
  const { profile, loadingProfile } = useUser();
  const { chats, reload: reloadChats } = useOrderChats("menu_id", menu?.id, chatEnabled);
  const customAlert = useAlert();
  const [printUpsell, setPrintUpsell] = useState(false);
  // plano do estabelecimento: o caixa não tem profile, mas só entra com o Business do dono ativo
  const planRole = staff ? "business" : profile?.role;
  const lockRole = planRole ?? "free"; // perfil ainda carregando: pedido acima do limite não aparece nem por um instante
  const canCustomize = ["business", "enterprise", "admin", "designer"].includes(planRole);
  // etapas da equipe: Business + tela ligada na aba Equipe
  const teamPlan = STAFF_PLAN_ROLES.includes(planRole);
  const kitchenOn = teamPlan && menu?.kitchen_enabled === true;
  const deliveryOn = teamPlan && menu?.delivery_enabled === true;
  const canAssign = deliveryOn; // dono e caixa atribuem entregas
  const [couriers, setCouriers] = useState([]);
  const confirm = useConfirm();

  const [showConfig, setShowConfig] = useState(false);
  const [printOrderModalOpen, setPrintOrderModalOpen] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [orders, setOrders] = useState([]);

  // fidelidade: vendas finalizadas de cada cliente logado da página (tasks/fidelidade/fidelidade-plan.md)
  const loyalty =
    LOYALTY_ROLES.includes(planRole) && isLoyaltyOn(menu?.loyalty) ? menu.loyalty : null;
  const [loyaltyDates, setLoyaltyDates] = useState({}); // customer_id -> created_at das vendas
  // ids dos pedidos (não só dos clientes): finalizar um pedido muda a lista e recarrega a contagem
  const loyaltyKey = loyalty
    ? orders.filter((o) => o.customer_id).map((o) => `${o.id}:${o.customer_id}`).join(",")
    : "";
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [filters, setFilters] = useState({});
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [openOrderSections, setOpenOrderSections] = useState({
    cliente: false,
    pedido: false,
    itens: false,
  });

  const [openItemIndexes, setOpenItemIndexes] = useState(() => new Set());

  const [receiveOrders, setReceiveOrders] = useState(menu?.orders || "all");
  const [deliveryFeeOnSales, setDeliveryFeeOnSales] = useState(false);
  const [enabledOrders, setEnabledOrders] = useState(false);

  const [soundNewOrder, setSoundNewOrder] = useState(true);
  const [autoPrint, setAutoPrint] = useState(false);

  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summary, setSummary] = useState({
    count: 0,
    paidCount: 0,
    pendingCount: 0,
    paidTotal: 0,
    pendingTotal: 0,
    avgTicket: 0,
    lastUpdatedAt: null,
  });

  const hasMoreRef = useRef(true);
  const pageRef = useRef(0);
  const loadingRef = useRef(false);

  const filtersKey = useMemo(() => JSON.stringify(filters), [filters]);

  useEffect(() => {
    if (!menu?.id) return;
    resetAndFetch();
  }, [menu?.id, filtersKey]);

  useEffect(() => {
    hasMoreRef.current = hasMore;
  }, [hasMore]);

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  useEffect(() => {
    if (menu?.orders) {
      setReceiveOrders(menu.orders);
      setEnabledOrders(
        menu.orders === "site_whatsapp" || menu.orders === "site",
      );
    }
  }, [menu?.orders]);

  useEffect(() => {
    if (menu?.sound_new_order !== undefined) {
      setSoundNewOrder(menu.sound_new_order);
    }
  }, [menu?.sound_new_order]);

  useEffect(() => {
    if (menu?.delivery_fee_on_sales !== undefined) {
      setDeliveryFeeOnSales(menu.delivery_fee_on_sales);
    }
  }, [menu?.delivery_fee_on_sales]);

  useEffect(() => {
    if (!menu?.id || !enabledOrders) return;
    fetchSummary();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu?.id, filtersKey, enabledOrders]);

  useEffect(() => {
    if (reloadTrigger !== 0) {
      resetAndFetch();
    }
  }, [reloadTrigger]);

  const resetAndFetch = async () => {
    setOrders([]);
    setPage(0);
    setHasMore(true);
    loadingRef.current = false;
    setLoadingOrders(true);
    await fetchMore(true, filters);
    await fetchSummary(filters);
  };

  const buildOrdersQuery = (filters) => {
    let q = supabase
      .from("orders")
      .select("*", { count: "exact" })
      .eq("menu_id", menu.id);

    // oculta pedidos Stripe enquanto não pagos
    q = q.or("payment_method.neq.stripe,is_paid.eq.true");

    if (filters.isPaid === true) q = q.eq("is_paid", true);
    if (filters.isPaid === false) q = q.eq("is_paid", false);

    if (filters.deliveryType && filters.deliveryType !== "all") {
      q = q.eq("service", filters.deliveryType);
    }

    if (filters.payment && filters.payment !== "all") {
      q = q.eq("payment_method", filters.payment);
    }

    if (filters.tableOnly) {
      q = q.not("table_id", "is", null);
    }

    if (filters.status && filters.status !== "all") {
      q = q.eq("status", filters.status);
    }

    if (filters.dateFrom)
      q = q.gte("created_at", new Date(filters.dateFrom).toISOString());
    if (filters.dateTo)
      q = q.lte("created_at", new Date(filters.dateTo).toISOString());

    if (filters.search && filters.search.trim() !== "") {
      // vírgula e parênteses quebram a sintaxe do .or() do PostgREST
      const term = filters.search.trim().replace(/[,()]/g, "");
      q = q.or(
        `costumer_name.ilike.%${term}%,costumer_phone.ilike.%${term}%,id_text.ilike.${term}%`,
      );
    }

    return q.order("updated_at", { ascending: false });
  };

  const fetchMore = async (isReset = false, currentFilters = filters) => {
    if (!menu?.id) return;
    if (!hasMoreRef.current && !isReset) return;
    if (loadingRef.current) return;

    loadingRef.current = true;

    const nextPage = isReset ? 1 : pageRef.current + 1;
    const from = (nextPage - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, error, count } = await buildOrdersQuery(currentFilters).range(
      from,
      to,
    );

    if (error) {
      loadingRef.current = false;
      setLoadingOrders(false);
      return;
    }

    setTotalCount(count || 0);

    const withTotal = (data || []).map((order) => ({
      ...order,
      delivery_fee: Number(order?.delivery_fee) || 0,
    }));

    setOrders((prev) => {
      const seen = new Set(prev.map((o) => o.id));
      return [...prev, ...withTotal.filter((o) => !seen.has(o.id))];
    });

    setPage(nextPage);
    setHasMore((withTotal?.length || 0) === PAGE_SIZE);
    loadingRef.current = false;
    setLoadingOrders(false);
  };

  const fetchSummary = async (currentFilters = filters) => {
    if (!menu?.id) return;
    setSummaryLoading(true);

    try {
      // somado no banco: antes baixava todos os pedidos (com items_list) a cada atualização
      const { data, error } = await getOrdersSummary(supabase, menu.id, currentFilters);
      if (error) throw error;

      const count = Number(data?.count) || 0;
      const paidCount = Number(data?.paid_count) || 0;
      const pendingCount = Number(data?.pending_count) || 0;
      const paidTotal = Number(data?.paid_total) || 0;
      const pendingTotal = Number(data?.pending_total) || 0;
      const avgTicket = count > 0 ? (paidTotal + pendingTotal) / count : 0;
      const lastUpdatedAt = data?.last_updated_at || null;

      setTotalCount(count);
      setSummary({
        count,
        paidCount,
        pendingCount,
        paidTotal,
        pendingTotal,
        avgTicket,
        lastUpdatedAt,
      });
    } catch (error) {
      console.error(error);
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleChangeOrders = async (value) => {
    setReceiveOrders(value);
    setEnabledOrders(value === "site" || value === "site_whatsapp");

    const { error } = await updateMenuById(supabase, menu.id, { orders: value });

    if (error)
      customAlert("Erro ao atualizar configuração de pedidos.", "error");
    else customAlert("Preferência de pedidos atualizada!", "success");
  };

  const togglePaid = async (id, current) => {
    const { error } = await supabase
      .from("orders")
      .update({ is_paid: !current })
      .eq("id", id);
    if (error) return customAlert("Erro ao atualizar pagamento", "error");

    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, is_paid: !current } : o)),
    );
    fetchSummary();
  };

  // Avança ou volta a etapa do pedido (voltar desfaz um clique errado; o pedido reaparece na tela da cozinha/entregas)
  const changeStatus = async (order, status) => {
    const { error } = await supabase
      .from("orders")
      .update({ status })
      .eq("id", order.id);
    if (error) return customAlert("Erro ao atualizar pedido", "error");

    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? { ...o, status } : o)),
    );
    customAlert(`Pedido em "${ORDER_STATUS[status]}"`, "success");
  };

  useEffect(() => {
    if (!canAssign) return;
    // o caixa lê os colegas direto (RLS: mesma equipe); o dono pela API da aba Equipe
    const fetchCouriers = staff
      ? supabase
          .from("menu_staff")
          .select("user_id, name, role")
          .then(({ data, error }) => {
            if (error) throw error;
            return data;
          })
      : staffApi("GET");
    fetchCouriers
      .then((list) => setCouriers(list.filter((m) => m.role === "entregador")))
      .catch((err) => console.error("Erro ao buscar entregadores:", err));
  }, [canAssign, staff]);

  // null = sem entregador (não aparece pra nenhum; com um único entregador o banco atribui a ele)
  const assignCourier = async (id, userId) => {
    // devolve o valor gravado: com um único entregador o trigger reatribui a ele
    const { data, error } = await supabase
      .from("orders")
      .update({ assigned_to: userId || null })
      .eq("id", id)
      .select("assigned_to")
      .single();
    if (error) return customAlert("Erro ao atribuir entregador", "error");
    const { assigned_to } = data;

    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, assigned_to } : o)),
    );
    customAlert(
      assigned_to ? "Entregador atribuído!" : "Entregador removido da entrega",
      "success",
    );
  };

  const handleToggleDeliveryFeeOnSales = async (value) => {
    setDeliveryFeeOnSales(value);

    const { error } = await updateMenuById(supabase, menu.id, { delivery_fee_on_sales: value });

    if (error) {
      customAlert(
        "Erro ao atualizar configuração da taxa de entrega.",
        "error",
      );
      setDeliveryFeeOnSales(!value);
    } else {
      customAlert("Configuração de taxa de entrega atualizada!", "success");
    }
  };

  useEffect(() => {
    try {
      setAutoPrint(localStorage.getItem(AUTO_PRINT_KEY) === "1");
    } catch {}
  }, []);

  const handleToggleAutoPrint = (value) => {
    if (value && !PRINT_PLAN_ROLES.includes(planRole)) return setPrintUpsell(true);
    setAutoPrint(value);
    try {
      localStorage.setItem(AUTO_PRINT_KEY, value ? "1" : "0");
    } catch {}
  };

  const handleToggleSoundNewOrder = async (value) => {
    setSoundNewOrder(value);

    const { error } = await updateMenuById(supabase, menu.id, { sound_new_order: value });

    if (error) {
      customAlert("Erro ao atualizar som de pedidos.", "error");
      setSoundNewOrder(!value);
    } else {
      customAlert("Configuração de som atualizada!", "success");
    }
  };

  useEffect(() => {
    if (!loyaltyKey || !menu?.id) return;
    const ids = [...new Set(loyaltyKey.split(",").map((k) => k.split(":")[1]))];
    supabase
      .from("sales")
      .select("customer_id, created_at")
      .eq("menu_id", menu.id)
      .in("customer_id", ids)
      .then(({ data, error }) => {
        if (error) return console.warn("[fidelidade] contagem indisponível:", error.message);
        const dates = Object.fromEntries(ids.map((id) => [id, []]));
        for (const s of data || []) dates[s.customer_id].push(s.created_at);
        setLoyaltyDates(dates);
      });
  }, [loyaltyKey, menu?.id]);

  const finalizeOrder = async (id) => {
    const ok = await confirm("Quer mesmo finalizar esse pedido?", { tone: "confirm" });
    if (!ok) return;

    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .single();
    if (fetchError || !order) {
      return customAlert("Erro ao localizar pedido", "error");
    }

    const subtotal = computeSubtotal(order);
    const deliveryFee =
      deliveryFeeOnSales && order.service === "delivery"
        ? Number(order.delivery_fee) || 0
        : 0;
    const grossTotal = subtotal - computeDiscount(order) + deliveryFee;

    const isStripeWithNet =
      order.payment_method === "stripe" && order.net_total != null;
    const netTotal = isStripeWithNet ? Number(order.net_total) : null;

    // total principal continua sendo o bruto (mantém compatibilidade com relatórios existentes)
    const sale = {
      menu_id: order.menu_id,
      costumer_name: order.costumer_name,
      costumer_phone: order.costumer_phone,
      payment_method: order.payment_method,
      service: order.service,
      items_list: order.items_list,
      created_at: order.created_at,
      updated_at: new Date().toISOString(),
      total: grossTotal,
      delivery_fee: deliveryFee,
      net_total: netTotal,
    };
    // customer_id conta a compra na fidelidade (tasks/fidelidade/fidelidade.sql). Sem a coluna, grava sem ele:
    // a venda nunca se perde por causa da fidelidade
    // order_id: o link do pedido no WhatsApp continua abrindo depois de finalizado (tasks/acompanhar-pedido)
    const withCustomer = order.customer_id ? { ...sale, customer_id: order.customer_id } : sale;
    // endereço da entrega: a venda continua imprimindo com endereço depois de finalizada.
    // Sem as colunas address/neighborhood em sales, grava sem elas
    const addressFields =
      order.service === "delivery" ? { address: order.address, neighborhood: order.neighborhood } : null;
    let { error: insertError } = await supabase
      .from("sales")
      .insert([{ ...withCustomer, ...addressFields, order_id: order.id }]);
    if (addressFields && insertError && ["PGRST204", "42703"].includes(insertError.code)) {
      console.warn("[venda] gravando sem endereço:", insertError.message);
      ({ error: insertError } = await supabase
        .from("sales")
        .insert([{ ...withCustomer, order_id: order.id }]));
    }
    if (insertError && ["PGRST204", "42703"].includes(insertError.code)) {
      console.warn("[venda] gravando sem order_id:", insertError.message);
      ({ error: insertError } = await supabase.from("sales").insert([withCustomer]));
    }
    if (order.customer_id && insertError && ["PGRST204", "42703", "42501"].includes(insertError.code)) {
      console.warn("[venda] gravando sem customer_id:", insertError.message);
      ({ error: insertError } = await supabase.from("sales").insert([sale]));
    }

    if (insertError) {
      console.error(insertError);
      return customAlert("Erro ao registrar venda", "error");
    }

    const { error: deleteError } = await supabase
      .from("orders")
      .delete()
      .eq("id", id);
    if (deleteError) {
      return customAlert("Erro ao excluir pedido", "error");
    }

    customAlert("Pedido finalizado e registrado como venda!", "success");
    setOrderQuantityChangeTrigger((prev) => prev + 1); // Trigger para atualizar a quantidade de pedidos no Dashboard
    resetAndFetch();
  };

  const deleteOrder = async (id) => {
    const ok = await confirm("Quer mesmo excluir esse pedido?");
    if (!ok) return;

    const { error } = await supabase.from("orders").delete().eq("id", id);
    if (error) return customAlert("Erro ao excluir pedido", "error");

    customAlert("Pedido excluído com sucesso!", "success");
    setOrderQuantityChangeTrigger((prev) => prev + 1); // Trigger para atualizar a quantidade de pedidos no Dashboard
    resetAndFetch();
  };

  // Exclui todos os pedidos visíveis do cardápio, ignorando os filtros da tela
  const deleteAllOrders = async () => {
    // sem a tabela que guarda a cópia do cliente (tasks/acompanhar-pedido/pedidos-excluidos.sql), não apaga nada
    const { error: historyError } = await supabase
      .from("customer_deleted_orders")
      .select("id")
      .limit(1);
    if (historyError) {
      console.error("[pedidos] histórico do cliente indisponível:", historyError.message);
      return customAlert("Não foi possível excluir: o histórico dos clientes não está disponível.", "error");
    }

    const { data, count, error: fetchError } = await supabase
      .from("orders")
      .select("created_at", { count: "exact" })
      .eq("menu_id", menu.id)
      .or("payment_method.neq.stripe,is_paid.eq.true")
      .order("created_at", { ascending: false })
      .limit(1);
    if (fetchError) return customAlert("Erro ao buscar pedidos", "error");
    if (!data.length) return customAlert("Não há pedidos para excluir.", "info");

    const ok = await confirm(
      `Quer mesmo excluir TODOS os pedidos (${count})? Isso ignora os filtros e inclui pedidos pagos, agendados e de comandas abertas. Eles não viram vendas e não dá para desfazer.`,
      { delay: 5 },
    );
    if (!ok) return;

    // só até o mais recente contado acima: pedido que chegar durante a confirmação não é apagado
    const { error } = await supabase
      .from("orders")
      .delete()
      .eq("menu_id", menu.id)
      .or("payment_method.neq.stripe,is_paid.eq.true")
      .lte("created_at", data[0].created_at);
    if (error) return customAlert("Erro ao excluir pedidos", "error");

    customAlert("Todos os pedidos foram excluídos!", "success");
    setOrderQuantityChangeTrigger((prev) => prev + 1);
    resetAndFetch();
  };

  const deleteItem = async (i) => {
    const ok = await confirm("Quer mesmo remover esse item?");
    if (!ok) return;

    const updated = [...(selectedOrder.items_list || [])];
    updated.splice(i, 1);
    setSelectedOrder({ ...selectedOrder, items_list: updated });

    setOpenItemIndexes((prev) => {
      const next = new Set();
      prev.forEach((idx) => {
        if (idx < i) next.add(idx);
        else if (idx > i) next.add(idx - 1);
        // idx === i é o item removido, não entra
      });
      return next;
    });

    customAlert("Item removido do pedido", "success");
  };

  const openOrderModal = (order) => {
    setSelectedOrder(order);
    setOrderModalOpen(true);
    setOpenOrderSections({ cliente: false, pedido: false, itens: false });
    setOpenItemIndexes(new Set());
  };

  // link do pedido no WhatsApp (/pedido/<id>) chega como ?pedido=<id>, e a Agenda manda openOrderId: abre o pedido direto
  useEffect(() => {
    if (!menu?.id) return;
    const url = new URL(window.location.href);
    const id = url.searchParams.get("pedido") || openOrderId;
    if (!id) return;
    url.searchParams.delete("pedido");
    window.history.replaceState(null, "", url);
    supabase
      .from("orders")
      .select("*")
      .eq("id", id)
      .eq("menu_id", menu.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) openOrderModal({ ...data, delivery_fee: Number(data.delivery_fee) || 0 });
        else customAlert("Esse pedido já foi finalizado ou excluído.", "info");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu?.id]);

  const toggleOrderSection = (key) => {
    setOpenOrderSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleItemOpen = (i) => {
    setOpenItemIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const computeSubtotal = (order) => {
    if (!order) return 0;

    return (order.items_list || []).reduce((acc, it) => {
      const qty = Number(it.qty) || 0;
      const unit = Number(it.price) || 0;
      const base = unit * qty;
      const addsUnit = (it.additionals || []).reduce(
        (sa, a) => sa + (Number(a.price) || 0),
        0,
      );
      const adds = addsUnit * qty;
      return acc + base + adds;
    }, 0);
  };

  const computeDeliveryFee = (order) => {
    if (!order) return 0;
    if (order.service !== "delivery") return 0;
    return Number(order?.delivery_fee) || 0;
  };

  // desconto (combo/cupom) gravado no pedido, nunca maior que o subtotal
  const computeDiscount = (order) =>
    Math.min(Number(order?.discount) || 0, computeSubtotal(order));

  const computeTotalWithDelivery = (order) => {
    const subtotal = computeSubtotal(order);
    const delivery = computeDeliveryFee(order);
    return subtotal - computeDiscount(order) + delivery;
  };

  const paidPct =
    summary.count > 0
      ? Math.round((summary.paidCount / summary.count) * 100)
      : 0;

  useModalBackHandler(orderModalOpen, () => setOrderModalOpen(false));

  if (loading) return <Loading />;
  if (!menu) return <p>Você ainda não criou seu cardápio.</p>;

  return (
    <div className="px-4 sm:px-2 lg:grid">
      <div className="md:m-auto lg:m-2 lg:w-[calc(100%-30dvw+16px)] min-h-[calc(100dvh-110px)] overflow-y-auto rounded-2xl">
        <div className="mb-4 flex items-center gap-3">
          <h2 className="font-semibold">Pedidos recebidos</h2>
          <button
            type="button"
            className="cursor-pointer rounded-full p-2 opacity-80 transition hover:opacity-100"
            onClick={() => resetAndFetch()}
            title="Atualizar pedidos"
          >
            <FaSyncAlt />
          </button>
          {/* pedido de balcão/telefone: usa o próprio cardápio (itens, combos, cupons e estoque já tratados lá) no modo balcão */}
          {enabledOrders && menu?.slug && (
            <a
              href={`/menu/${menu.slug}?balcao=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto flex items-center gap-2 rounded-full bg-azul px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <FaPlus /> Novo pedido
            </a>
          )}
        </div>

        {/* só o dono: atalhos da equipe e configurações do cardápio */}
        {!staff && (
          <>
        <FreeOrderLimitNotice menuId={menu.id} reloadKey={reloadTrigger} />

        {/* atalhos de operação da equipe (Business, telas ligadas na aba Equipe) */}
        {(kitchenOn || deliveryOn) && (
          <div className="mb-4 flex gap-2">
            {[
              kitchenOn && { tab: "kitchen", Icon: FaUtensils, label: "Cozinha" },
              deliveryOn && { tab: "delivery", Icon: FaMotorcycle, label: "Entregas" },
            ]
              .filter(Boolean)
              .map(({ tab, Icon, label }) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSelectedTab(tab)}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-translucid bg-[var(--low-translucid)] px-3 py-2 text-sm font-semibold transition hover:bg-[var(--translucid)]"
                >
                  <Icon /> {label}
                </button>
              ))}
          </div>
        )}

        <div className="mb-2 flex items-center justify-between gap-3">
          <button
            onClick={() => setShowConfig(!showConfig)}
            className="flex cursor-pointer items-center gap-2 color-gray"
          >
            Configurar pedidos
            <span
              className={`transition-transform ${showConfig ? "rotate-180" : ""}`}
            >
              <FaChevronDown />
            </span>
          </button>
          {enabledOrders && (
            <button
              type="button"
              onClick={deleteAllOrders}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-translucid px-3 py-2 text-sm color-gray transition hover:border-bite/30 hover:bg-bite/10 hover:text-brand-red"
            >
              <FaTrash /> Excluir todos
            </button>
          )}
        </div>

        <div
          className={`${showConfig ? "h-auto border p-3 sm:p-4" : "h-0"} max-w-[calc(100%-6px)] overflow-hidden rounded-2xl border-translucid bg-translucid transition-all duration-500`}
        >
          <p className="mb-2 text-sm font-medium">Personalização</p>

          <div className="flex flex-col gap-1">
            {[
              {
                Icon: FaWhatsapp,
                title: "Mensagem do WhatsApp",
                desc: "Personalize o texto que o cliente envia",
                onClick: () => setSelectedTab("whatsappMessage"),
              },
              {
                Icon: FaPrint,
                title: "Ordem da impressão",
                desc: "Escolha a ordem das informações impressas",
                onClick: () => setPrintOrderModalOpen(true),
              },
            ].map(({ Icon, title, desc, onClick }) => (
              <button
                key={title}
                type="button"
                onClick={onClick}
                className="flex min-w-0 cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition hover:bg-[var(--translucid)]"
              >
                <Icon className="shrink-0 opacity-80" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold leading-tight">{title}</span>
                  <span className="mt-0.5 block text-xs leading-snug color-gray">{desc}</span>
                </span>
                {!canCustomize && (
                  <span
                    title="Plano Business"
                    className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--translucid)] px-2 py-1 text-xs color-gray"
                  >
                    <FaLock className="text-[10px]" />
                    <span className="hidden xs:inline">Business</span>
                  </span>
                )}
              </button>
            ))}
          </div>

          <hr className="my-3 border-translucid" />

          <p className="mb-3 text-sm font-medium">Receber pedidos</p>

          <label className="mb-2 flex cursor-pointer items-center gap-3">
            <span className="switch">
              <input
                type="radio"
                name="orders"
                value="site_whatsapp"
                checked={receiveOrders === "site_whatsapp"}
                onChange={() => handleChangeOrders("site_whatsapp")}
              />
              <span className="slider" />
            </span>
            <span>No site e no WhatsApp</span>
          </label>

          <label className="mb-2 flex cursor-pointer items-center gap-3">
            <span className="switch">
              <input
                type="radio"
                name="orders"
                value="whatsapp"
                checked={receiveOrders === "whatsapp"}
                onChange={() => handleChangeOrders("whatsapp")}
              />
              <span className="slider" />
            </span>
            <span>Apenas no WhatsApp</span>
          </label>

          <label className="mb-2 flex cursor-pointer items-center gap-3">
            <span className="switch">
              <input
                type="radio"
                name="orders"
                value="none"
                checked={receiveOrders === "none"}
                onChange={() => handleChangeOrders("none")}
              />
              <span className="slider" />
            </span>
            <span>Não receber pedidos</span>
          </label>

          <hr className="my-3 border-translucid" />

          <p className="mb-2 text-sm font-medium">Taxa de entrega</p>

          <label className="flex items-center gap-2">
            <span className="switch">
              <input
                type="checkbox"
                checked={deliveryFeeOnSales}
                onChange={(e) =>
                  handleToggleDeliveryFeeOnSales(e.target.checked)
                }
              />
              <span className="slider"></span>
            </span>
            <span>Contar taxa de entrega como venda</span>
          </label>

          <p className="mt-2 text-xs color-gray">
            Se ativado, a taxa de entrega será somada ao total das vendas
            registradas.
          </p>

          <hr className="my-3 border-translucid" />

          <p className="mb-2 text-sm font-medium">Som de novos pedidos</p>

          <label className="flex items-center gap-2">
            <span className="switch">
              <input
                type="checkbox"
                checked={soundNewOrder}
                onChange={(e) => handleToggleSoundNewOrder(e.target.checked)}
              />
              <span className="slider"></span>
            </span>

            <span>Emitir som ao receber pedido</span>
          </label>

          <p className="mt-2 text-xs color-gray">
            Quando ativado, o sistema tocará um som ao chegar um novo pedido.
          </p>

          <hr className="my-3 border-translucid" />

          <p className="mb-2 text-sm font-medium">Impressão automática</p>

          <label className="flex items-center gap-2">
            <span className="switch">
              <input
                type="checkbox"
                checked={autoPrint}
                onChange={(e) => handleToggleAutoPrint(e.target.checked)}
              />
              <span className="slider"></span>
            </span>

            <span>Imprimir pedidos automaticamente</span>
          </label>

          <p className="mt-2 text-xs color-gray">
            Vale só neste aparelho: ative no computador ligado à impressora e deixe o painel aberto. A impressão
            abre sozinha ao chegar um pedido, com o papel e o estilo da última impressão. Para imprimir sem
            confirmar, abra o Chrome com a opção --kiosk-printing.
          </p>
        </div>
          </>
        )}

        {!enabledOrders ? (
          <p className="p-6 text-center color-gray">
            Os pedidos no site estão desabilitados.
          </p>
        ) : (
          <div>
            <OrdersFilter
              onChange={setFilters}
              statusOptions={
                kitchenOn || deliveryOn || !teamPlan
                  ? Object.entries(ORDER_STATUS).filter(
                      ([value]) =>
                        deliveryOn ||
                        !teamPlan ||
                        !["out_for_delivery", "delivered"].includes(value),
                    )
                  : null
              }
            />

            {orders.length === 0 && loadingOrders ? (
              <SkeletonList count={4} className="h-44 rounded-2xl" gap="space-y-4" />
            ) : orders.length === 0 ? (
              <p className="p-6 text-center color-gray">
                Nenhum pedido encontrado com esses filtros.
              </p>
            ) : (
              <div className="space-y-4">
                {orders.map((order) => {
                  const total = computeTotalWithDelivery(order);
                  const subtotal = computeSubtotal(order);
                  const deliveryFee = computeDeliveryFee(order);
                  const discount = computeDiscount(order);
                  const items = order.items_list || [];
                  const locked = isOrderLocked(order, lockRole);
                  const ServiceIcon = serviceIcons[order.service] || FaShoppingBag;

                  // etapas que fazem sentido pra este pedido: no Business, conforme as telas da equipe ligadas;
                  // nos outros planos o dono avança tudo por aqui (o cliente acompanha em /conta)
                  const isDelivery = order.service === "delivery";
                  const steps = teamPlan
                    ? [
                        "received",
                        ...(kitchenOn ? ["preparing", "ready"] : []),
                        ...(deliveryOn && isDelivery
                          ? ["out_for_delivery", "delivered"]
                          : []),
                      ]
                    : isDelivery
                      ? ["received", "preparing", "out_for_delivery", "delivered"]
                      : ["received", "preparing", "ready"];
                  const stepIndex = steps.indexOf(order.status);
                  const showSteps = steps.length > 1;
                  const statusStyle = ORDER_STATUS_STYLE[order.status] ?? ORDER_STATUS_STYLE.received;
                  // etapa anterior/próxima entre as do card (cobre status fora da lista, ex.: "ready" com a cozinha desligada)
                  const nextStatus = steps.find(
                    (st) =>
                      STATUS_FLOW.indexOf(st) >
                      STATUS_FLOW.indexOf(order.status),
                  );
                  const prevStatus = [...steps].reverse().find(
                    (st) =>
                      STATUS_FLOW.indexOf(st) <
                      STATUS_FLOW.indexOf(order.status),
                  );
                  const showCourier =
                    canAssign &&
                    couriers.length > 0 &&
                    order.service === "delivery" &&
                    order.status !== "delivered";

                  return (
                    <div
                      key={order.id}
                      className={`overflow-hidden rounded-2xl border border-translucid border-l-2 bg-translucid shadow-sm transition hover:shadow-md ${
                        order.is_paid ? "border-l-green-500" : "border-l-yellow-500"
                      }`}
                    >
                      {/* cabeçalho: identificação + total */}
                      <div className="flex items-start justify-between gap-3 p-4 pb-3">
                        <div className="min-w-0">
                          <div className="flex items-baseline gap-2">
                            <p className="text-2xl font-bold leading-none">
                              Nº {order.order_number ?? "—"}
                            </p>
                            <p className="text-xs color-gray">
                              #{order?.id?.slice(0, 6)}
                            </p>
                            {showSteps && (
                              <span className={`self-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusStyle.pill}`}>
                                {ORDER_STATUS[order.status] ?? "—"}
                              </span>
                            )}
                          </div>
                          <p className="mt-1.5 truncate text-base font-semibold">
                            {order.costumer_name || "Cliente"}
                          </p>
                          <p className="text-xs color-gray">
                            {formatOrderTime(order.updated_at)}
                          </p>
                          {order.scheduled_for && (
                            <span className="mt-1 inline-flex rounded-full bg-brand-red/12 px-2.5 py-1 text-xs font-semibold text-brand-red">
                              📅 Agendado para {formatScheduled(order.scheduled_for)}
                            </span>
                          )}
                          {loyalty && loyaltyDates[order.customer_id] && (() => {
                            // ponytail: dois pedidos abertos do mesmo cliente com prêmio liberado mostram o aviso nos dois
                            const st = loyaltyState(loyaltyDates[order.customer_id], loyalty);
                            return st.ready ? (
                              <span className="mt-1 inline-flex rounded-full bg-st-done/12 px-2.5 py-1 text-xs font-semibold text-st-done">
                                🎁 Fidelidade: esta compra usa o prêmio {loyalty.reward}
                              </span>
                            ) : (
                              <p className="text-xs color-gray">
                                Fidelidade: {st.done} de {loyalty.goal}
                              </p>
                            );
                          })()}
                          
                        </div>

                        <div className="shrink-0 text-right">
                          <p className="text-xl font-bold leading-none">
                            {formatCurrency(total, menu?.currency)}
                          </p>
                          <span className={`mt-2 ${paidPillClass(order.is_paid)}`}>
                            {order.is_paid ? "Pago" : "Pendente"}
                          </span>
                        </div>
                      </div>

                      {/* serviço, mesa, pagamento, troco */}
                      <div className="flex flex-wrap gap-1.5 px-4 pb-3 text-xs">
                        <span className={chipClass}>
                          <ServiceIcon />
                          {serviceLabels[order.service] || "Não informado"}
                        </span>
                        {order.table_label && (
                          <span className={chipClass}>
                            <FaChair />
                            {order.table_label}
                          </span>
                        )}
                        <span className={chipClass}>
                          <FaMoneyBill />
                          {paymentLabels[order.payment_method] || "Não informado"}
                        </span>
                        {order.change_requested && (
                          <span className={chipClass}>
                            Troco para{" "}
                            {formatCurrency(order.change_for_amount, menu?.currency)}
                          </span>
                        )}
                      </div>

                      {/* etapas do pedido (todos os planos) e entregador (Business) */}
                      {(showSteps || showCourier) && (
                        <div className="mx-4 mb-3 flex flex-col gap-2 rounded-xl bg-[var(--low-translucid)] p-3">
                          {showSteps && (
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center gap-3">
                                <button
                                  type="button"
                                  disabled={!prevStatus}
                                  onClick={() => changeStatus(order, prevStatus)}
                                  title={prevStatus ? `Voltar para "${ORDER_STATUS[prevStatus]}"` : undefined}
                                  aria-label="Voltar etapa"
                                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-translucid bg-[var(--translucid)] text-sm transition hover:opacity-80 disabled:cursor-default disabled:opacity-30"
                                >
                                  <FaChevronLeft />
                                </button>

                                <div className="flex flex-1 items-center">
                                  {steps.map((step, i) => (
                                    <Fragment key={step}>
                                      {i > 0 && (
                                        <span
                                          className={`h-1 flex-1 rounded-full ${
                                            i <= stepIndex
                                              ? "bg-[var(--gray)]"
                                              : "bg-[var(--translucid)]"
                                          }`}
                                        />
                                      )}
                                      {i === stepIndex && step === "delivered" ? (
                                        <span
                                          title={ORDER_STATUS[step]}
                                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] text-white ${statusStyle.dot}`}
                                        >
                                          <FaCheck />
                                        </span>
                                      ) : (
                                        <span
                                          title={ORDER_STATUS[step]}
                                          className={`h-3 w-3 shrink-0 rounded-full border ${
                                            i < stepIndex
                                              ? "border-transparent bg-[var(--gray)]"
                                              : i === stepIndex
                                                ? `border-transparent ring-4 ${statusStyle.dot} ${statusStyle.ring}`
                                                : "border-[var(--gray)] opacity-40"
                                          }`}
                                        />
                                      )}
                                    </Fragment>
                                  ))}
                                </div>

                                <button
                                  type="button"
                                  disabled={!nextStatus}
                                  onClick={() => changeStatus(order, nextStatus)}
                                  title={nextStatus ? ADVANCE_LABEL[nextStatus] : undefined}
                                  aria-label="Avançar etapa"
                                  className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-translucid bg-[var(--translucid)] text-sm transition hover:opacity-80 disabled:cursor-default disabled:opacity-30"
                                >
                                  <FaChevronRight />
                                </button>
                              </div>

                              <p className="text-center text-xs">
                                <span className="font-semibold">
                                  {ORDER_STATUS[order.status] ?? "—"}
                                </span>
                                {nextStatus && (
                                  <span className="color-gray">
                                    {" "}· próximo: {ORDER_STATUS[nextStatus]}
                                  </span>
                                )}
                              </p>
                            </div>
                          )}

                          {showCourier && (
                            <label className="flex items-center gap-2 text-sm">
                              <FaMotorcycle className="shrink-0 opacity-70" />
                              <span className="color-gray">Entregador</span>
                              <Select
                                value={order.assigned_to ?? ""}
                                onChange={(v) => assignCourier(order.id, v)}
                                className={`min-w-0 flex-1 rounded-xl border bg-translucid p-1.5 ${
                                  order.assigned_to
                                    ? "border-[var(--translucid)]"
                                    : "border-st-wait/50"
                                }`}
                                options={[
                                  { value: "", label: "Sem entregador" },
                                  ...couriers.map((c) => ({ value: c.user_id, label: c.name })),
                                ]}
                              />
                            </label>
                          )}
                        </div>
                      )}

                      {/* itens + composição do valor */}
                      {locked ? (
                        <LockedOrder order={order} className="mx-4 mb-3" />
                      ) : (
                      <div className="mx-4 mb-3 rounded-xl border border-translucid p-3">
                        {items.length === 0 ? (
                          <p className="text-sm color-gray">Sem itens</p>
                        ) : (
                          <ul className="space-y-1 text-sm">
                            {items.slice(0, 3).map((item, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="shrink-0 font-semibold">
                                  {item.qty}x
                                </span>
                                <span className="truncate">
                                  {item.name || "Item sem nome"}
                                </span>
                              </li>
                            ))}
                            {items.length > 3 && (
                              <li className="text-xs color-gray">
                                + {items.length - 3}{" "}
                                {items.length - 3 === 1 ? "item" : "itens"}
                              </li>
                            )}
                          </ul>
                        )}

                        {(order.service === "delivery" || discount > 0 || order.payment_method === "pix_online") && (
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 border-t border-translucid pt-2 text-xs color-gray">
                            <span>
                              Subtotal {formatCurrency(subtotal, menu?.currency)}
                            </span>
                            {order.service === "delivery" && (
                              <span>
                                Entrega{" "}
                                {formatCurrency(deliveryFee, menu?.currency)}
                              </span>
                            )}
                            {discount > 0 && (
                              <span className="text-st-done">
                                Desconto -
                                {formatCurrency(discount, menu?.currency)}
                              </span>
                            )}
                            {order.payment_method === "pix_online" && (
                              <span className="font-semibold">
                                Você recebe{" "}
                                {formatCurrency(total * (1 - PLATFORM_FEE), menu?.currency)}{" "}
                                (taxa 5%: {formatCurrency(total * PLATFORM_FEE, menu?.currency)})
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      )}

                      {/* ações */}
                      <div className="flex flex-col-reverse gap-2 border-t border-translucid p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex flex-wrap gap-2">
                          {/* pedido feito sem conta não tem com quem conversar */}
                          {chatEnabled && order.customer_id && (
                            <OrderChat
                              orderId={order.id}
                              side="store"
                              title={`Pedido Nº ${order.order_number ?? "—"}${order.costumer_name ? ` · ${order.costumer_name}` : ""}`}
                              unread={chats[order.id]?.store_unread}
                              onRead={() => {
                                reloadChats();
                                onChatRead?.();
                              }}
                              className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-translucid bg-[var(--translucid)] px-3 py-2 text-sm font-medium transition hover:opacity-80"
                            />
                          )}
                          {!locked && (
                          <>
                          <button
                            onClick={() => openOrderModal(order)}
                            className="flex-1 cursor-pointer rounded-xl border border-translucid bg-[var(--translucid)] px-3 py-2 text-sm font-medium transition hover:opacity-80 sm:flex-none"
                          >
                            Ver detalhes
                          </button>
                          <PrintDocumentButton
                            document={normalizeOrderForPrint(order, {
                              deliveryFeeOnSales,
                            })}
                            currency={menu?.currency}
                            menuName={menu?.title}
                            canPrint={PRINT_PLAN_ROLES.includes(planRole)}
                            canCustomizeOrder={["business", "enterprise", "admin", "designer"].includes(planRole)}
                            onDenied={() => setPrintUpsell(true)}
                            fileNamePrefix="pedido"
                            receiptTitle="PEDIDO"
                            triggerClassName="flex cursor-pointer items-center justify-center gap-2 rounded-xl border bg-[var(--translucid)] border-translucid px-3 py-2 text-sm font-medium transition hover:opacity-80"
                          />
                          </>
                          )}
                          <button
                            onClick={() => deleteOrder(order.id)}
                            title="Excluir pedido"
                            aria-label="Excluir pedido"
                            className="flex min-h-9 cursor-pointer items-center justify-center rounded-xl border border-translucid color-gray hover:text-brand-red hover:border-bite/30 hover:bg-bite/10 px-3 text-sm transition"
                          >
                            <FaTrash />
                          </button>
                        </div>

                        {!locked && (
                        <div className="grid grid-cols-2 gap-2 sm:flex">
                          <button
                            onClick={() => togglePaid(order.id, order.is_paid)}
                            className={`flex cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition ${
                              order.is_paid
                                ? "border border-translucid bg-translucid hover:opacity-80"
                                : "bg-mostarda text-grafite hover:opacity-90"
                            }`}
                          >
                            <FaMoneyBill />
                            {order.is_paid ? "Desfazer pagamento" : "Pagar"}
                          </button>
                          <button
                            onClick={() => finalizeOrder(order.id)}
                            className="flex cursor-pointer items-center justify-center gap-2 rounded-full bg-verde px-3 py-2 text-sm font-semibold text-white transition hover:opacity-90"
                          >
                            <FaCheck /> Finalizar
                          </button>
                        </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                <div className="flex justify-center py-4">
                  {hasMore ? (
                    <button
                      onClick={() => fetchMore()}
                      disabled={loadingOrders}
                      className="cursor-pointer rounded-xl border border-translucid bg-translucid px-4 py-2 transition hover:opacity-80"
                    >
                      {loadingOrders ? "Carregando..." : "Carregar mais"}
                    </button>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {enabledOrders ? (
        <aside className="fixed right-0 hidden h-[calc(100dvh-110px)] w-[calc(30dvw-36px)] flex-col justify-between rounded-2xl border border-translucid bg-translucid p-2 shadow-[0_0_10px_var(--shadow)] lg:m-2 lg:flex">
          <div className="p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <h3 className="leading-tight font-bold">Resumo</h3>
                <p className="text-xs color-gray">FILTROS ATUAIS</p>
              </div>

              <button
                type="button"
                className="cursor-pointer rounded-full p-2 opacity-80 transition hover:opacity-100"
                onClick={() => fetchSummary()}
                title="Atualizar resumo"
              >
                <FaSyncAlt
                  className={`${summaryLoading ? "animate-spin" : ""}`}
                />
              </button>
            </div>

            {summaryLoading ? (
              <div className="space-y-2">
                <div className="h-5 w-36 rounded-xl bg-translucid animate-pulse" />
                <div className="h-10 w-full rounded-xl bg-translucid animate-pulse" />
                <div className="h-10 w-full rounded-xl bg-translucid animate-pulse" />
                <div className="h-4 w-28 rounded-xl bg-translucid animate-pulse" />
              </div>
            ) : (
              <>
                <div className="mb-3">
                  <p className="text-xs color-gray">Pedidos encontrados</p>
                  <p className="text-3xl font-bold">{summary.count}</p>
                  {summary.lastUpdatedAt ? (
                    <p className="mt-1 text-xs color-gray">
                      Última atualização:{" "}
                      {new Date(summary.lastUpdatedAt).toLocaleString("pt-BR")}
                    </p>
                  ) : null}
                </div>

                <div className="mb-4">
                  <div className="mb-1 flex items-center justify-between text-xs color-gray">
                    <span>Pagos ({summary.paidCount})</span>
                    <span>{paidPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-xl bg-translucid">
                    <div
                      className="h-full bg-st-done"
                      style={{ width: `${paidPct}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <div className="rounded-2xl border border-translucid bg-translucid p-3">
                    <p className="text-xs color-gray">Total pago</p>
                    <p className="text-xl font-semibold text-st-done">
                      {formatCurrency(summary.paidTotal, menu?.currency)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-translucid bg-translucid p-3">
                    <p className="text-xs color-gray">Total pendente</p>
                    <p className="text-xl font-semibold text-st-wait">
                      {formatCurrency(summary.pendingTotal, menu?.currency)}
                    </p>
                    <p className="mt-1 text-xs color-gray">
                      Pendentes: {summary.pendingCount}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-translucid bg-translucid p-3">
                    <p className="text-xs color-gray">Ticket médio</p>
                    <p className="text-lg font-semibold">
                      {formatCurrency(summary.avgTicket, menu?.currency)}
                    </p>
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>
      ) : null}

      {orderModalOpen && selectedOrder ? (
        <GenericModal
          title={`Pedido Nº ${selectedOrder.order_number ?? "—"}`}
          onClose={() => setOrderModalOpen(false)}
          size="xl"
        >
          {/* o link do pedido no WhatsApp também abre aqui */}
          {isOrderLocked(selectedOrder, lockRole) ? (
            <LockedOrder order={selectedOrder} />
          ) : (
          <div className="max-h-[90dvh] w-full overflow-y-auto space-y-4 scrollbar-none sm:max-h-[80vh]">
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();

                const subtotal = computeSubtotal(selectedOrder);
                const deliveryFee = computeDeliveryFee(selectedOrder);

                const { data, error } = await supabase
                  .from("orders")
                  .update({
                    costumer_name: selectedOrder.costumer_name,
                    costumer_phone: selectedOrder.costumer_phone,
                    neighborhood: selectedOrder.neighborhood ?? null,
                    address: selectedOrder.address ?? null,
                    service: selectedOrder.service,
                    payment_method: selectedOrder.payment_method,
                    items_list: selectedOrder.items_list,
                    delivery_fee: deliveryFee,
                    // total gravado acompanha a edição (a conta da comanda soma esse campo)
                    total: computeTotalWithDelivery(selectedOrder),
                  })
                  .eq("id", selectedOrder.id)
                  .select();

                console.log("DATA:", data);
                console.log("ERROR:", error);

                if (error) {
                  customAlert("Erro ao atualizar pedido", "error");
                  return;
                }

                customAlert("Pedido atualizado com sucesso!", "success");
                setOrderModalOpen(false);
                resetAndFetch();
              }}
            >
              {/* resumo só de leitura: o essencial sem precisar abrir as seções de edição abaixo */}
              <div className="rounded-2xl border border-translucid bg-[var(--low-translucid)] p-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-2xl font-bold leading-none">Nº {selectedOrder.order_number ?? "—"}</span>
                  <span className="text-xs color-gray" title={selectedOrder.id}>
                    ID #{selectedOrder.id?.slice(0, 6)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      (ORDER_STATUS_STYLE[selectedOrder.status] ?? ORDER_STATUS_STYLE.received).pill
                    }`}
                  >
                    {ORDER_STATUS[selectedOrder.status] ?? ORDER_STATUS.received}
                  </span>
                  <span className={paidPillClass(selectedOrder.is_paid)}>
                    {selectedOrder.is_paid ? "Pago" : "Pagamento pendente"}
                  </span>
                </div>

                {selectedOrder.scheduled_for && (
                  <span className="inline-flex rounded-full bg-brand-red/12 px-2.5 py-1 text-xs font-semibold text-brand-red">
                    📅 Agendado para {formatScheduled(selectedOrder.scheduled_for)}
                  </span>
                )}

                <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {[
                    ["Cliente", selectedOrder.costumer_name || "Não informado"],
                    ["Telefone", selectedOrder.costumer_phone || "Não informado"],
                    ["Tipo de pedido", serviceLabels[selectedOrder.service] || "Não informado"],
                    ["Pagamento", paymentLabels[selectedOrder.payment_method] || "Não informado"],
                    ["Recebido em", formatOrderTime(selectedOrder.created_at)],
                    ...(selectedOrder.service === "delivery"
                      ? [["Endereço", [selectedOrder.address, selectedOrder.neighborhood].filter(Boolean).join(" · ") || "Não informado"]]
                      : []),
                  ].map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-xs uppercase tracking-wide color-gray">{label}</dt>
                      <dd className="break-words font-medium">{value}</dd>
                    </div>
                  ))}
                </dl>

                <div>
                  <p className="text-xs uppercase tracking-wide color-gray">Itens</p>
                  <ul className="mt-1 space-y-1 text-sm">
                    {(selectedOrder.items_list || []).map((it, i) => (
                      <li key={i}>
                        <span className="font-semibold">{Number(it.qty) || 0}x</span> {it.name || "Item sem nome"}
                        {(it.additionals || []).length > 0 && (
                          <span className="color-gray"> · {it.additionals.map((a) => `+ ${addonName(a)}`).join(", ")}</span>
                        )}
                        {it.note ? <span className="block text-xs color-gray">Obs.: {it.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <SectionCard
                title="Cliente"
                subtitle="Dados básicos do pedido"
                icon={<FaPhoneAlt />}
                open={openOrderSections.cliente}
                onToggle={() => toggleOrderSection("cliente")}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Nome do cliente
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      value={selectedOrder.costumer_name || ""}
                      onChange={(e) =>
                        setSelectedOrder({
                          ...selectedOrder,
                          costumer_name: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Telefone
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      value={selectedOrder.costumer_phone || ""}
                      onChange={(e) =>
                        setSelectedOrder({
                          ...selectedOrder,
                          costumer_phone: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                {selectedOrder.neighborhood != null ? (
                  <div className="mt-3">
                    <label className="mb-1 block text-sm font-medium">
                      Bairro
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      placeholder="Informe o bairro"
                      value={selectedOrder.neighborhood || ""}
                      onChange={(e) =>
                        setSelectedOrder({
                          ...selectedOrder,
                          neighborhood: e.target.value,
                        })
                      }
                    />
                  </div>
                ) : null}

                {selectedOrder.address != null ? (
                  <div className="mt-3">
                    <label className="mb-1 block text-sm font-medium">
                      Endereço
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      placeholder="Informe o endereço"
                      value={selectedOrder.address || ""}
                      onChange={(e) =>
                        setSelectedOrder({
                          ...selectedOrder,
                          address: e.target.value,
                        })
                      }
                    />
                    {selectedOrder.address ? (
                      <a
                        href={mapsUrl(selectedOrder.address)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-block text-xs underline opacity-70"
                      >
                        Ver no mapa
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </SectionCard>

              <SectionCard
                title="Pedido"
                subtitle="Tipo de atendimento e pagamento"
                icon={<FaClipboardList />}
                open={openOrderSections.pedido}
                onToggle={() => toggleOrderSection("pedido")}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Serviço
                    </label>
                    <Select
                      aria-label="Serviço"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      value={selectedOrder.service || ""}
                      onChange={(v) => setSelectedOrder({ ...selectedOrder, service: v })}
                      options={[
                        { value: "delivery", label: "Entrega" },
                        { value: "pickup", label: "Retirada" },
                        { value: "dinein", label: "No local" },
                        { value: "faceToFace", label: "Atendimento presencial" },
                      ]}
                    />
                  </div>

                  {selectedOrder.table_label ? (
                    <div>
                      <label className="mb-1 block text-sm font-medium">
                        Mesa
                      </label>
                      <p className="input w-full rounded-xl bg-translucid p-3 color-gray">
                        {selectedOrder.table_label}
                      </p>
                    </div>
                  ) : null}

                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Método de pagamento
                    </label>
                    <Select
                      aria-label="Método de pagamento"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      value={selectedOrder.payment_method || ""}
                      onChange={(v) => setSelectedOrder({ ...selectedOrder, payment_method: v })}
                      options={[
                        { value: "pix", label: "Pix" },
                        { value: "debit", label: "Débito" },
                        { value: "credit", label: "Crédito" },
                        { value: "cash", label: "Dinheiro" },
                        { value: "stripe", label: "Stripe" },
                      ]}
                    />
                  </div>
                </div>
              </SectionCard>

              <SectionCard
                title="Itens"
                subtitle="Edite rapidamente o conteúdo do pedido"
                open={openOrderSections.itens}
                onToggle={() => toggleOrderSection("itens")}
              >
                <div className="space-y-4">
                  {(selectedOrder.items_list || []).map((item, i) => {
                    const isItemOpen = openItemIndexes.has(i);
                    const additionalsNames = (item.additionals || [])
                      .map(addonName)
                      .filter(Boolean)
                      .join(", ");
                    const itemSubtotal =
                      (Number(item.qty) || 0) * (Number(item.price) || 0);

                    return (
                      <div
                        key={i}
                        className="rounded-2xl border border-translucid bg-[var(--low-translucid)] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => toggleItemOpen(i)}
                          aria-expanded={isItemOpen}
                          className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-[var(--low-translucid)] cursor-pointer"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            {item.image_url ? (
                              <img
                                src={item.image_url}
                                alt={item.name}
                                className="h-12 w-12 hidden xs:block flex-shrink-0 rounded-xl object-cover"
                              />
                            ) : null}

                            <div className="min-w-0">
                              <p className="truncate font-medium">
                                {item.qty}x {item.name || "Item sem nome"}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm color-gray">
                                <span>
                                  {formatCurrency(itemSubtotal, menu?.currency)}
                                </span>
                                {additionalsNames ? (
                                  <span className="truncate">
                                    {additionalsNames}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              role="button"
                              aria-label="Remover item"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteItem(i);
                              }}
                              className="flex items-center justify-center rounded-2xl border border-translucid color-gray hover:text-brand-red hover:border-bite/30 hover:bg-bite/10 h-8 w-8 text-sm font-semibold transition hover:opacity-90 cursor-pointer"
                            >
                              <FaTrash />
                            </span>
                            <span
                              className={`flex h-8 w-8 items-center justify-center rounded-full border border-translucid bg-translucid transition-transform ${
                                isItemOpen ? "rotate-180" : "rotate-0"
                              }`}
                            >
                              <FaChevronDown className="text-xs" />
                            </span>
                          </div>
                        </button>

                        <div
                          className="grid transition-[grid-template-rows] duration-300 ease-in-out"
                          style={{
                            display: "grid",
                            gridTemplateRows: isItemOpen ? "1fr" : "0fr",
                          }}
                        >
                          <div className="overflow-hidden">
                            <div className="border-t border-translucid p-4">
                              <div className="mb-3">
                                <p className="mb-1 text-xs uppercase tracking-wide color-gray">
                                  Item
                                </p>
                                <input
                                  type="text"
                                  className="input w-full rounded-xl bg-translucid p-3 text-sm"
                                  value={item.name}
                                  onChange={(e) => {
                                    const updated = [
                                      ...selectedOrder.items_list,
                                    ];
                                    updated[i] = {
                                      ...updated[i],
                                      name: e.target.value,
                                    };
                                    setSelectedOrder({
                                      ...selectedOrder,
                                      items_list: updated,
                                    });
                                  }}
                                  placeholder="Nome do item"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                <div>
                                  <label className="mb-1 block text-sm color-gray">
                                    Quantidade
                                  </label>
                                  <input
                                    type="number"
                                    min="1"
                                    className="input w-full rounded-xl bg-translucid p-3 text-sm"
                                    value={item.qty}
                                    onChange={(e) => {
                                      const updated = [
                                        ...selectedOrder.items_list,
                                      ];
                                      updated[i] = {
                                        ...updated[i],
                                        qty: Number(e.target.value) || 0,
                                      };
                                      setSelectedOrder({
                                        ...selectedOrder,
                                        items_list: updated,
                                      });
                                    }}
                                  />
                                </div>

                                <div>
                                  <label className="mb-1 block text-sm color-gray">
                                    Preço unidade
                                  </label>
                                  <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    className="input w-full rounded-xl bg-translucid p-3 text-sm"
                                    value={item.price}
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      const updated = [
                                        ...selectedOrder.items_list,
                                      ];
                                      updated[i] = {
                                        ...updated[i],
                                        price:
                                          value === "" ? null : Number(value),
                                      };
                                      setSelectedOrder({
                                        ...selectedOrder,
                                        items_list: updated,
                                      });
                                    }}
                                  />
                                </div>

                                <div className="col-span-2 sm:col-span-1">
                                  <label className="mb-1 block text-sm color-gray">
                                    Subtotal
                                  </label>
                                  <div className="rounded-xl border border-translucid px-3 py-3 text-sm font-medium">
                                    {formatCurrency(
                                      itemSubtotal,
                                      menu?.currency,
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="mt-3">
                                <label className="mb-1 block text-sm color-gray">
                                  Observações
                                </label>
                                <textarea
                                  className="input w-full rounded-xl bg-translucid p-3 text-sm"
                                  value={item.note || ""}
                                  onChange={(e) => {
                                    const updated = [
                                      ...selectedOrder.items_list,
                                    ];
                                    updated[i] = {
                                      ...updated[i],
                                      note: e.target.value,
                                    };
                                    setSelectedOrder({
                                      ...selectedOrder,
                                      items_list: updated,
                                    });
                                  }}
                                  placeholder="Observações do item"
                                />
                              </div>

                              <div className="mt-4 rounded-xl">
                                <div className="mb-3 flex items-center justify-between gap-3">
                                  <span className="text-sm font-medium">
                                    Opções
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const updated = [
                                        ...(selectedOrder.items_list || []),
                                      ];
                                      const additionals = updated[i].additionals
                                        ? [...updated[i].additionals]
                                        : [];
                                      additionals.push({ name: "", price: 0 });
                                      updated[i] = {
                                        ...updated[i],
                                        additionals,
                                      };
                                      setSelectedOrder({
                                        ...selectedOrder,
                                        items_list: updated,
                                      });
                                    }}
                                    className="cursor-pointer rounded-full border border-info/40 text-info hover:bg-info/10 px-3 py-2 text-sm transition"
                                  >
                                    + Opção
                                  </button>
                                </div>

                                {(item.additionals || []).length === 0 ? (
                                  <p className="text-sm text-[var(--gray)]">
                                    Nenhuma opção adicionada.
                                  </p>
                                ) : (
                                  <div className="space-y-2">
                                    {(item.additionals || []).map((add, ai) => (
                                      <div
                                        key={ai}
                                        className="grid grid-cols-[minmax(0,1fr)_52px_36px] xxs:grid-cols-[minmax(0,1fr)_64px_36px] items-center gap-1.5 sm:grid-cols-[minmax(0,1fr)_110px_44px] sm:gap-2"
                                      >
                                        <div className="flex min-w-0 items-center gap-1.5">
                                        {add.qty != null && (
                                          <label
                                            className="flex flex-shrink-0 items-center gap-0.5 text-sm font-semibold color-gray"
                                            title="Quantidade da opção (o preço ao lado é o total e acompanha a quantidade)"
                                          >
                                            <input
                                              type="text"
                                              inputMode="numeric"
                                              className="input w-11 rounded-xl bg-translucid px-1 py-3 text-center text-sm"
                                              // não controlado: dá pra apagar o número e digitar outro;
                                              // só aplica quando é um número ≥ 1, e volta ao valor salvo se sair vazio
                                              key={`${selectedOrder.id}-${i}-${ai}`}
                                              defaultValue={add.qty}
                                              onBlur={(e) => {
                                                if (!(parseInt(e.target.value, 10) >= 1)) e.target.value = add.qty;
                                              }}
                                              onChange={(e) => {
                                                e.target.value = e.target.value.replace(/\D/g, "");
                                                const n = parseInt(e.target.value, 10);
                                                if (!(n >= 1)) return;
                                                const unit = (Number(add.price) || 0) / (Number(add.qty) || 1);
                                                const updated = [...selectedOrder.items_list];
                                                const ad = [...(updated[i].additionals || [])];
                                                ad[ai] = { ...ad[ai], qty: n, price: Math.round(unit * n * 100) / 100 };
                                                updated[i] = { ...updated[i], additionals: ad };
                                                setSelectedOrder({ ...selectedOrder, items_list: updated });
                                              }}
                                            />
                                            x
                                          </label>
                                        )}
                                        <input
                                          type="text"
                                          className="input min-w-0 flex-1 rounded-xl bg-translucid p-3 text-sm"
                                          value={add.name}
                                          onChange={(e) => {
                                            const updated = [
                                              ...selectedOrder.items_list,
                                            ];
                                            const ad = updated[i].additionals
                                              ? [...updated[i].additionals]
                                              : [];
                                            ad[ai] = {
                                              ...ad[ai],
                                              name: e.target.value,
                                            };
                                            updated[i] = {
                                              ...updated[i],
                                              additionals: ad,
                                            };
                                            setSelectedOrder({
                                              ...selectedOrder,
                                              items_list: updated,
                                            });
                                          }}
                                          placeholder="Nome da opção"
                                        />
                                        </div>

                                        <input
                                          type="number"
                                          step="0.01"
                                          min="0"
                                          className="input rounded-xl bg-translucid p-3 text-sm"
                                          value={add.price ?? ""}
                                          onChange={(e) => {
                                            const value = e.target.value;
                                            const updated = [
                                              ...selectedOrder.items_list,
                                            ];
                                            const ad = updated[i].additionals
                                              ? [...updated[i].additionals]
                                              : [];
                                            ad[ai] = {
                                              ...ad[ai],
                                              price:
                                                value === ""
                                                  ? null
                                                  : Number(value),
                                            };
                                            updated[i] = {
                                              ...updated[i],
                                              additionals: ad,
                                            };
                                            setSelectedOrder({
                                              ...selectedOrder,
                                              items_list: updated,
                                            });
                                          }}
                                          placeholder="Preço"
                                        />

                                        <button
                                          type="button"
                                          onClick={async () => {
                                            const ok = await confirm(
                                              "Quer mesmo remover esta opção?",
                                            );
                                            if (!ok) return;

                                            const updated = [
                                              ...selectedOrder.items_list,
                                            ];
                                            const ad = updated[i].additionals
                                              ? [...updated[i].additionals]
                                              : [];
                                            ad.splice(ai, 1);
                                            updated[i] = {
                                              ...updated[i],
                                              additionals: ad,
                                            };
                                            setSelectedOrder({
                                              ...selectedOrder,
                                              items_list: updated,
                                            });

                                            customAlert(
                                              "Opção removida do item",
                                              "success",
                                            );
                                          }}
                                          className="flex w-full h-full items-center justify-center rounded-2xl border border-translucid color-gray hover:text-brand-red hover:border-bite/30 hover:bg-bite/10 text-sm font-semibold transition hover:opacity-90 cursor-pointer"
                                        >
                                          <FaTrash />
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const updatedItems = [
                      ...(selectedOrder.items_list || []),
                      { name: "", qty: 1, price: 0, note: "", additionals: [] },
                    ];
                    setSelectedOrder({
                      ...selectedOrder,
                      items_list: updatedItems,
                    });
                    setOpenItemIndexes((prev) =>
                      new Set(prev).add(updatedItems.length - 1),
                    );
                  }}
                  className="mt-4 cursor-pointer rounded-full border border-info/40 text-info hover:bg-info/10 px-4 py-3 transition"
                >
                  + Adicionar item
                </button>
              </SectionCard>

              <div className="sticky bottom-0 z-10 rounded-2xl border border-translucid bg-brand-surface p-4 shadow-[0_-8px_16px_-8px_var(--shadow)]">
                <div className="mb-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-wide color-gray">
                      Total do pedido
                    </p>
                    <p className="text-2xl font-bold">
                      {formatCurrency(
                        computeTotalWithDelivery(selectedOrder),
                        menu?.currency,
                      )}
                    </p>
                    {computeDiscount(selectedOrder) > 0 ? (
                      <p className="text-xs text-st-done">
                        Desconto aplicado: -
                        {formatCurrency(
                          computeDiscount(selectedOrder),
                          menu?.currency,
                        )}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <button
                    type="submit"
                    className="w-full cursor-pointer rounded-full bg-verde py-3 text-white transition hover:opacity-90"
                  >
                    Salvar alterações
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetAndFetch();
                      setOrderModalOpen(false);
                    }}
                    className="w-full cursor-pointer rounded-full bg-[var(--translucid)] border border-translucid py-3 transition hover:opacity-80 sm:w-40"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </form>
          </div>
          )}
        </GenericModal>
      ) : null}
      {printOrderModalOpen && (
        <PrintOrderModal canSave={canCustomize} onClose={() => setPrintOrderModalOpen(false)} />
      )}

      {printUpsell && (
        <UpdatePlanModal
          onClose={() => setPrintUpsell(false)}
          title="Impressão de pedidos"
          plan="pro"
          text="Imprima cada pedido com um clique e mande direto pra cozinha. Também libera o dashboard e o relatório de vendas."
        />
      )}
    </div>
  );
};

export default Orders;
