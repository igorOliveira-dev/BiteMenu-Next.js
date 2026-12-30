"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaClipboardList, FaTimes } from "react-icons/fa";
import useUser from "@/hooks/useUser";
import { supabase } from "@/lib/supabaseClient";
import { listOrderUsage } from "@/lib/queries/orders";
import { brToday } from "@/lib/brDate";
import {
  FREE_ORDER_LIMIT,
  FREE_ORDER_LIMIT_START_LABEL,
  FREE_ORDER_NEAR,
  freeOrderLimitStarted,
} from "@/consts/freeOrderLimit";

const STORAGE_KEY = "bite_menu_free_order_limit";
const SNOOZE = 7 * 86400000;

const monthName = (ymd) =>
  new Date(`${ymd}T12:00:00Z`).toLocaleDateString("pt-BR", { month: "long", timeZone: "America/Sao_Paulo" });

function snoozed() {
  try {
    return Date.now() - (Number(window.localStorage.getItem(STORAGE_KEY)) || 0) < SNOOZE;
  } catch {
    return false;
  }
}

// Aviso do limite de pedidos do Free (tasks/limite-pedidos). Antes do início aparece para todo o Free;
// depois, só a partir de 20 pedidos no mês. Quem chegou a 20 não consegue fechar.
export default function FreeOrderLimitNotice({ menuId, reloadKey }) {
  const { profile } = useUser();
  const [usage, setUsage] = useState(null);
  const [closed, setClosed] = useState(false);
  const isFree = profile?.role === "free";

  useEffect(() => {
    if (!isFree || !menuId) return;
    listOrderUsage(supabase, menuId).then(({ data, error }) => {
      // sem a contagem (SQL ainda não rodado ou falha), o aviso aparece sem o número
      if (error) console.warn("[limite de pedidos] contagem indisponível:", error.message);
      setUsage(data ?? []);
    });
  }, [isFree, menuId, reloadKey]);

  if (!isFree || !usage) return null;

  const started = freeOrderLimitStarted();
  const current = usage.find((u) => u.month.slice(0, 7) === brToday().slice(0, 7))?.count ?? 0;
  const peak = usage.reduce((max, u) => (u.count > (max?.count ?? 0) ? u : max), null);
  const affected = (started ? current : (peak?.count ?? 0)) >= FREE_ORDER_NEAR;

  if (started ? !affected : !affected && (closed || snoozed())) return null;

  const whatsapp = "Os pedidos acima disso continuam chegando no seu WhatsApp, mas os itens e o endereço só aparecem aqui no Plus.";
  const copy = !started
    ? {
        title: `A partir de ${FREE_ORDER_LIMIT_START_LABEL}, o Free inclui ${FREE_ORDER_LIMIT} pedidos por mês no painel`,
        text: `${affected ? `Você chegou a ${peak.count} pedidos em ${monthName(peak.month)}. ` : ""}${whatsapp}`,
      }
    : current > FREE_ORDER_LIMIT
      ? {
          title: `Você passou dos ${FREE_ORDER_LIMIT} pedidos do mês no Free`,
          text: "Os novos pedidos continuam chegando no seu WhatsApp. Assine o Plus para ver tudo aqui, sem limite.",
        }
      : { title: `${current} de ${FREE_ORDER_LIMIT} pedidos este mês`, text: whatsapp };

  const dismiss = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(Date.now()));
    } catch {}
    setClosed(true);
  };

  return (
    <div
      role="status"
      data-order-limit-notice
      className={`my-2 max-w-3xl relative flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl bg-brand-surface border border-brand-line`}
    >
      <FaClipboardList className="hidden sm:block shrink-0 text-2xl text-bite" />
      <div className={`flex-1 min-w-0 ${affected ? "" : "pr-8 sm:pr-0"}`}>
        <p className="font-semibold">{copy.title}</p>
        <p className="text-sm text-brand-muted">{copy.text}</p>
      </div>
      <Link
        href="/dashboard/pricing?plan=plus"
        // com o × no canto, o botão desce para ficar abaixo dele
        className={`inline-flex items-center justify-center px-5 py-2.5 rounded-full bg-bite text-white text-sm font-semibold hover:opacity-90 transition ${affected ? "" : "sm:mt-7 sm:self-end"}`}
      >
        Ver plano Plus
      </Link>
      {!affected && (
        <button type="button" onClick={dismiss} aria-label="Fechar aviso" className="absolute top-2 right-2 cursor-pointer p-2 opacity-60 hover:opacity-100">
          <FaTimes />
        </button>
      )}
    </div>
  );
}
