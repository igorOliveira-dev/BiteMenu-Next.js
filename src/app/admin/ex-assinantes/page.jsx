"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import { plans } from "@/consts/Plans";
import { brDate } from "@/lib/brDate";
import Loading from "@/components/Loading";
import Return from "@/components/Return";

const gray = { color: "var(--gray)" };
const REASONS = { unpaid: "não pagou", canceled: "cancelou", legacy: "era da Stripe" };

const planName = (id) => plans.find((p) => p.id === id)?.name;

// Telefone sem DDI (10 ou 11 dígitos) é do Brasil
function whatsappLink(r) {
  const digits = r.phone.replace(/\D/g, "");
  const number = digits.length <= 11 ? `55${digits}` : digits;
  const name = r.display_name?.trim().split(/\s+/)[0];
  const plan = planName(r.last_plan);
  const link = `https://www.bitemenu.com.br/dashboard/pricing${plan ? `?plan=${r.last_plan}` : ""}`;
  const text = `Olá${name ? `, ${name}` : ""}! Aqui é o Igor, do Bite Menu. Feliz 2027! 🎉

Que tal começar o ano novo com seu plano${plan ? ` ${plan}` : ""} de volta? Seu cardápio continua salvo, e com o cupom *VOLTE15* você ganha *15% de desconto* no primeiro pagamento.

É só reativar por aqui e usar o cupom na tela de pagamento:
${link}

Se teve algum problema ou faltou alguma coisa no sistema, me conta que eu te ajudo.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export default function AdminExAssinantesPage() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) =>
        fetch("/api/admin/ex-assinantes", { headers: { Authorization: `Bearer ${data.session?.access_token}` } }),
      )
      .then(async (res) => (res.ok ? setRows(await res.json()) : setError((await res.json()).error || "Erro")))
      .catch((e) => setError(e.message));
  }, []);

  if (error) {
    return (
      <div className="p-4 text-center">
        <p className="text-red-500">{error}</p>
        <p className="text-sm mt-1" style={gray}>
          Colunas não criadas? Rode tasks/sql/ex-assinantes.sql no Supabase.
        </p>
      </div>
    );
  }
  if (!rows) return <Loading />;

  const s = search.trim().toLowerCase();
  const visible = rows.filter((r) => !s || [r.display_name, r.email, r.phone].some((v) => v?.toLowerCase().includes(s)));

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
              {r.phone && (
                <a href={whatsappLink(r)} target="_blank" rel="noopener noreferrer" className="underline text-brand-red text-xs">
                  Chamar no WhatsApp
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
