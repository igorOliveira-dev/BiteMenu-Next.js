"use client";

import React, { useEffect, useMemo, useState, useCallback } from "react";
import { FaChevronLeft, FaSyncAlt, FaDownload, FaClock } from "react-icons/fa";
import { Line } from "react-chartjs-2";
import { Chart as ChartJS, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler } from "chart.js";
import useMenu from "@/hooks/useMenu";
import useOwnerRole from "@/hooks/useOwnerRole";
import useChartColors from "@/hooks/useChartColors";
import { formatCurrency, getCurrencySymbol } from "@/lib/formatCurrency";
import { supabase } from "@/lib/supabaseClient";
import Skeleton from "@/components/Skeleton";
import { useAlert } from "@/providers/AlertProvider";
import SalesCharts from "./components/sales/SalesCharts";
import SalesInsights from "./components/sales/SalesInsights";
import { INSIGHTS_ROLES } from "@/lib/salesInsights";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { addonName } from "@/lib/stock";

ChartJS.register(LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Legend, Filler);

/** -------------------------
 * Helpers (agregação dinâmica)
 * ------------------------ */
const MS_DAY = 24 * 60 * 60 * 1000;
const MAX_RANGE_YEARS = 5;
const MAX_RANGE_DAYS = MAX_RANGE_YEARS * 366; // margem p/ bissexto

function diffDaysInclusive(a, b) {
  return Math.floor((b.getTime() - a.getTime()) / MS_DAY) + 1;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

// Segunda-feira como início da semana (ISO/BR)
function startOfWeek(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 dom, 1 seg...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

// Regras de granularidade:
//  - intervalo de 1 dia => hora
//  - até 62 dias => dia
//  - até 365 dias => semana
//  - até 5 anos => mês
function pickGranularity(start, end, isSameDay) {
  if (isSameDay) return "hour";
  const days = diffDaysInclusive(start, end);
  if (days <= 62) return "day";
  if (days <= 365) return "week";
  return "month";
}

function keyFor(date, granularity) {
  const d = new Date(date);

  if (granularity === "hour") {
    return `${pad2(d.getHours())}:00`;
  }
  if (granularity === "day") {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  if (granularity === "week") {
    const w = startOfWeek(d);
    return `${w.getFullYear()}-${pad2(w.getMonth() + 1)}-${pad2(w.getDate())}`; // chave = segunda
  }
  // month
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

function labelForKey(key, granularity) {
  if (granularity === "hour") return key; // "13:00"

  if (granularity === "day") {
    const [, m, d] = key.split("-");
    return `${d}/${m}`;
  }

  if (granularity === "week") {
    const [, m, d] = key.split("-");
    return `Sem ${d}/${m}`;
  }

  // month
  const [y, m] = key.split("-");
  return `${m}/${y}`;
}

function addStep(date, granularity) {
  const d = new Date(date);

  if (granularity === "hour") d.setHours(d.getHours() + 1);
  else if (granularity === "day") d.setDate(d.getDate() + 1);
  else if (granularity === "week") d.setDate(d.getDate() + 7);
  else d.setMonth(d.getMonth() + 1); // month

  return d;
}

function normalizeStart(start, granularity) {
  const d = new Date(start);

  if (granularity === "hour") {
    d.setMinutes(0, 0, 0);
    return d;
  }

  d.setHours(0, 0, 0, 0);

  if (granularity === "week") return startOfWeek(d);
  if (granularity === "month") return new Date(d.getFullYear(), d.getMonth(), 1);

  return d; // day
}

function formatLabelDate(dateStr) {
  const [, m, d] = dateStr.split("-");
  return `${d}/${m}`;
}

// Atalhos de período: [início, fim] em "YYYY-MM-DD" no fuso do navegador (toISOString seria UTC)
const dayStr = (d) => keyFor(d, "day");
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
};
const PRESETS = [
  { label: "Hoje", range: () => [dayStr(new Date()), dayStr(new Date())] },
  { label: "7 dias", range: () => [dayStr(daysAgo(6)), dayStr(new Date())] },
  { label: "30 dias", range: () => [dayStr(daysAgo(29)), dayStr(new Date())] },
  {
    label: "Este mês",
    range: () => {
      const n = new Date();
      return [dayStr(new Date(n.getFullYear(), n.getMonth(), 1)), dayStr(n)];
    },
  },
  {
    label: "Mês passado",
    range: () => {
      const n = new Date();
      return [dayStr(new Date(n.getFullYear(), n.getMonth() - 1, 1)), dayStr(new Date(n.getFullYear(), n.getMonth(), 0))];
    },
  },
];

/** -------------------------
 * Helpers (exportação CSV)
 * ------------------------ */
const PAYMENT_LABELS_PT = {
  cash: "Dinheiro",
  debit: "Cartão de débito",
  credit: "Cartão de crédito",
  pix: "Pix",
  pix_online: "Pix online (pago)",
  stripe: "Stripe",
};

const SERVICE_LABELS_PT = {
  delivery: "Delivery",
  pickup: "Retirada",
  dinein: "No estabelecimento",
  faceToFace: "Presencial",
};

function formatBRL(n, currency) {
  return formatCurrency(n, currency);
}

function formatDateTimeBR(iso) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatItemsList(items) {
  if (!items || !items.length) return "";
  return items
    .map((it) => {
      const qty = Number(it.qty) || 0;
      const base = `${qty}x ${it.name || ""}`.trim();
      const adds = (it.additionals || []).map((a) => `+ ${addonName(a)}`).join(", ");
      return adds ? `${base} (${adds})` : base;
    })
    .join("; ");
}

function csvEscape(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  if (/[;"\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

// Cache em módulo (mesmo padrão de useMenu.js/useUser.js) para as duas queries de "sales"
// (período atual + anterior). Evita refazer as mesmas buscas toda vez que a aba SalesDashboard
// remonta (ex: usuário alternando abas), mantendo o botão "Atualizar" (force=true) sempre fresco.
const SALES_PERIOD_CACHE_TTL = 5 * 60 * 1000; // 5 minutos
let salesPeriodCache = null; // { key, data, prevData, fetchedAt }
let pendingSalesPeriodFetch = null; // { key, promise }

function fetchSalesPeriodData(menuId, start, end, prevStart, prevEnd, force) {
  const key = `${menuId}:${start.toISOString()}:${end.toISOString()}`;

  if (
    !force &&
    salesPeriodCache?.key === key &&
    Date.now() - salesPeriodCache.fetchedAt < SALES_PERIOD_CACHE_TTL
  ) {
    return Promise.resolve(salesPeriodCache);
  }

  if (!force && pendingSalesPeriodFetch?.key === key) {
    return pendingSalesPeriodFetch.promise;
  }

  const promise = (async () => {
    const data = await fetchAllRows(() =>
      supabase
        .from("sales")
        .select(
          "created_at, total, net_total, payment_method, service, items_list, delivery_fee, costumer_name, costumer_phone",
        )
        .eq("menu_id", menuId)
        .gte("created_at", start.toISOString())
        .lte("created_at", end.toISOString())
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }),
    );

    // Se a comparação falhar, prevData fica null e a tela avisa (em vez de fingir que não havia vendas)
    const prevData = await fetchAllRows(() =>
      supabase
        .from("sales")
        .select("created_at, total, net_total")
        .eq("menu_id", menuId)
        .gte("created_at", prevStart.toISOString())
        .lte("created_at", prevEnd.toISOString())
        .order("created_at", { ascending: true })
        .order("id", { ascending: true }),
    ).catch((err) => {
      console.error(err);
      return null;
    });

    const result = { key, data, prevData, fetchedAt: Date.now() };
    salesPeriodCache = result;
    return result;
  })().finally(() => {
    pendingSalesPeriodFetch = null;
  });

  pendingSalesPeriodFetch = { key, promise };
  return promise;
}

/** -------------------------
 * Componente
 * ------------------------ */
const SalesDashboard = ({ setSelectedTab }) => {
  const { menu, loading } = useMenu();
  const customAlert = useAlert();
  const colors = useChartColors();

  const ownerRole = useOwnerRole(menu?.owner_id);

  const [rawSales, setRawSales] = useState([]);
  const [prevRawSales, setPrevRawSales] = useState([]); // null = comparação falhou ao carregar
  const [salesData, setSalesData] = useState([]);
  const [granularity, setGranularity] = useState("day");
  const [loadingSales, setLoadingSales] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false); // depois da 1ª carga, recarregar só esmaece a tela
  const [valueMode, setValueMode] = useState("gross"); // "gross" | "net"

  // Datas oficiais (disparam fetch)
  const [startDate, setStartDate] = useState(() => dayStr(daysAgo(29)));
  const [endDate, setEndDate] = useState(() => dayStr(new Date()));

  // Datas pending (inputs)
  const [pendingStartDate, setPendingStartDate] = useState(startDate);
  const [pendingEndDate, setPendingEndDate] = useState(endDate);

  // Se quiser depois, dá pra reativar: filtrar por um dia específico.
  const [singleDate, setSingleDate] = useState("");

  const computeTotal = useCallback((sale) => {
    const items = sale.items_list || [];
    return items.reduce((acc, it) => {
      const qty = Number(it.qty) || 0;
      const base = (Number(it.price) || 0) * qty;
      const adds = (it.additionals || []).reduce((sa, a) => sa + (Number(a.price) || 0), 0) * qty;
      return acc + base + adds;
    }, 0);
  }, []);

  const getSaleValue = useCallback(
    (sale) => {
      if (valueMode === "net" && sale.net_total != null) {
        return Number(sale.net_total);
      }
      return Number(sale.total ?? computeTotal(sale)) || 0;
    },
    [valueMode, computeTotal],
  );

  const isRangeTooLarge = useCallback((start, end) => {
    const days = diffDaysInclusive(start, end);
    return days > MAX_RANGE_DAYS;
  }, []);

  const fetchSalesInPeriod = useCallback(async (force = false) => {
    if (!menu?.id) return;
    setLoadingSales(true);

    let start, end;

    if (singleDate) {
      const parts = singleDate.split("-");
      start = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 0, 0, 0, 0);
      end = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 23, 59, 59, 999);
    } else {
      const sParts = startDate.split("-");
      const eParts = endDate.split("-");
      start = new Date(Number(sParts[0]), Number(sParts[1]) - 1, Number(sParts[2]), 0, 0, 0, 0);
      end = new Date(Number(eParts[0]), Number(eParts[1]) - 1, Number(eParts[2]), 23, 59, 59, 999);
    }

    if (end < start) {
      customAlert("A data final não pode ser menor que a inicial.", "error");
      setLoadingSales(false);
      setLoadedOnce(true);
      return;
    }

    if (isRangeTooLarge(start, end)) {
      customAlert(`Intervalo muito grande. Selecione no máximo ${MAX_RANGE_YEARS} anos.`, "error");
      setLoadingSales(false);
      setLoadedOnce(true);
      return;
    }

    // Período anterior (mesma duração, terminando no dia antes de start)
    const duration = end.getTime() - start.getTime();
    const prevEnd = new Date(start.getTime() - MS_DAY);
    prevEnd.setHours(23, 59, 59, 999);
    const prevStart = new Date(prevEnd.getTime() - duration);
    prevStart.setHours(0, 0, 0, 0);

    let data, prevData;
    try {
      ({ data, prevData } = await fetchSalesPeriodData(menu.id, start, end, prevStart, prevEnd, force));
    } catch (error) {
      console.error(error);
      customAlert("Erro ao carregar vendas.", "error");
      setLoadingSales(false);
      setLoadedOnce(true);
      return;
    }

    const isSameDay =
      start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth() && start.getDate() === end.getDate();

    const chosenGranularity = pickGranularity(start, end, isSameDay);
    setGranularity(chosenGranularity);

    // Agrupar
    const map = {};
    data.forEach((s) => {
      const d = new Date(s.created_at);
      const key = keyFor(d, chosenGranularity);
      const value = getSaleValue(s);

      if (!map[key]) map[key] = { total: 0, count: 0 };
      map[key].total += value;
      map[key].count += 1;
    });

    // Período anterior nos mesmos baldes: desloca cada venda N dias pra frente (N = tamanho do período)
    const periodDays = diffDaysInclusive(start, end);
    const prevMap = {};
    (prevData || []).forEach((s) => {
      const d = new Date(s.created_at);
      d.setDate(d.getDate() + periodDays);
      const key = keyFor(d, chosenGranularity);
      prevMap[key] = (prevMap[key] || 0) + getSaleValue(s);
    });

    // Série contínua
    const entries = [];

    if (chosenGranularity === "hour") {
      for (let h = 0; h < 24; h++) {
        const k = `${pad2(h)}:00`;
        entries.push({
          label: labelForKey(k, chosenGranularity),
          total: map[k]?.total || 0,
          count: map[k]?.count || 0,
          prevTotal: prevMap[k] || 0,
        });
      }
    } else {
      let cursor = normalizeStart(start, chosenGranularity);
      const endCursor = new Date(end);
      endCursor.setHours(23, 59, 59, 999);

      const endKey = keyFor(endCursor, chosenGranularity);

      while (true) {
        const k = keyFor(cursor, chosenGranularity);
        entries.push({
          label: labelForKey(k, chosenGranularity),
          total: map[k]?.total || 0,
          count: map[k]?.count || 0,
          prevTotal: prevMap[k] || 0,
        });

        if (k === endKey) break;
        cursor = addStep(cursor, chosenGranularity);
      }
    }

    setSalesData(entries);
    setRawSales(data);
    setPrevRawSales(prevData);
    setLoadingSales(false);
    setLoadedOnce(true);
  }, [menu?.id, startDate, endDate, singleDate, customAlert, isRangeTooLarge, getSaleValue]);

  useEffect(() => {
    if (menu?.id) fetchSalesInPeriod();
  }, [menu?.id, fetchSalesInPeriod]);

  const handleExportCSV = useCallback(() => {
    if (!rawSales || rawSales.length === 0) {
      customAlert("Nenhuma venda no período selecionado para exportar.", "info");
      return;
    }

    const header = [
      "Data/Hora",
      "Cliente",
      "Telefone",
      "Itens",
      "Forma de pagamento",
      "Tipo de serviço",
      "Taxa de entrega",
      valueMode === "net" ? "Total Líquido" : "Total Bruto",
    ];

    const rows = rawSales.map((s) => [
      formatDateTimeBR(s.created_at),
      s.costumer_name || "—",
      s.costumer_phone ? `="${s.costumer_phone}"` : "—",
      formatItemsList(s.items_list) || "—",
      PAYMENT_LABELS_PT[s.payment_method] || s.payment_method || "—",
      SERVICE_LABELS_PT[s.service] || s.service || "—",
      formatBRL(s.delivery_fee, menu?.currency),
      formatBRL(getSaleValue(s), menu?.currency),
    ]);

    const body = [header, ...rows].map((r) => r.map(csvEscape).join(";")).join("\r\n");
    const csv = "﻿" + body;

    const startStr = singleDate || startDate;
    const endStr = singleDate || endDate;
    const filename = `vendas_${startStr}_a_${endStr}.csv`;

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    customAlert("CSV exportado.", "success");
  }, [rawSales, startDate, endDate, singleDate, customAlert, getSaleValue, valueMode]);

  const totalPeriod = useMemo(() => salesData.reduce((sum, d) => sum + d.total, 0), [salesData]);
  const totalSalesCount = useMemo(() => salesData.reduce((sum, d) => sum + d.count, 0), [salesData]);
  const averageTicket = useMemo(() => (totalSalesCount ? totalPeriod / totalSalesCount : 0), [totalPeriod, totalSalesCount]);

  const prevTotalPeriod = useMemo(
    () => (prevRawSales || []).reduce((sum, s) => sum + getSaleValue(s), 0),
    [prevRawSales, getSaleValue],
  );

  const prevTotalSalesCount = prevRawSales?.length ?? 0;
  const prevAverageTicket = useMemo(
    () => (prevTotalSalesCount ? prevTotalPeriod / prevTotalSalesCount : 0),
    [prevTotalPeriod, prevTotalSalesCount],
  );

  const peakHour = useMemo(() => {
    if (!rawSales.length) return null;
    const counts = {};
    rawSales.forEach((s) => {
      const h = new Date(s.created_at).getHours();
      counts[h] = (counts[h] || 0) + 1;
    });
    const peak = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return { hour: Number(peak[0]), count: peak[1] };
  }, [rawSales]);

  // Recorrência dentro do período, pelo telefone (mesma regra de summarizeSales em lib/salesInsights)
  const recurring = useMemo(() => {
    const byPhone = {};
    rawSales.forEach((s) => {
      const phone = String(s.costumer_phone ?? "").replace(/\D/g, "");
      if (phone) byPhone[phone] = (byPhone[phone] || 0) + 1;
    });
    const counts = Object.values(byPhone);
    const repeat = counts.filter((n) => n > 1);
    const repeatSales = repeat.reduce((a, b) => a + b, 0);
    return {
      identified: counts.length,
      repeat: repeat.length,
      pct: rawSales.length ? Math.round((repeatSales / rawSales.length) * 100) : 0,
    };
  }, [rawSales]);

  const deliveryFees = useMemo(
    () =>
      rawSales.reduce(
        (acc, s) => {
          const fee = Number(s.delivery_fee) || 0;
          if (fee > 0) {
            acc.total += fee;
            acc.count += 1;
          }
          return acc;
        },
        { total: 0, count: 0 },
      ),
    [rawSales],
  );

  const hasNetValues = useMemo(() => {
    return rawSales.some((sale) => sale.net_total !== null);
  }, [rawSales]);

  if (loading || ownerRole === null || (loadingSales && !loadedOnce))
    return (
      <div role="status" aria-label="Carregando" className="px-2">
        <div className="w-full max-w-[1100px] space-y-4 mt-2">
          <div className="flex items-center gap-3 mb-5">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <Skeleton className="h-28 rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <Skeleton className="h-72 rounded-xl" />
        </div>
      </div>
    );

  if (ownerRole === "free" || ownerRole === "plus") {
    return (
      <div className="p-4">
        <p className="font-bold">Você não tem permissão para acessar essa área</p>
        <a href="/dashboard" className="py-2 underline color-gray">
          Voltar
        </a>
      </div>
    );
  }

  const currencySymbol = getCurrencySymbol(menu?.currency);

  // Um eixo só: faturamento na linha; a quantidade de vendas aparece no tooltip e no cartão acima
  const lineColor = colors?.series[3]; // azul: o mesmo dos produtos mais vendidos
  const chartData = {
    labels: salesData.map((d) => d.label),
    datasets: [
      {
        label: `Vendas (${currencySymbol})`,
        data: salesData.map((d) => d.total),
        borderColor: lineColor,
        backgroundColor: lineColor ? `${lineColor}1f` : undefined,
        fill: "origin",
        tension: 0,
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBackgroundColor: lineColor,
        pointHoverBorderColor: colors?.surface,
        pointHoverBorderWidth: 2,
        borderWidth: 2,
      },
      // Sem comparação carregada (prevRawSales null), a linha tracejada não aparece
      ...(prevRawSales
        ? [
            {
              label: "Período anterior",
              data: salesData.map((d) => d.prevTotal),
              borderColor: colors?.ink,
              borderDash: [6, 4],
              borderWidth: 1.5,
              tension: 0,
              pointRadius: 0,
              pointHoverRadius: 0,
              fill: false,
            },
          ]
        : []),
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index", intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        displayColors: false,
        callbacks: {
          label: (context) =>
            `${context.datasetIndex === 1 ? "Período anterior: " : ""}${formatCurrency(context.parsed.y || 0, menu?.currency)}`,
          afterLabel: (context) => {
            if (context.datasetIndex === 1) return "";
            const count = salesData[context.dataIndex]?.count ?? 0;
            return `${count} ${count === 1 ? "venda" : "vendas"}`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: { callback: (v) => `${currencySymbol} ${Number(v).toLocaleString("pt-BR")}`, color: colors?.ink },
        grid: { color: colors?.grid },
        border: { display: false },
      },
      x: {
        ticks: {
          color: colors?.ink,
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: granularity === "day" ? 10 : granularity === "week" ? 12 : 8,
        },
        grid: { display: false },
        border: { display: false },
      },
    },
  };

  const granularityLabel =
    granularity === "hour"
      ? "por hora"
      : granularity === "day"
        ? "por dia"
        : granularity === "week"
          ? "por semana"
          : "por mês";

  const calcVariation = (current, prev) => {
    if (prev === 0) return null;
    const pct = ((current - prev) / prev) * 100;
    return pct;
  };

  const renderVariation = (pct) => {
    if (!prevRawSales) return <span className="text-xs color-gray mt-1">Comparação indisponível</span>;
    if (pct === null) return <span className="text-xs color-gray mt-1">— vs período anterior</span>;
    const isPositive = pct > 0;
    const isZero = pct === 0;
    const color = isZero ? "color-gray" : isPositive ? "text-st-done" : "text-brand-red";
    const arrow = isZero ? "" : isPositive ? "↑" : "↓";
    return (
      <span className={`text-xs ${color} mt-1`}>
        {arrow} {Math.abs(pct).toFixed(1)}% vs período anterior
      </span>
    );
  };

  return (
    <div className="px-2">
      <div className="w-full max-w-[1100px] min-h-[calc(100dvh-110px)]">
        {/* Header */}
        <div className="mb-5 mt-2 flex items-start justify-between gap-3">
          <div className="flex items-start">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="p-2 rounded-xl hover:bg-[var(--translucid)] transition cursor-pointer"
                onClick={() => setSelectedTab("sales")}
                aria-label="Voltar"
              >
                <FaChevronLeft />
              </button>

              <div>
                <h2 className="font-semibold leading-tight">Dashboard de vendas</h2>
                <p className="text-sm color-gray">
                  {formatLabelDate(startDate)} - {formatLabelDate(endDate)} • {granularityLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="p-2 rounded-lg hover:bg-[var(--translucid)] transition opacity-90 hover:opacity-100"
              onClick={() => fetchSalesInPeriod(true)}
              aria-label="Atualizar"
            >
              <FaSyncAlt />
            </button>
          </div>

          <button
            type="button"
            className="p-2 rounded-lg flex items-center gap-2 bg-translucid border border-[var(--translucid)] hover:bg-[var(--translucid)] transition opacity-90 hover:opacity-100 text-sm"
            onClick={handleExportCSV}
            aria-label="Exportar CSV"
            title="Exportar CSV"
          >
            <FaDownload />
            <span className="hidden xs:inline">Exportar CSV</span>
          </button>
        </div>

        {hasNetValues && (
          <div className="mb-3 p-3 bg-translucid rounded-xl">
            <p>Selecione o tipo de valor exibido</p>
            <p className="text-sm mb-2 text-[var(--gray)]">Bruto inclui taxas; líquido considera os descontos aplicados.</p>
            <div className="inline-flex rounded-xl bg-translucid">
              <button
                type="button"
                onClick={() => setValueMode("gross")}
                className={`cursor-pointer min-w-24 rounded-lg px-4 py-2 text-sm font-medium ${
                  valueMode === "gross" ? "bg-translucid text-gray" : "text-[var(--gray)] hover:text-[var(--foreground)]"
                }`}
              >
                Bruto
              </button>

              <button
                type="button"
                onClick={() => setValueMode("net")}
                className={`cursor-pointer min-w-24 rounded-lg px-4 py-2 text-sm font-medium ${
                  valueMode === "net" ? "bg-translucid text-gray" : "text-[var(--gray)] hover:text-[var(--foreground)]"
                }`}
              >
                Líquido
              </button>
            </div>
          </div>
        )}

        {/* Filtros (card) */}
        <div className="bg-translucid border border-translucid rounded-xl p-4 mb-4">
          <div className="flex flex-wrap gap-2 mb-4">
            {PRESETS.map((p) => {
              const [s, e] = p.range();
              const active = s === startDate && e === endDate;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setSingleDate("");
                    setPendingStartDate(s);
                    setPendingEndDate(e);
                    setStartDate(s);
                    setEndDate(e);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1.5 text-sm transition ${
                    active ? "bg-verde text-white" : "bg-translucid hover:bg-[var(--translucid)]"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-semibold">Início</label>
              <input
                type="date"
                value={pendingStartDate}
                onChange={(e) => {
                  setPendingStartDate(e.target.value);
                  setSingleDate("");
                }}
                className="h-11 w-full rounded-xl border border-[var(--high-translucid)] bg-[var(--low-translucid)] px-3 text-[15px] outline-none transition focus:border-brand-select/70"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-sm font-semibold">Fim</label>
              <input
                type="date"
                value={pendingEndDate}
                onChange={(e) => {
                  setPendingEndDate(e.target.value);
                  setSingleDate("");
                }}
                className="h-11 w-full rounded-xl border border-[var(--high-translucid)] bg-[var(--low-translucid)] px-3 text-[15px] outline-none transition focus:border-brand-select/70"
              />
            </div>

            <button
              className="cursor-pointer py-2 px-3 bg-verde hover:opacity-90 text-white rounded-full transition w-full"
              onClick={() => {
                // validação de limite já acontece no fetch, mas aqui dá um “feedback” antes
                setStartDate(pendingStartDate);
                setEndDate(pendingEndDate);
              }}
            >
              Aplicar filtros
            </button>
          </div>

          <p className="text-xs color-gray mt-3">Limite de intervalo: até {MAX_RANGE_YEARS} anos.</p>
        </div>

        <div className={`transition-opacity ${loadingSales ? "opacity-50 pointer-events-none" : ""}`} aria-busy={loadingSales}>
        {INSIGHTS_ROLES.includes(ownerRole) && (
          <SalesInsights key={`${startDate}:${endDate}`} startDate={startDate} endDate={endDate} />
        )}

        {/* KPIs (grid) */}
        <div className="grid gap-4 sm:grid-cols-3 mb-4">
          <div className="bg-translucid border border-translucid rounded-xl p-4 flex flex-col">
            <p className="text-sm color-gray">Total no período</p>
            <p className="text-2xl font-bold mt-1">{formatCurrency(totalPeriod, menu?.currency)}</p>
            {renderVariation(calcVariation(totalPeriod, prevTotalPeriod))}
          </div>

          <div className="bg-translucid border border-translucid rounded-xl p-4 flex flex-col">
            <p className="text-sm color-gray">Quantidade de vendas</p>
            <p className="text-2xl font-bold mt-1">{totalSalesCount}</p>
            {renderVariation(calcVariation(totalSalesCount, prevTotalSalesCount))}
          </div>

          <div className="bg-translucid border border-translucid rounded-xl p-4 flex flex-col">
            <p className="text-sm color-gray">Ticket médio</p>
            <p className="text-2xl font-bold mt-1">{formatCurrency(averageTicket, menu?.currency)}</p>
            {renderVariation(calcVariation(averageTicket, prevAverageTicket))}
          </div>
        </div>

        {/* Recorrência e taxas de entrega */}
        <div className="grid gap-4 sm:grid-cols-2 mb-4">
          <div className="bg-translucid border border-translucid rounded-xl p-4 flex flex-col">
            <p className="text-sm color-gray">Vendas de clientes recorrentes</p>
            <p className="text-2xl font-bold mt-1">{recurring.pct}%</p>
            <span className="text-xs color-gray mt-1">
              {recurring.repeat} de {recurring.identified} clientes identificados compraram mais de uma vez no período
            </span>
          </div>

          <div className="bg-translucid border border-translucid rounded-xl p-4 flex flex-col">
            <p className="text-sm color-gray">Taxas de entrega</p>
            <p className="text-2xl font-bold mt-1">{formatCurrency(deliveryFees.total, menu?.currency)}</p>
            <span className="text-xs color-gray mt-1">
              {deliveryFees.count} {deliveryFees.count === 1 ? "venda com taxa" : "vendas com taxa"} no período
            </span>
          </div>
        </div>

        {/* Horário de pico */}
        {peakHour && (
          <div className="bg-translucid border border-translucid rounded-xl p-4 mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info/10 text-info">
              <FaClock />
            </span>
            <div>
              <p className="text-sm color-gray">Horário de pico no período</p>
              <p className="font-semibold">
                Entre {pad2(peakHour.hour)}h e {pad2((peakHour.hour + 1) % 24)}h —{" "}
                {peakHour.count} pedidos nesse horário
              </p>
            </div>
          </div>
        )}

        {/* Gráfico */}
        <div className="bg-translucid border border-translucid rounded-xl p-4 overflow-x-auto">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <h3 className="text-base font-semibold">Faturamento {granularityLabel}</h3>
            {prevRawSales && (
              <div className="flex items-center gap-4 text-xs color-gray">
                <span className="flex items-center gap-1.5">
                  <span className="w-4 border-t-2" style={{ borderColor: lineColor }} /> Período atual
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-4 border-t-2 border-dashed" style={{ borderColor: colors?.ink }} /> Período anterior
                </span>
              </div>
            )}
          </div>
          {salesData.length === 0 ? (
            <p className="text-center color-gray">Nenhuma venda nesse período.</p>
          ) : (
            <div className="min-w-[600px] sm:min-w-full h-[320px] sm:h-[420px]">
              <Line data={chartData} options={chartOptions} />
            </div>
          )}
        </div>

        {/* Donuts */}
        <div className="mt-6">
          <SalesCharts sales={rawSales} getSaleValue={getSaleValue} currency={menu?.currency} />
        </div>
        </div>
      </div>
    </div>
  );
};

export default SalesDashboard;
