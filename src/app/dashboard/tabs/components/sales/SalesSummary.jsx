"use client";

import React, { useState } from "react";
import useMenu from "@/hooks/useMenu";
import useOwnerRole from "@/hooks/useOwnerRole";
import { formatCurrency } from "@/lib/formatCurrency";
import { useAlert } from "@/providers/AlertProvider";
import Skeleton from "@/components/Skeleton";
import { FaBolt } from "react-icons/fa";
import UpdatePlanModal from "../UpdatePlanModal";

const SalesSummary = ({
  setSelectedTab,
  salesCount,
  salesTotal,
  averageTicket,
  loadingSales,
}) => {
  const alert = useAlert();
  const { menu, loading } = useMenu();
  const ownerRole = useOwnerRole(menu?.owner_id);
  const [showUpdatePlanModal, setShowUpdatePlanModal] = useState(false);

  if (loading || loadingSales)
    return (
      <div role="status" aria-label="Carregando" className="sm:p-4 p-3 mb-6 max-w-[1024px] rounded-2xl bg-translucid border border-translucid shadow-sm flex flex-col gap-4">
        <Skeleton className="h-5 w-40" />
        <div className="grid sm:grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[76px] rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-11 rounded-full" />
      </div>
    );

  return (
    <div className="sm:p-4 p-3 mb-6 max-w-[1024px] rounded-2xl bg-translucid border border-translucid shadow-sm flex flex-col gap-4">
      <h3 className="text-base font-semibold">Resumo das vendas</h3>

      <div className="grid text-center sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-translucid bg-translucid p-3">
          <p className="text-xs uppercase tracking-wide color-gray">Total de vendas</p>
          <p className="text-2xl font-bold mt-1">{salesCount}</p>
        </div>
        <div className="rounded-2xl border border-translucid bg-translucid p-3">
          <p className="text-xs uppercase tracking-wide color-gray">Total faturado</p>
          <p className="text-2xl font-bold mt-1">{formatCurrency(salesTotal, menu?.currency)}</p>
        </div>
        <div className="rounded-2xl border border-translucid bg-translucid p-3">
          <p className="text-xs uppercase tracking-wide color-gray">Ticket médio</p>
          <p className="text-2xl font-bold mt-1">{formatCurrency(averageTicket, menu?.currency)}</p>
        </div>
      </div>

      <button
        onClick={() => {
          if (ownerRole === "free" || ownerRole === "plus") {
            setShowUpdatePlanModal(true);
          } else {
            setSelectedTab("salesDashboard");
          }
        }}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-azul px-4 py-3 text-sm font-medium text-white transition hover:opacity-90"
      >
        Ver dashboard completo
      </button>

      {showUpdatePlanModal && (
        <UpdatePlanModal
          title="Dashboard de vendas completo"
          plan="pro"
          text="Analise detalhes de vendas, produtos mais vendidos, horários de pico, e muito mais para otimizar seu negócio."
          image="https://rfgkalwtrxbiqrqwxmxf.supabase.co/storage/v1/object/sign/utilImages/dash_vendas.png?token=eyJraWQiOiJzdG9yYWdlLXVybC1zaWduaW5nLWtleV8xOTdiYmQzMC01Njg2LTQzNTQtOWE2ZS1iOTA4YjlmNGRhYjIiLCJhbGciOiJIUzI1NiJ9.eyJ1cmwiOiJ1dGlsSW1hZ2VzL2Rhc2hfdmVuZGFzLnBuZyIsImlhdCI6MTc3NzIzNTM5MiwiZXhwIjo4MDg0NDM1MzkyfQ.KqRDAMsYqM5yEu_eZGme_fdFwSsbcsoDnEBhB6L14_I"
          isOpen={showUpdatePlanModal}
          onClose={() => setShowUpdatePlanModal(false)}
        />
      )}
    </div>
  );
};

export default SalesSummary;
