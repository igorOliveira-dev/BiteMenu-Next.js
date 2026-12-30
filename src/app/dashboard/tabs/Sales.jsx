"use client";

import { useEffect, useState } from "react";
import useMenu from "@/hooks/useMenu";
import { formatCurrency } from "@/lib/formatCurrency";
import { useAlert } from "@/providers/AlertProvider";
import { supabase } from "@/lib/supabaseClient";
import { fetchAllRows } from "@/lib/fetchAllRows";
import Loading from "@/components/Loading";
import { SkeletonList } from "@/components/Skeleton";
import {
  FaTrash,
  FaChevronLeft,
  FaChevronDown,
  FaChevronRight,
  FaChevronUp,
  FaSyncAlt,
  FaPhoneAlt,
  FaClipboardList,
} from "react-icons/fa";
import GenericModal from "@/components/GenericModal";
import { useConfirm } from "@/providers/ConfirmProvider";
import SalesSummary from "./components/sales/SalesSummary";
import useModalBackHandler from "@/hooks/useModalBackHandler";
import useUser from "@/hooks/useUser";
import UpdatePlanModal from "./components/UpdatePlanModal";
import PrintDocumentButton, {
  normalizeSaleForPrint,
} from "./components/print/PrintDocumentButton";
import Select from "@/components/Select";
import { addonName } from "@/lib/stock";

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

// Cache em módulo (mesmo padrão de useMenu.js/useUser.js) para a busca de todo o histórico
// de vendas usado para montar a lista de meses. Evita refazer essa query pesada toda vez
// que a aba Sales remonta (ex: usuário alternando abas). O botão "Atualizar vendas" chama
// com force=true para sempre pegar dado fresco.
const SALES_MONTHS_CACHE_TTL = 5 * 60 * 1000; // 5 minutos
let salesMonthsCache = null; // { key, data, fetchedAt }
let pendingSalesMonthsFetch = null; // { key, promise }

function fetchSalesMonthsData(menuId, force = false) {
  if (
    !force &&
    salesMonthsCache?.key === menuId &&
    Date.now() - salesMonthsCache.fetchedAt < SALES_MONTHS_CACHE_TTL
  ) {
    return Promise.resolve(salesMonthsCache.data);
  }

  if (!force && pendingSalesMonthsFetch?.key === menuId) {
    return pendingSalesMonthsFetch.promise;
  }

  const promise = fetchAllRows(() =>
    supabase
      .from("sales")
      .select("created_at, total, delivery_fee")
      .eq("menu_id", menuId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
  )
    .then((data) => {
      salesMonthsCache = { key: menuId, data, fetchedAt: Date.now() };
      return data;
    })
    .finally(() => {
      pendingSalesMonthsFetch = null;
    });

  pendingSalesMonthsFetch = { key: menuId, promise };
  return promise;
}

const Sales = ({ setSelectedTab }) => {
  const { menu, loading } = useMenu();
  const { profile } = useUser();
  const customAlert = useAlert();
  const [printUpsell, setPrintUpsell] = useState(false);
  const confirm = useConfirm();

  const [salesSummary, setSalesSummary] = useState({ count: 0, total: 0, average: 0 });
  const [salesSummaryLoading, setSalesSummaryLoading] = useState(true);

  const [monthData, setMonthData] = useState({});
  const [filters, setFilters] = useState({});
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState(null);
  const [expandedMonths, setExpandedMonths] = useState({});
  const [monthsList, setMonthsList] = useState([]);

  const [openSaleSections, setOpenSaleSections] = useState({
    cliente: false,
    venda: false,
    itens: false,
  });

  const [openItemIndexes, setOpenItemIndexes] = useState(() => new Set());

  const PAGE_SIZE = 20;

  // controla paginação por mês
  const [monthPager, setMonthPager] = useState({});

  const computeItemsSubtotal = (sale) => {
    if (!sale) return 0;
    const items = sale.items_list || [];
    return items.reduce((acc, it) => {
      const qty = Number(it.qty) || 0;
      const base = (Number(it.price) || 0) * qty;
      const adds =
        (it.additionals || []).reduce(
          (sa, a) => sa + (Number(a.price) || 0),
          0,
        ) * qty;
      return acc + base + adds;
    }, 0);
  };

  const computeSaleTotal = (sale) => {
    if (!sale) return 0;
    // se já tem total salvo, usa ele
    if (sale.total != null) return Number(sale.total) || 0;

    // fallback (caso raro): subtotal + delivery_fee se existir
    const fee = Number(sale.delivery_fee) || 0;
    return computeItemsSubtotal(sale) + fee;
  };

  const applyMonthsData = (data) => {
    const monthsMap = {};

    data.forEach((sale) => {
      const d = new Date(sale.created_at);
      const key = d.toLocaleString("pt-BR", {
        month: "long",
        year: "numeric",
      });
      const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);

      if (!monthsMap[key])
        monthsMap[key] = {
          key,
          monthStart: monthStart.getTime(),
          count: 0,
          total: 0,
        };

      monthsMap[key].count++;
      monthsMap[key].total += computeSaleTotal(sale);
    });

    setMonthsList(Object.values(monthsMap));

    const summaryTotal = data.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
    setSalesSummary({
      count: data.length,
      total: summaryTotal,
      average: data.length > 0 ? summaryTotal / data.length : 0,
    });
    setSalesSummaryLoading(false);
  };

  useEffect(() => {
    // Remove meses que ficaram vazios
    setMonthsList((prev) =>
      prev.filter((m) => monthData[m.key]?.length !== 0 || m.count > 0),
    );
  }, [monthData]);

  useEffect(() => {
    if (!menu?.id) return;
    const channel = supabase
      .channel(`sales-changes-${menu.id}`)
      .on(
        "postgres_changes",
        // filtro no servidor: sem ele o Realtime avalia toda venda de todos os cardápios
        { event: "*", schema: "public", table: "sales", filter: `menu_id=eq.${menu.id}` },
        (payload) => {
          if (payload.new?.menu_id === menu.id) {
            // Atualiza apenas o mês da venda modificada
            const d = new Date(payload.new.created_at);
            const monthStart = new Date(d.getFullYear(), d.getMonth(), 1);
            const key = d.toLocaleString("pt-BR", {
              month: "long",
              year: "numeric",
            });
            const end = new Date(monthStart);
            end.setMonth(end.getMonth() + 1);
            fetchSalesByMonth(monthStart, end, key, { page: 0, append: false });
            refreshMonthSummary(monthStart, end, key);
          }
        },
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [menu?.id]);

  const fetchSalesByMonth = async (
    monthStart,
    monthEnd,
    monthKey,
    { page = 0, append = false } = {},
  ) => {
    if (!menu?.id) return;

    setMonthPager((prev) => ({
      ...prev,
      [monthKey]: { ...(prev[monthKey] || {}), loading: true },
    }));

    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    const { data, error } = await supabase
      .from("sales")
      .select("*")
      .eq("menu_id", menu.id)
      .gte("created_at", monthStart.toISOString())
      .lt("created_at", monthEnd.toISOString())
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }) // ajuda a estabilizar a ordem
      .range(from, to);

    if (error) {
      console.error(error);
      customAlert("Erro ao carregar vendas do mês", "error");
      setMonthPager((prev) => ({
        ...prev,
        [monthKey]: { ...(prev[monthKey] || {}), loading: false },
      }));
      return;
    }

    setMonthData((prev) => ({
      ...prev,
      [monthKey]: append
        ? Array.from(
            new Map(
              [...(prev[monthKey] || []), ...(data || [])].map((s) => [
                s.id,
                s,
              ]),
            ).values(),
          )
        : data || [],
    }));

    const hasMore = (data?.length || 0) === PAGE_SIZE;

    setMonthPager((prev) => ({
      ...prev,
      [monthKey]: { page, hasMore, loading: false },
    }));
  };

  const refreshMonthSummary = async (monthStart, monthEnd, monthKey) => {
    if (!menu?.id) return;

    let data;
    try {
      data = await fetchAllRows(() =>
        supabase
          .from("sales")
          .select("total, delivery_fee")
          .eq("menu_id", menu.id)
          .gte("created_at", monthStart.toISOString())
          .lt("created_at", monthEnd.toISOString())
          .order("created_at", { ascending: false })
          .order("id", { ascending: false }),
      );
    } catch {
      return;
    }

    const count = data.length;
    const total = data.reduce((sum, s) => sum + computeSaleTotal(s), 0);

    setMonthsList((prev) =>
      prev.map((m) => (m.key === monthKey ? { ...m, count, total } : m)),
    );
  };

  const deleteSale = async (id) => {
    const ok = await confirm("Quer mesmo excluir essa venda?");
    if (!ok) return;

    const { error } = await supabase.from("sales").delete().eq("id", id);
    if (error) return customAlert("Erro ao excluir venda", "error");
    customAlert("Venda excluída.", "success");

    // Atualiza o mês afetado de forma segura
    const monthKey = Object.keys(monthData).find((key) =>
      monthData[key].some((s) => s.id === id),
    );

    if (monthKey) {
      const monthStartTimestamp = monthData[monthKey][0]
        ? new Date(monthData[monthKey][0].created_at)
        : new Date(); // caso o mês fique vazio
      const start = new Date(
        monthStartTimestamp.getFullYear(),
        monthStartTimestamp.getMonth(),
        1,
      );
      const end = new Date(start);
      end.setMonth(end.getMonth() + 1);

      fetchSalesByMonth(start, end, monthKey, { page: 0, append: false });
      refreshMonthSummary(start, end, monthKey);
    }
  };

  const openSaleModal = (sale) => {
    setSelectedSale(sale);
    setSaleModalOpen(true);
    setOpenSaleSections({ cliente: false, venda: false, itens: false });
    setOpenItemIndexes(new Set());
  };

  const toggleSaleSection = (key) => {
    setOpenSaleSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleItemOpen = (i) => {
    setOpenItemIndexes((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const deleteSaleItem = async (i) => {
    const ok = await confirm("Quer mesmo remover esse item?");
    if (!ok) return;

    const updated = [...(selectedSale.items_list || [])];
    updated.splice(i, 1);
    setSelectedSale({ ...selectedSale, items_list: updated });

    setOpenItemIndexes((prev) => {
      const next = new Set();
      prev.forEach((idx) => {
        if (idx < i) next.add(idx);
        else if (idx > i) next.add(idx - 1);
        // idx === i é o item removido, não entra
      });
      return next;
    });

    customAlert("Item removido da venda", "success");
  };

  useEffect(() => {
    if (!menu?.id) return;

    fetchSalesMonthsData(menu.id)
      .then((data) => applyMonthsData(data))
      .catch((error) => {
        console.error(error);
        setSalesSummaryLoading(false);
        customAlert("Erro ao carregar meses de vendas", "error");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu?.id]);

  const toggleMonth = async (key, monthStart) => {
    setExpandedMonths((prev) => {
      const next = { ...prev, [key]: !prev[key] };

      // quando está abrindo o mês pela primeira vez
      if (!prev[key] && !monthData[key]) {
        // inicializa o pager do mês
        setMonthPager((p) => ({
          ...p,
          [key]: p[key] || { page: 0, hasMore: true, loading: false },
        }));

        const start = new Date(monthStart);
        const end = new Date(start);
        end.setMonth(start.getMonth() + 1);

        // carrega as primeiras 20 vendas
        // count/total do mês já vêm de fetchSalesMonthsData, não precisa rebuscar
        fetchSalesByMonth(start, end, key, { page: 0, append: false });
      }

      return next;
    });
  };

  const getFilteredSales = (key) => {
    const query = filters[key]?.query?.toLowerCase() || "";
    let salesList = monthData[key] || [];

    const filtered = salesList.filter((s) => {
      const queryLower = query.toLowerCase();

      // Pesquisa por cliente
      if (s.costumer_name?.toLowerCase().includes(queryLower)) return true;
      if (s.costumer_phone?.toLowerCase().includes(queryLower)) return true;

      // Pesquisa pelos itens da venda
      if (
        s.items_list?.some((item) =>
          item.name?.toLowerCase().includes(queryLower),
        )
      )
        return true;

      // Pesquisa pelas opções de cada item
      if (
        s.items_list?.some((item) =>
          item.additionals?.some((add) =>
            add.name?.toLowerCase().includes(queryLower),
          ),
        )
      )
        return true;

      return false;
    });

    const order = filters[key]?.order;
    if (order?.startsWith("date")) {
      filtered.sort((a, b) =>
        order === "date"
          ? new Date(a.created_at) - new Date(b.created_at)
          : new Date(b.created_at) - new Date(a.created_at),
      );
    } else if (order?.startsWith("value")) {
      filtered.sort((a, b) => {
        const totalA = computeSaleTotal(a);
        const totalB = computeSaleTotal(b);
        return order === "value" ? totalA - totalB : totalB - totalA;
      });
    }

    return filtered;
  };

  const resetSales = () => {
    setMonthData({});
    setFilters({});
    setExpandedMonths({});
    setMonthsList([]);
    setMonthPager({});
    setSalesSummaryLoading(true);

    // refaz a lista de meses sempre com dado fresco (usuário pediu "Atualizar vendas")
    if (menu?.id) {
      fetchSalesMonthsData(menu.id, true)
        .then((data) => applyMonthsData(data))
        .catch(() => {
          setSalesSummaryLoading(false);
          customAlert("Erro ao carregar meses de vendas", "error");
        });
    }
  };

  const modalSubtotal = selectedSale ? computeItemsSubtotal(selectedSale) : 0;
  const modalFee = Number(selectedSale?.delivery_fee) || 0;
  const modalTotal = modalSubtotal + modalFee;

  // Modal de detalhes de venda fecha com botão "Voltar"
  useModalBackHandler(saleModalOpen, () => setSaleModalOpen(false));

  if (loading) return <Loading />;
  if (!menu) return <p>Você ainda não criou seu cardápio.</p>;

  return (
    <div className="px-4 sm:px-2 lg:grid">
      <div className="md:m-auto lg:m-2 max-w-[812px] lg:max-w-[1024px] min-h-[calc(100dvh-110px)] overflow-y-auto rounded-2xl">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="font-semibold">Vendas</h2>
          <button
            type="button"
            className="cursor-pointer rounded-full p-2 opacity-80 transition hover:opacity-100"
            onClick={() => {
              resetSales();
            }}
            title="Atualizar vendas"
          >
            <FaSyncAlt />
          </button>
        </div>

        <h3 className="mb-2 text-base font-semibold">Dashboard de vendas</h3>
        <SalesSummary
          setSelectedTab={setSelectedTab}
          salesCount={salesSummary.count}
          salesTotal={salesSummary.total}
          averageTicket={salesSummary.average}
          loadingSales={salesSummaryLoading}
        />

        <h3 className="mb-3 text-base font-semibold">Histórico de vendas</h3>
        <div className="space-y-3 mb-4 max-w-[1024px]">
          {salesSummaryLoading && monthsList.length === 0 ? (
            <SkeletonList count={4} className="h-16 rounded-2xl" />
          ) : !monthsList || monthsList.length === 0 ? (
            <p className="p-6 text-center color-gray">
              Nenhuma venda encontrada.
            </p>
          ) : null}
          {monthsList.map((group) => {
            const key = group.key;
            const isOpen = expandedMonths[key] ?? false;
            const monthSales = monthData[key] || [];
            const monthTotal = monthSales.reduce(
              (sum, s) => sum + computeSaleTotal(s),
              0,
            );

            return (
              <section
                key={key}
                className="border border-translucid rounded-2xl overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleMonth(key, group.monthStart)}
                  className="cursor-pointer w-full flex justify-between items-center p-4 bg-translucid hover:opacity-95 transition"
                >
                  <div>
                    <h3 className="font-semibold text-lg capitalize">{key}</h3>
                    <p className="text-sm color-gray text-start mt-0.5">
                      {group.count} venda(s)
                    </p>
                  </div>
                  <div className="text-right flex items-center gap-3">
                    <p className="font-bold">
                      {formatCurrency(group.total || 0, menu?.currency)}
                    </p>
                    {isOpen ? <FaChevronDown /> : <FaChevronRight />}
                  </div>
                </button>

                {isOpen && (
                  <div className="p-4 space-y-4">
                    {/* Barra de pesquisa */}
                    <input
                      type="text"
                      placeholder="Pesquisar por nome, telefone, itens..."
                      className="input w-full bg-translucid border border-translucid p-3 rounded-xl"
                      value={filters[key]?.query || ""}
                      onChange={(e) =>
                        setFilters((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], query: e.target.value },
                        }))
                      }
                    />

                    {/* Ordenação */}
                    <div className="flex gap-2">
                      {[
                        { key: "date", label: "Data" },
                        { key: "value", label: "Valor" },
                      ].map(({ key: type, label }) => {
                        const current = filters[key]?.order || "";
                        const isActive = current.startsWith(type);
                        const isDesc = current.endsWith("-desc");

                        return (
                          <button
                            key={type}
                            onClick={() =>
                              setFilters((prev) => ({
                                ...prev,
                                [key]: {
                                  ...prev[key],
                                  order:
                                    current === type
                                      ? `${type}-desc`
                                      : current === `${type}-desc`
                                        ? type
                                        : type,
                                },
                              }))
                            }
                            className={`cursor-pointer flex items-center gap-2 text-sm px-3 py-1.5 rounded-xl transition-all border border-translucid
                            ${isActive ? "bg-brand-select/15 border-brand-select font-semibold" : "bg-translucid hover:opacity-90"}`}
                          >
                            <span>Ordenar por {label}</span>
                            {isActive &&
                              (isDesc ? (
                                <FaChevronDown className="text-xs" />
                              ) : (
                                <FaChevronUp className="text-xs" />
                              ))}
                          </button>
                        );
                      })}
                    </div>

                    {monthPager[key]?.loading &&
                      (getFilteredSales(key).length === 0 ? (
                        <SkeletonList count={3} className="h-16 rounded-xl" gap="space-y-2 my-2" />
                      ) : (
                        <Loading />
                      ))}

                    {getFilteredSales(key).length === 0 &&
                    !monthPager[key]?.loading ? (
                      <p className="p-6 text-center color-gray">
                        Nenhuma venda encontrada.
                      </p>
                    ) : (
                      getFilteredSales(key).map((sale) => (
                        <div
                          key={sale.id}
                          className="rounded-2xl border border-translucid bg-translucid p-4 shadow-sm transition hover:shadow-md flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3 mb-3">
                              <div className="min-w-0">
                                <h3 className="font-semibold text-lg truncate">
                                  {sale.costumer_name || "Cliente"}
                                </h3>
                                <p className="text-sm color-gray mt-0.5">
                                  {new Date(sale.created_at).toLocaleString(
                                    "pt-BR",
                                  )}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="text-xs uppercase tracking-wide color-gray">
                                  {sale.net_total != null ? "Líquido" : "Total"}
                                </p>
                                <p className="text-2xl font-bold">
                                  {formatCurrency(
                                    sale.net_total != null
                                      ? Number(sale.net_total)
                                      : computeSaleTotal(sale),
                                    menu?.currency,
                                  )}
                                </p>
                                {sale.net_total != null ? (
                                  <p className="text-xs color-gray mt-0.5">
                                    Bruto:{" "}
                                    {formatCurrency(
                                      computeSaleTotal(sale),
                                      menu?.currency,
                                    )}
                                  </p>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2 mb-3 text-sm">
                              <span className="rounded-full border border-translucid px-3 py-1 color-gray bg-[var(--translucid)]">
                                {sale.payment_method === "pix"
                                  ? "Pix"
                                  : sale.payment_method === "debit"
                                    ? "Débito"
                                    : sale.payment_method === "credit"
                                      ? "Crédito"
                                      : sale.payment_method === "cash"
                                        ? "Dinheiro"
                                        : sale.payment_method === "stripe"
                                          ? "Stripe"
                                          : "Não informado"}
                              </span>
                              <span className="rounded-full border border-translucid px-3 py-1 color-gray bg-[var(--translucid)]">
                                {sale.service === "delivery"
                                  ? "Entrega"
                                  : sale.service === "pickup"
                                    ? "Retirada"
                                    : sale.service === "dinein"
                                      ? "No local"
                                      : sale.service === "faceToFace"
                                        ? "Atendimento presencial"
                                        : "Não informado"}
                              </span>
                              {sale.costumer_phone && (
                                <span className="rounded-full border border-translucid px-3 py-1 color-gray bg-[var(--translucid)]">
                                  {sale.costumer_phone}
                                </span>
                              )}
                            </div>

                            {sale.items_list && (
                              <div className="text-sm">
                                <p className="text-xs uppercase tracking-wide font-bold mb-1">
                                  Itens
                                </p>
                                <ul>
                                  {sale.items_list
                                    ?.slice(0, 4)
                                    .map((item, i) => (
                                      <li
                                        key={i}
                                        className="line-clamp-1 color-gray"
                                      >
                                        {item.qty}x {item.name} —{" "}
                                        {formatCurrency(
                                          item.price * item.qty,
                                          menu?.currency,
                                        )}
                                      </li>
                                    ))}
                                  {sale.items_list?.length > 4 && (
                                    <li className="color-gray">
                                      + {sale.items_list.length - 4} item(ns)
                                    </li>
                                  )}
                                </ul>
                              </div>
                            )}
                          </div>

                          <div className="flex sm:flex-col gap-2 sm:w-[160px]">
                            <button
                              onClick={() => openSaleModal(sale)}
                              className="flex-1 cursor-pointer px-4 py-2.5 rounded-xl border border-translucid bg-[var(--translucid)] text-sm font-medium hover:opacity-80 transition text-center"
                            >
                              Detalhes
                            </button>
                            <PrintDocumentButton
                              document={normalizeSaleForPrint(sale)}
                              currency={menu?.currency}
                              menuName={menu?.title}
                              canPrint={
                                ["pro", "business", "enterprise", "admin", "designer"].includes(profile?.role)
                              }
                              canCustomizeOrder={["business", "enterprise", "admin", "designer"].includes(profile?.role)}
                              onDenied={() => setPrintUpsell(true)}
                              fileNamePrefix="venda"
                              receiptTitle="VENDA"
                              triggerClassName="xs:flex-1 cursor-pointer px-4 py-2.5 rounded-xl border border-translucid bg-[var(--translucid)] text-sm font-medium hover:opacity-80 transition text-center flex items-center justify-center gap-2"
                              triggerLabel="Imprimir"
                            />
                            <button
                              onClick={() => deleteSale(sale.id, key)}
                              className="xs:flex-1 cursor-pointer px-4 py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm font-medium border border-translucid color-gray hover:text-brand-red hover:border-bite/30 hover:bg-bite/10 hover:opacity-90 transition"
                            >
                              <FaTrash />{" "}
                              <span className="hidden xs:block">Excluir</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                    {(() => {
                      const pager = monthPager[key] || {
                        page: 0,
                        hasMore: false,
                        loading: false,
                      };
                      if (!pager.hasMore) return null;

                      return (
                        <button
                          type="button"
                          disabled={pager.loading}
                          className="w-full cursor-pointer rounded-xl border border-translucid bg-translucid px-4 py-2 transition hover:opacity-80"
                          onClick={() => {
                            const start = new Date(group.monthStart);
                            const end = new Date(start);
                            end.setMonth(start.getMonth() + 1);

                            fetchSalesByMonth(start, end, key, {
                              page: (pager.page || 0) + 1,
                              append: true,
                            });
                          }}
                        >
                          {pager.loading ? "Carregando..." : "Carregar mais"}
                        </button>
                      );
                    })()}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {saleModalOpen && selectedSale && (
        <GenericModal
          title="Detalhes da venda"
          onClose={() => setSaleModalOpen(false)}
          size="xl"
        >
          <div className="max-h-[90dvh] sm:max-h-[80vh] w-full overflow-y-auto scrollbar-none space-y-4">
            <form
              className="space-y-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const subtotal = computeItemsSubtotal(selectedSale);
                const fee = Number(selectedSale.delivery_fee) || 0;
                const total = subtotal + fee;

                const payload = {
                  ...selectedSale,
                  total,
                  updated_at: new Date().toISOString(),
                };

                const { error } = await supabase
                  .from("sales")
                  .update(payload)
                  .eq("id", selectedSale.id);
                if (error)
                  return customAlert("Erro ao atualizar venda", "error");

                setMonthData((prev) => {
                  const updated = { ...prev };
                  const monthKey = Object.keys(prev).find((key) =>
                    prev[key].some((s) => s.id === selectedSale.id),
                  );
                  if (monthKey) {
                    updated[monthKey] = prev[monthKey].map((s) =>
                      s.id === selectedSale.id ? { ...s, ...payload } : s,
                    );
                  }
                  return updated;
                });

                const d = new Date(payload.created_at);
                const start = new Date(d.getFullYear(), d.getMonth(), 1);
                const end = new Date(start);
                end.setMonth(end.getMonth() + 1);
                const key = d.toLocaleString("pt-BR", {
                  month: "long",
                  year: "numeric",
                });

                refreshMonthSummary(start, end, key);
                customAlert("Venda atualizada com sucesso!", "success");
                setSaleModalOpen(false);
              }}
            >
              <SectionCard
                title="Cliente"
                subtitle="Dados básicos da venda"
                icon={<FaPhoneAlt />}
                open={openSaleSections.cliente}
                onToggle={() => toggleSaleSection("cliente")}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Nome do cliente
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      value={selectedSale.costumer_name || ""}
                      onChange={(e) =>
                        setSelectedSale({
                          ...selectedSale,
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
                      value={selectedSale.costumer_phone || ""}
                      onChange={(e) =>
                        setSelectedSale({
                          ...selectedSale,
                          costumer_phone: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>
              </SectionCard>

              <SectionCard
                title="Venda"
                subtitle="Tipo de atendimento e pagamento"
                icon={<FaClipboardList />}
                open={openSaleSections.venda}
                onToggle={() => toggleSaleSection("venda")}
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Serviço
                    </label>
                    <Select
                      aria-label="Serviço"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      value={selectedSale.service || ""}
                      onChange={(v) => setSelectedSale({ ...selectedSale, service: v })}
                      options={[
                        { value: "delivery", label: "Entrega" },
                        { value: "pickup", label: "Retirada" },
                        { value: "dinein", label: "No local" },
                        { value: "faceToFace", label: "Atendimento presencial" },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-medium">
                      Método de pagamento
                    </label>
                    <Select
                      aria-label="Método de pagamento"
                      className="w-full rounded-xl border border-translucid bg-translucid p-3"
                      value={selectedSale.payment_method || ""}
                      onChange={(v) => setSelectedSale({ ...selectedSale, payment_method: v })}
                      options={[
                        { value: "pix", label: "Pix" },
                        { value: "debit", label: "Débito" },
                        { value: "credit", label: "Crédito" },
                        { value: "cash", label: "Dinheiro" },
                        { value: "stripe", label: "Stripe" },
                      ]}
                    />
                  </div>
                  {selectedSale.service === "delivery" && (
                    <>
                      <div>
                        <label className="mb-1 block text-sm font-medium">
                          Endereço
                        </label>
                        <input
                          type="text"
                          className="w-full rounded-xl border border-translucid bg-translucid p-3"
                          value={selectedSale.address || ""}
                          onChange={(e) =>
                            setSelectedSale({ ...selectedSale, address: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-medium">
                          Bairro
                        </label>
                        <input
                          type="text"
                          className="w-full rounded-xl border border-translucid bg-translucid p-3"
                          value={selectedSale.neighborhood || ""}
                          onChange={(e) =>
                            setSelectedSale({ ...selectedSale, neighborhood: e.target.value })
                          }
                        />
                      </div>
                    </>
                  )}
                </div>
              </SectionCard>

              <SectionCard
                title="Itens"
                subtitle="Edite rapidamente o conteúdo da venda"
                open={openSaleSections.itens}
                onToggle={() => toggleSaleSection("itens")}
              >
                <div className="space-y-4">
                  {(selectedSale.items_list || []).map((item, i) => {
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
                                className="hidden xs:block h-12 w-12 flex-shrink-0 rounded-xl object-cover"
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
                                deleteSaleItem(i);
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
                                      ...selectedSale.items_list,
                                    ];
                                    updated[i] = {
                                      ...updated[i],
                                      name: e.target.value,
                                    };
                                    setSelectedSale({
                                      ...selectedSale,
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
                                        ...selectedSale.items_list,
                                      ];
                                      updated[i] = {
                                        ...updated[i],
                                        qty: Number(e.target.value) || 0,
                                      };
                                      setSelectedSale({
                                        ...selectedSale,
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
                                        ...selectedSale.items_list,
                                      ];
                                      updated[i] = {
                                        ...updated[i],
                                        price:
                                          value === "" ? null : Number(value),
                                      };
                                      setSelectedSale({
                                        ...selectedSale,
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
                                      ...selectedSale.items_list,
                                    ];
                                    updated[i] = {
                                      ...updated[i],
                                      note: e.target.value,
                                    };
                                    setSelectedSale({
                                      ...selectedSale,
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
                                        ...(selectedSale.items_list || []),
                                      ];
                                      const additionals = updated[i].additionals
                                        ? [...updated[i].additionals]
                                        : [];
                                      additionals.push({ name: "", price: 0 });
                                      updated[i] = {
                                        ...updated[i],
                                        additionals,
                                      };
                                      setSelectedSale({
                                        ...selectedSale,
                                        items_list: updated,
                                      });
                                    }}
                                    className="cursor-pointer rounded-full border border-info/40 text-info hover:bg-info/10 px-3 py-2 text-sm transition"
                                  >
                                    + Opção
                                  </button>
                                </div>

                                {(item.additionals || []).length === 0 ? (
                                  <p className="text-sm color-gray">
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
                                              key={`${selectedSale.id}-${i}-${ai}`}
                                              defaultValue={add.qty}
                                              onBlur={(e) => {
                                                if (!(parseInt(e.target.value, 10) >= 1)) e.target.value = add.qty;
                                              }}
                                              onChange={(e) => {
                                                e.target.value = e.target.value.replace(/\D/g, "");
                                                const n = parseInt(e.target.value, 10);
                                                if (!(n >= 1)) return;
                                                const unit = (Number(add.price) || 0) / (Number(add.qty) || 1);
                                                const updated = [...selectedSale.items_list];
                                                const ad = [...(updated[i].additionals || [])];
                                                ad[ai] = { ...ad[ai], qty: n, price: Math.round(unit * n * 100) / 100 };
                                                updated[i] = { ...updated[i], additionals: ad };
                                                setSelectedSale({ ...selectedSale, items_list: updated });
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
                                              ...selectedSale.items_list,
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
                                            setSelectedSale({
                                              ...selectedSale,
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
                                              ...selectedSale.items_list,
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
                                            setSelectedSale({
                                              ...selectedSale,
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
                                              ...selectedSale.items_list,
                                            ];
                                            const ad = updated[i].additionals
                                              ? [...updated[i].additionals]
                                              : [];
                                            ad.splice(ai, 1);
                                            updated[i] = {
                                              ...updated[i],
                                              additionals: ad,
                                            };
                                            setSelectedSale({
                                              ...selectedSale,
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
                      ...(selectedSale.items_list || []),
                      { name: "", qty: 1, price: 0, note: "", additionals: [] },
                    ];
                    setSelectedSale({
                      ...selectedSale,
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

              <div className="sticky bottom-0 rounded-2xl border border-translucid z-10 bg-brand-surface p-4 shadow-[0_-8px_16px_-8px_var(--shadow)]">
                <div className="mb-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-wide color-gray">
                      Total da venda
                    </p>
                    <p className="text-2xl font-bold">
                      {formatCurrency(modalTotal, menu?.currency)}
                    </p>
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
                    onClick={() => setSaleModalOpen(false)}
                    className="w-full cursor-pointer rounded-full bg-[var(--translucid)] border border-translucid py-3 transition hover:opacity-80 sm:w-40"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </form>
          </div>
        </GenericModal>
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

export default Sales;
