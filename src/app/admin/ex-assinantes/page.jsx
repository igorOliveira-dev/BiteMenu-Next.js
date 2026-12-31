"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { plans } from "@/consts/Plans";
import { brDate } from "@/lib/brDate";
import Loading from "@/components/Loading";
import Return from "@/components/Return";
import { useAlert } from "@/providers/AlertProvider";

const gray = { color: "var(--gray)" };
const REASONS = { unpaid: "não pagou", canceled: "cancelou", legacy: "era da Stripe" };

// Vantagem de cada plano citada na mensagem (conferir com src/consts/Plans.jsx ao mudar os planos)
const BENEFITS = {
  plus: "No Plus você recebe *pedidos sem limite* (no Free são 30 por mês no painel) e ainda pode cobrar a taxa de entrega por bairro ou por raio.",
  pro: "No Pro você recebe *pedidos sem limite*, imprime os pedidos, acompanha o relatório de vendas e cria cupons e programa de fidelidade para o cliente voltar a comprar.",
  business: "No Business você tem *itens e pedidos sem limite*, controle de estoque, tela de cozinha, comandas com QR Code e logins para a equipe.",
  enterprise: "No Enterprise você tem *Atendente IA no cardápio*, landing page criada com IA e layout personalizado, além de tudo do Business.",
};
const DEFAULT_BENEFIT = "Nos planos pagos você recebe *pedidos sem limite* (no Free são 30 por mês no painel) e ainda pode cobrar a taxa de entrega por bairro ou por raio.";

const planName = (id) => plans.find((p) => p.id === id)?.name;

// Telefone sem DDI (10 ou 11 dígitos) é do Brasil
function whatsappLink(r) {
  const digits = r.phone.replace(/\D/g, "");
  const number = digits.length <= 11 ? `55${digits}` : digits;
  const name = r.display_name?.trim().split(/\s+/)[0];
  const plan = planName(r.last_plan);
  const link = `https://www.bitemenu.com.br/dashboard/pricing${plan ? `?plan=${r.last_plan}` : ""}`;
  const text = `Olá${name ? `, ${name}` : ""}! Aqui é o Igor, do Bite Menu. Feliz 2027! 🎉

Que tal começar o ano novo com seu plano${plan ? ` ${plan}` : ""} de volta? ${BENEFITS[r.last_plan] ?? DEFAULT_BENEFIT}

Seu cardápio continua salvo, e com o cupom *VOLTE15* você ganha *15% de desconto* no primeiro pagamento.

É só reativar por aqui e usar o cupom na tela de pagamento:
${link}

Se teve algum problema ou faltou alguma coisa no sistema, me conta que eu te ajudo.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

async function api(options = {}) {
  const { data } = await supabase.auth.getSession();
  const res = await fetch("/api/admin/ex-assinantes", {
    ...options,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` },
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || "Erro");
  return body;
}

export default function AdminExAssinantesPage() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("todo"); // "todo" | "sent"
  const [savingId, setSavingId] = useState(null);
  const alert = useAlert();

  useEffect(() => {
    api()
      .then(setRows)
      .catch((e) => setError(e.message));
  }, []);

  const mark = async (id, contacted) => {
    setSavingId(id);
    try {
      const { contacted_at } = await api({ method: "POST", body: JSON.stringify({ id, contacted }) });
      setRows((list) => list.map((r) => (r.id === id ? { ...r, contacted_at } : r)));
    } catch (e) {
      alert(e.message);
    }
    setSavingId(null);
  };

  if (error) {
    return (
      <div className="p-4 text-center">
        <p className="text-red-500">{error}</p>
        <p className="text-sm mt-1" style={gray}>
          Colunas não criadas? Rode tasks/sql/ex-assinantes.sql e ex-assinantes-whatsapp.sql no Supabase.
        </p>
      </div>
    );
  }
  if (!rows) return <Loading />;

  const s = search.trim().toLowerCase();
  const sentCount = rows.filter((r) => r.contacted_at).length;
  const tabs = [
    ["todo", `A enviar (${rows.length - sentCount})`],
    ["sent", `Mensagem enviada (${sentCount})`],
  ];
  const inTab = rows.filter((r) => !!r.contacted_at === (tab === "sent"));
  const visible = inTab.filter((r) => !s || [r.display_name, r.email, r.phone].some((v) => v?.toLowerCase().includes(s)));

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center gap-2">
        <Return />
        <div>
          <h1 className="text-xl font-bold">Ex-assinantes</h1>
          <p className="text-sm" style={gray}>
            {rows.length} já pagaram um plano e hoje estão no Free
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`cursor-pointer px-4 py-1.5 rounded-full text-sm border border-[var(--translucid)] ${
              tab === id ? "bg-brand-select text-white font-semibold" : "bg-translucid hover:opacity-80"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Nome, e-mail ou telefone..."
        className="px-3 py-1 w-full rounded bg-translucid border border-translucid text-sm"
      />

      {visible.length === 0 ? (
        <p className="text-sm" style={gray}>
          Nenhum ex-assinante encontrado.
        </p>
      ) : (
        <ul className="space-y-2">
          {visible.map((r) => (
            <li key={r.id} className="p-4 rounded-2xl bg-translucid border border-[var(--translucid)] text-sm space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{r.display_name || "Sem nome"}</span>
                <span className="text-xs ml-auto" style={gray}>
                  {[planName(r.last_plan), REASONS[r.paid_ended_reason]].filter(Boolean).join(" · ")}
                </span>
              </div>
              <p className="text-xs" style={gray}>
                {r.email} {r.phone && <>· {r.phone}</>}
              </p>
              <p className="text-xs" style={gray}>
                saiu em {brDate(r.paid_ended_at)} · último acesso: {brDate(r.last_access_at) || "—"}
              </p>
              {r.contacted_at && (
                <p className="text-xs" style={gray}>
                  mensagem enviada em {brDate(r.contacted_at)}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                {r.phone ? (
                  <a href={whatsappLink(r)} target="_blank" rel="noopener noreferrer" className="underline text-brand-red">
                    Chamar no WhatsApp
                  </a>
                ) : (
                  <span style={gray}>Sem telefone</span>
                )}
                <button
                  type="button"
                  disabled={savingId === r.id}
                  onClick={() => mark(r.id, !r.contacted_at)}
                  className="cursor-pointer px-3 py-1.5 rounded-full border border-[var(--translucid)] hover:opacity-80 disabled:opacity-50"
                >
                  {savingId === r.id ? "Salvando..." : r.contacted_at ? "Desmarcar" : "Marcar como enviada"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
