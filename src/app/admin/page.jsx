"use client";

import React, { useEffect, useState } from "react";
import useAllMenus from "@/hooks/useAllMenus";
import useUser from "@/hooks/useUser";
import { supabase } from "@/lib/supabaseClient";
import Loading from "@/components/Loading";
import Return from "@/components/Return";
import SearchSelect from "@/components/SearchSelect";
import { ACQUISITION_SOURCE_LABELS } from "@/lib/acquisitionSourceOptions";
import {
  AreaChart,
  Area,
  ComposedChart,
  Bar,
  Legend,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const Admin = () => {
  const { menus, loading: menusLoading } = useAllMenus();
  // designer não vê nada de pagamento (ValidaPay)
  const { profile } = useUser();
  const isAdmin = profile?.role === "admin";
  const [fullMenus, setFullMenus] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [avgPerWeekday, setAvgPerWeekday] = useState(null);
  const [monthlyGrowth, setMonthlyGrowth] = useState([]);

  const [showCharts, setShowCharts] = useState(true);

  const [sortByLastAccess, setSortByLastAccess] = useState(false);
  const [onlyLast7Days, setOnlyLast7Days] = useState(false);
  const [showOnlyPlusPro, setShowOnlyPlusPro] = useState(false);
  const [onlyEnterprise, setOnlyEnterprise] = useState(false);
  const [utmSource, setUtmSource] = useState("");

  const [subStatuses, setSubStatuses] = useState({});

  useEffect(() => {
    if (!isAdmin) return;
    supabase.auth
      .getSession()
      .then(({ data }) =>
        fetch("/api/validapay/admin-statuses", {
          headers: { Authorization: `Bearer ${data.session?.access_token}` },
        }),
      )
      .then((res) => (res.ok ? res.json() : {}))
      .then(setSubStatuses)
      .catch(() => {});
  }, [isAdmin]);

  // 🔹 Novos clientes x novos pagantes por dia
  const [daily, setDaily] = useState(null);
  const [dailyRange, setDailyRange] = useState(30);

  useEffect(() => {
    if (!isAdmin) return;
    supabase.auth
      .getSession()
      .then(({ data }) =>
        fetch("/api/validapay/admin-daily", {
          headers: { Authorization: `Bearer ${data.session?.access_token}` },
        }),
      )
      .then((res) => (res.ok ? res.json() : null))
      .then(setDaily)
      .catch(() => {});
  }, [isAdmin]);

  const PAGE_SIZE = 15;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    const fetchOwnerProfiles = async () => {
      if (menusLoading) return;

      setLoading(true);

      if (!menus || menus.length === 0) {
        setFullMenus([]);
        setLoading(false);
        return;
      }

      const ownerIds = [...new Set(menus.map((menu) => menu.owner_id))];

      const chunkSize = 100;
      const allProfiles = [];
          
      for (let i = 0; i < ownerIds.length; i += chunkSize) {
        const chunk = ownerIds.slice(i, i + chunkSize);
      
        const { data, error } = await supabase
          .from("profiles")
          .select("id, display_name, email, role, phone, acquisition_source")
          .in("id", chunk);
      
        if (error) {
          console.error("Erro ao buscar perfis:", error);
          continue;
        }
      
        allProfiles.push(...data);
      }
      
      const profilesMap = new Map(
        allProfiles.map((p) => [p.id, p])
      );
      
      const merged = menus.map((menu) => {
        const ownerProfile = profilesMap.get(menu.owner_id);
      
        return {
          ...menu,
          owner_name: ownerProfile?.display_name || "Sem nome",
          owner_email: ownerProfile?.email || "Sem e-mail",
          owner_role: ownerProfile?.role || "desconhecido",
          owner_phone: ownerProfile?.phone || "Sem telefone",
          owner_acquisition_source: ownerProfile?.acquisition_source || null,
        };
      });
      
      setFullMenus(merged);
      setLoading(false);
    };

    fetchOwnerProfiles();
  }, [menus, menusLoading]);

  useEffect(() => {
    if (fullMenus.length === 0) return;

    const filteredMenus = fullMenus.filter((m) => m.id !== "3c3d7889-fa34-4bb3-a9c1-9950c76c6a81");

    const dates = filteredMenus.map((m) => new Date(m.created_at));
    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));

    const diffMs = maxDate - minDate;
    const weeks = diffMs / (1000 * 60 * 60 * 24 * 7);
    const totalWeeks = Math.max(1, weeks);

    const counts = Array(7).fill(0);
    dates.forEach((d) => counts[d.getDay()]++);

    const averages = counts.map((c) => c / totalWeeks);
    setAvgPerWeekday(averages);
  }, [fullMenus]);

  // 🔹 Crescimento acumulado de clientes por mês (baseado nos menus)
  useEffect(() => {
    if (fullMenus.length === 0) {
      setMonthlyGrowth([]);
      return;
    }

    const sorted = [...fullMenus].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    const monthlyCounts = {};
    sorted.forEach((m) => {
      const date = new Date(m.created_at);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      monthlyCounts[key] = (monthlyCounts[key] || 0) + 1;
    });

    const sortedKeys = Object.keys(monthlyCounts).sort();
    let cumulative = 0;

    const data = sortedKeys.map((key) => {
      cumulative += monthlyCounts[key];
      const [year, month] = key.split("-");
      const label = new Date(Number(year), Number(month) - 1).toLocaleDateString("pt-BR", {
        month: "short",
        year: "2-digit",
      });
      return { month: label, total: cumulative };
    });

    setMonthlyGrowth(data);
  }, [fullMenus]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [search, sortByLastAccess, onlyLast7Days, showOnlyPlusPro, onlyEnterprise, utmSource]);

  if (loading || menusLoading) return <Loading />;

  // 🔹 FILTRAGEM + ORDENAÇÃO
  let visibleMenus = [...fullMenus];

  if (search.trim() !== "") {
    const s = search.toLowerCase();
    visibleMenus = visibleMenus.filter((m) => m.title.toLowerCase().includes(s));
  }

  if (onlyLast7Days) {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    visibleMenus = visibleMenus.filter((m) => m.last_access_at && new Date(m.last_access_at) >= sevenDaysAgo);
  }

  if (sortByLastAccess) {
    visibleMenus.sort((a, b) => new Date(b.last_access_at || 0) - new Date(a.last_access_at || 0));
  } else {
    visibleMenus.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  if (showOnlyPlusPro) {
    visibleMenus = visibleMenus.filter((m) => ["plus", "pro", "business", "enterprise"].includes(m.owner_role));
  }

  if (onlyEnterprise) {
    visibleMenus = visibleMenus.filter((m) => m.owner_role === "enterprise");
  }

  if (utmSource) {
    visibleMenus = visibleMenus.filter((m) =>
      utmSource === "none" ? !m.owner_acquisition_source : m.owner_acquisition_source === utmSource
    );
  }

  const utmSources = [...new Set(fullMenus.map((m) => m.owner_acquisition_source).filter(Boolean))].sort();

  // Dias no fuso do navegador, do mais antigo pro de hoje
  const dayKey = (d) => new Date(d).toLocaleDateString("en-CA");
  const dailyData = [];
  if (daily) {
    // Novos clientes = menus criados
    const menuDates = fullMenus.map((m) => m.created_at).sort();
    const menusPerDay = {};
    const payingPerDay = {};
    menuDates.forEach((d) => (menusPerDay[dayKey(d)] = (menusPerDay[dayKey(d)] || 0) + 1));
    daily.paying.forEach((d) => (payingPerDay[dayKey(d)] = (payingPerDay[dayKey(d)] || 0) + 1));

    // "all": do primeiro menu até hoje
    const days =
      dailyRange === "all" && menuDates.length
        ? Math.ceil((new Date(dayKey(new Date())) - new Date(dayKey(menuDates[0]))) / 86400000) + 1
        : dailyRange === "all"
          ? 1
          : dailyRange;

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = dayKey(date);
      dailyData.push({
        day: date.toLocaleDateString(
          "pt-BR",
          days > 90 ? { day: "2-digit", month: "2-digit", year: "2-digit" } : { day: "2-digit", month: "2-digit" },
        ),
        clientes: menusPerDay[key] || 0,
        pagantes: payingPerDay[key] || 0,
      });
    }
  }
  const dailyMenus = dailyData.reduce((s, d) => s + d.clientes, 0);
  const dailyPaying = dailyData.reduce((s, d) => s + d.pagantes, 0);

  const paginatedMenus = visibleMenus.slice(0, visibleCount);
  const hasMore = visibleCount < visibleMenus.length;

  return (
    <div className="p-4">
      <div className="mb-4 flex items-center justify-center">
        <Return />
        <h1 className="default-h1 text-center">Admin dashboard</h1>
      </div>

      {isAdmin && (
        <>
          <p className="text-center mb-2 text-sm">
            <a href="/admin/motivos-cancelamento" className="underline text-brand-red">
              Motivos de cancelamento
            </a>
          </p>

          <p className="text-center mb-2 text-sm">
            <a href="/admin/pagamentos" className="underline text-brand-red">
              Pagamentos ValidaPay
            </a>
          </p>

          <p className="text-center mb-2 text-sm">
            <a href="/admin/remarketing" className="underline text-brand-red">
              Remarketing por e-mail
            </a>
          </p>

          <p className="text-center mb-2 text-sm">
            <a href="/admin/ex-assinantes" className="underline text-brand-red">
              Ex-assinantes (WhatsApp)
            </a>
          </p>

          <p className="text-center mb-2 text-sm">
            <a href="/admin/clientes" className="underline text-brand-red">
              Clientes (não donos)
            </a>
          </p>

          <p className="text-center mb-2 text-sm">
            <a href="/admin/docs" className="underline text-brand-red">
              Documentação (guias e revisões)
            </a>
          </p>
        </>
      )}

      <p className="text-center mb-2 text-sm">
        <a href="/admin/pesquisa-de-perfil" className="underline text-brand-red">
          Pesquisa de perfil
        </a>
      </p>

      <p className="text-center mb-4 text-sm">
        <button onClick={() => setShowCharts(!showCharts)}>{showCharts ? "Ocultar gráficos" : "Mostrar gráficos"}</button>
      </p>

      {showCharts && (
        <>
          {" "}
          {/* 🔹 Novos clientes x novos pagantes por dia */}
          {isAdmin && (
            <div className="w-full max-w-4xl mx-auto mb-10">
              <h3 className="text-sm text-gray-400 mb-2 text-center">Novos clientes x novos pagantes por dia</h3>
              <div className="flex flex-wrap justify-center gap-2 mb-2">
                {[
                  [7, "7 dias"],
                  [30, "30 dias"],
                  [90, "90 dias"],
                  [180, "180 dias"],
                  [365, "1 ano"],
                  ["all", "Tudo"],
                ].map(([n, label]) => (
                  <button
                    key={n}
                    onClick={() => setDailyRange(n)}
                    className={`px-3 py-1 rounded text-xs border ${
                      dailyRange === n ? "bg-bite border-bite text-white" : "bg-translucid border-translucid"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!daily ? (
                <p className="text-center text-xs text-gray-400 h-64 flex items-center justify-center">Carregando...</p>
              ) : (
                <>
                  <p className="text-center text-xs text-gray-400 mb-2">
                    {dailyMenus} novos menus · {dailyPaying} pagantes
                    <br />
                    <span className="text-[11px]">pagantes = 1º pagamento de assinatura ValidaPay (Stripe antigo não entra)</span>
                  </p>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={dailyData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                        <XAxis dataKey="day" stroke="#999" fontSize={12} />
                        <YAxis stroke="#999" fontSize={12} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{ backgroundColor: "#2a2220", border: "1px solid #fbf5ef26" }}
                          labelStyle={{ color: "#fff" }}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Area
                          type="monotone"
                          dataKey="clientes"
                          name="Novos clientes (menus)"
                          stroke="#d42020"
                          fill="#d42020"
                          fillOpacity={0.2}
                          strokeWidth={2}
                        />
                        <Bar
                          dataKey="pagantes"
                          name="Novos pagantes"
                          fill="#8c7566"
                          barSize={dailyData.length > 30 ? undefined : 12}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}
            </div>
          )}
          {/* 🔹 Gráfico de crescimento acumulado de clientes (menus) */}
          {monthlyGrowth.length > 0 && (
            <div className="w-full max-w-4xl mx-auto h-64 mb-10">
              <h3 className="text-sm text-gray-400 mb-2 text-center">Crescimento acumulado de clientes por mês</h3>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyGrowth}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis dataKey="month" stroke="#999" fontSize={12} />
                  <YAxis stroke="#999" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#2a2220", border: "1px solid #fbf5ef26" }}
                    labelStyle={{ color: "#fff" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total de clientes"
                    stroke="#d42020"
                    fill="#d42020"
                    fillOpacity={0.2}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </>
      )}

      {/* 🔹 Filtros */}
      <div className="flex flex-col items-center gap-4 mb-4">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Pesquisar..."
          className="px-3 py-1 w-full rounded bg-translucid border border-translucid text-sm max-w-lg"
        />

        <SearchSelect
          value={utmSource}
          onChange={setUtmSource}
          className="max-w-lg"
          options={[
            { value: "", label: "Todas as origens (utm_source)" },
            { value: "none", label: "Sem origem" },
            ...utmSources.map((src) => ({ value: src, label: ACQUISITION_SOURCE_LABELS[src] || src })),
          ]}
        />

        <div className="flex gap-4 flex-wrap justify-center">
          <label className="flex items-center gap-2 text-sm text-gray-300">
            Apenas pagantes
            <input
              type="checkbox"
              checked={showOnlyPlusPro}
              onChange={(e) => setShowOnlyPlusPro(e.target.checked)}
              className="toggle toggle-primary"
            />
          </label>

          <label className="flex items-center gap-2 text-sm text-gray-300">
            Apenas Enterprise
            <input
              type="checkbox"
              checked={onlyEnterprise}
              onChange={(e) => setOnlyEnterprise(e.target.checked)}
              className="toggle toggle-primary"
            />
          </label>

          <label className="flex items-center gap-2 text-sm text-gray-300">
            Ordenar por último acesso
            <input
              type="checkbox"
              checked={sortByLastAccess}
              onChange={(e) => {
                setSortByLastAccess(e.target.checked);
              }}
              className="toggle toggle-primary"
            />
          </label>

          <label className="flex items-center gap-2 text-sm text-gray-300">
            Apenas acessados nos últimos 7 dias
            <input
              type="checkbox"
              checked={onlyLast7Days}
              onChange={(e) => setOnlyLast7Days(e.target.checked)}
              className="toggle toggle-primary"
            />
          </label>
        </div>
      </div>

      <p className="my-28 text-3xl xs:text-5xl sm:text-7xl lg:text-9xl font-bold text-center">
        <span>{visibleMenus.length}</span> Registros
        <span className="text-[var(--gray)] text-xs ml-2">(de {fullMenus.length} no total)</span>
      </p>

      {paginatedMenus.length === 0 ? (
        <p className="text-[var(--gray)]">Nenhum cardápio encontrado.</p>
      ) : (
        <ul className="space-y-2">
          <h3>Lista de registros:</h3>
          {paginatedMenus.map((menu) => (
            <li
              key={menu.id}
              className={`p-4 bg-translucid border ${
                menu.owner_role === "admin"
                  ? "border-red-500"
                  : menu.owner_role === "plus"
                    ? "border-2 border-verde"
                    : menu.owner_role === "pro"
                      ? "border-4 border-azul"
                      : menu.owner_role === "business"
                        ? "border-6 border-brasa"
                        : menu.owner_role === "enterprise"
                          ? "border-6 border-mostarda"
                          : "border-translucid"
              } rounded-lg flex flex-col gap-2`}
            >
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold">{menu.title}</h2>
                <span className="text-xs text-gray-400 ml-auto">{menu.items_count ?? 0} itens</span>
              </div>

              <p className="text-xs text-gray-400 font-mono">
                criado em {new Date(menu.created_at).toLocaleString("pt-BR")}
              </p>

              <p className="text-xs text-gray-400">
                último acesso:{" "}
                {menu.last_access_at ? (
                  <span className="font-mono">{new Date(menu.last_access_at).toLocaleString("pt-BR")}</span>
                ) : (
                  <span className="italic text-gray-500">sem dados</span>
                )}
              </p>

              <p className="text-xs text-gray-400 flex items-center gap-2">
                <span>
                  dono: <span className="font-semibold text-white">{menu.owner_name}</span> (
                  <span className="font-mono">{menu.owner_role}</span>)
                </span>
                {menu.owner_acquisition_source && menu.owner_acquisition_source !== "direct" && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-translucid border border-[var(--translucid)] text-gray-400">
                    {ACQUISITION_SOURCE_LABELS[menu.owner_acquisition_source] || menu.owner_acquisition_source}
                  </span>
                )}
              </p>

              {subStatuses[menu.owner_id] && (
                <p className="text-xs text-gray-400">
                  ValidaPay: <span className="font-mono text-white">{subStatuses[menu.owner_id]}</span>
                </p>
              )}

              <p className="text-xs text-gray-400">
                email: <span className="font-semibold text-white">{menu.owner_email}</span>
              </p>

              <a href={`${window.location.origin}/menu/${menu.slug}`} target="_blank" className="underline text-brand-red">
                acessar
              </a>

              <a href={`https://wa.me/${menu.owner_phone}`} target="_blank" className="underline text-brand-red">
                whatsapp
              </a>
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <div className="flex justify-center mt-6">
          <button
            onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            className="px-6 py-2 rounded-lg border border-translucid bg-translucid hover:opacity-80 transition"
          >
            Ver mais
          </button>
        </div>
      )}
    </div>
  );
};

export default Admin;
