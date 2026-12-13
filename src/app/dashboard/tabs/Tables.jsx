"use client";

import { useEffect, useState } from "react";
import useMenu from "@/hooks/useMenu";
import useOwnerRole from "@/hooks/useOwnerRole";
import { supabase } from "@/lib/supabaseClient";
import { useAlert } from "@/providers/AlertProvider";
import { useConfirm } from "@/providers/ConfirmProvider";
import GenericModal from "@/components/GenericModal";
import Skeleton, { SkeletonList } from "@/components/Skeleton";
import QrCodeModal from "./components/menu/QrCodeModal";
import UpdatePlanModal from "./components/UpdatePlanModal";
import { goToPlan, nextPlan, BUSINESS_LIMIT_TEXT } from "@/app/dashboard/components/PlanLockNotice";
import { FaPlus, FaQrcode, FaTrash, FaChair, FaPen } from "react-icons/fa";

// também vale para comandas (Comandas.jsx)
export const getTableLimitByRole = (role) => {
  if (role === "free") return 5;
  if (role === "plus") return 15;
  if (role === "pro") return 100;
  if (role === "business" || role === "enterprise") return 1000;
  if (role === "admin" || role === "designer") return Infinity;
  return 5;
};

const Tables = () => {
  const { menu, loading: menuLoading } = useMenu();
  const ownerRole = useOwnerRole(menu?.owner_id);
  const customAlert = useAlert();
  const confirm = useConfirm();

  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [labelInput, setLabelInput] = useState("Mesa");
  const [quantityInput, setQuantityInput] = useState(1);
  const [saving, setSaving] = useState(false);

  const [qrTable, setQrTable] = useState(null);

  const [renameTable, setRenameTable] = useState(null);
  const [renameInput, setRenameInput] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [planModalOpen, setPlanModalOpen] = useState(false);

  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";

  const fetchTables = async () => {
    if (!menu?.id) return;

    setLoading(true);

    const { data, error } = await supabase
      .from("tables")
      .select("*")
      .eq("menu_id", menu.id)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Erro ao buscar mesas:", error);
      customAlert("Erro ao carregar mesas.", "error");
    }

    setTables(data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (menu?.id) fetchTables();
  }, [menu?.id]);

  const openTablesLimitModal = () => {
    setPlanModalOpen(true);
  };

  // Ativa/desativa mesas automaticamente conforme o limite do plano do dono.
  // Mesas mais antigas ficam ativas; o excedente (mais recentes) fica desativado.
  useEffect(() => {
    if (!ownerRole || tables.length === 0) return;

    const limit = getTableLimitByRole(ownerRole);
    const sorted = [...tables].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

    const idsToEnable = [];
    const idsToDisable = [];

    sorted.forEach((t, i) => {
      const shouldBeActive = i < limit;
      if (shouldBeActive && t.active === false) idsToEnable.push(t.id);
      if (!shouldBeActive && t.active !== false) idsToDisable.push(t.id);
    });

    if (idsToEnable.length === 0 && idsToDisable.length === 0) return;

    const appliedEnable = new Set();
    const appliedDisable = new Set();

    (async () => {
      if (idsToEnable.length > 0) {
        const { error } = await supabase.from("tables").update({ active: true }).in("id", idsToEnable);
        if (error) console.error("Erro ao reativar mesas:", error);
        else idsToEnable.forEach((id) => appliedEnable.add(id));
      }
      if (idsToDisable.length > 0) {
        const { error } = await supabase.from("tables").update({ active: false }).in("id", idsToDisable);
        if (error) console.error("Erro ao desativar mesas:", error);
        else idsToDisable.forEach((id) => appliedDisable.add(id));
      }

      if (appliedEnable.size === 0 && appliedDisable.size === 0) return;

      setTables((prev) =>
        prev.map((t) => {
          if (appliedEnable.has(t.id)) return { ...t, active: true };
          if (appliedDisable.has(t.id)) return { ...t, active: false };
          return t;
        })
      );
    })();
  }, [tables, ownerRole]);

  const openCreateModal = () => {
    setLabelInput("Mesa");
    setQuantityInput(1);
    setIsCreateOpen(true);
  };

  const createTables = async () => {
    const prefix = labelInput.trim();

    if (prefix.length < 1) {
      customAlert("Digite um nome para a mesa.", "error");
      return;
    }

    if (!ownerRole) {
      customAlert("Aguarde, carregando informações do seu plano...", "error");
      return;
    }

    const quantity = Math.max(1, Math.min(50, Number(quantityInput) || 1));

    const limit = getTableLimitByRole(ownerRole);
    if (tables.length + quantity > limit) {
      openTablesLimitModal();
      return;
    }

    setSaving(true);

    const rows =
      quantity === 1
        ? [{ menu_id: menu.id, label: prefix }]
        : Array.from({ length: quantity }, (_, i) => ({
            menu_id: menu.id,
            label: `${prefix} ${tables.length + i + 1}`,
          }));

    const { error } = await supabase.from("tables").insert(rows);

    setSaving(false);

    if (error) {
      console.error("Erro ao criar mesa(s):", error);
      customAlert("Erro ao criar mesa(s).", "error");
      return;
    }

    customAlert(quantity === 1 ? "Mesa criada!" : `${quantity} mesas criadas!`, "success");
    setIsCreateOpen(false);
    fetchTables();
  };

  const openRenameModal = (table) => {
    setRenameTable(table);
    setRenameInput(table.label);
  };

  const renameTableSubmit = async () => {
    const label = renameInput.trim();

    if (label.length < 1) {
      customAlert("Digite um nome para a mesa.", "error");
      return;
    }

    setRenaming(true);

    const { error } = await supabase.from("tables").update({ label }).eq("id", renameTable.id);

    setRenaming(false);

    if (error) {
      console.error("Erro ao renomear mesa:", error);
      customAlert("Erro ao renomear mesa.", "error");
      return;
    }

    setTables((prev) => prev.map((t) => (t.id === renameTable.id ? { ...t, label } : t)));
    customAlert("Mesa renomeada!", "success");
    setRenameTable(null);
  };

  const deleteTable = async (table) => {
    const ok = await confirm(`Remover "${table.label}"? Pedidos já feitos nela continuam salvos normalmente.`);
    if (!ok) return;

    const { error } = await supabase.from("tables").delete().eq("id", table.id);

    if (error) {
      console.error("Erro ao remover mesa:", error);
      customAlert("Erro ao remover mesa.", "error");
      return;
    }

    setTables((prev) => prev.filter((t) => t.id !== table.id));
  };

  if (menuLoading || loading)
    return (
      <div className="p-4 sm:p-6 flex flex-col gap-4 max-w-[1024px]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-3 w-full max-w-md" />
          </div>
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
        <SkeletonList count={5} className="h-[54px] rounded-xl" gap="flex flex-col gap-2" />
      </div>
    );

  const qrUrl = qrTable ? `${baseUrl}/menu/${menu.slug}?mesa=${qrTable.id}` : "";
  const qrExternalUrl = qrTable ? `https://external.bitemenu.com.br/menu/${menu.slug}?mesa=${qrTable.id}` : "";

  const sortedTables = [...tables].sort((a, b) => a.label.localeCompare(b.label, "pt-BR", { numeric: true }));

  return (
    <div className="p-4 sm:p-6 flex flex-col gap-4 max-w-[1024px]">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Mesas</h2>
          <p className="text-xs color-gray mt-1">
            Crie mesas e baixe o QR Code de cada uma. O cliente escaneia, faz o pedido e ele cai direto na aba Pedidos
            já identificado com a mesa.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="cursor-pointer shrink-0 px-3 py-2 bg-azul hover:opacity-90 text-white font-semibold rounded-full transition flex items-center gap-2 text-sm"
        >
          <FaPlus /> Nova mesa
        </button>
      </div>

      {tables.length === 0 ? (
        <div className="rounded-2xl border border-translucid bg-[var(--low-translucid)] p-8 flex flex-col items-center gap-2 text-center">
          <FaChair className="text-2xl opacity-60" />
          <p className="text-sm opacity-80">Nenhuma mesa cadastrada ainda.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {sortedTables.map((table) => (
            <div
              key={table.id}
              className={`rounded-xl border border-translucid bg-[var(--low-translucid)] p-3 flex items-center justify-between gap-3 ${
                table.active === false ? "opacity-40" : ""
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <FaChair className="text-lg opacity-70 shrink-0" />
                <span className="font-medium truncate">{table.label}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() =>
                    table.active === false
                      ? customAlert("Essa mesa está desabilitada.", "error")
                      : setQrTable(table)
                  }
                  className="cursor-pointer p-2 bg-translucid hover:bg-[var(--translucid)] rounded-xl border border-translucid transition"
                  aria-label="Ver QR Code"
                >
                  <FaQrcode />
                </button>

                <button
                  onClick={() => openRenameModal(table)}
                  className="cursor-pointer p-2 bg-translucid hover:bg-[var(--translucid)] rounded-xl border border-translucid transition"
                  aria-label="Renomear mesa"
                >
                  <FaPen />
                </button>

                <button
                  onClick={() => deleteTable(table)}
                  className="cursor-pointer p-2 bg-translucid color-gray hover:text-brand-red hover:bg-bite/10 rounded-xl border border-translucid transition"
                  aria-label="Remover mesa"
                >
                  <FaTrash />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isCreateOpen && (
        <GenericModal title="Nova mesa" onClose={() => setIsCreateOpen(false)} wfull size="sm">
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs opacity-80 block mb-1">Nome da mesa</label>
              <input
                type="text"
                value={labelInput}
                onChange={(e) => setLabelInput(e.target.value)}
                className="w-full p-2 rounded-xl bg-translucid border border-translucid outline-none"
                placeholder="Mesa"
              />
            </div>

            <div>
              <label className="text-xs opacity-80 block mb-1">Quantas mesas criar de uma vez</label>
              <input
                type="number"
                min={1}
                max={50}
                value={quantityInput}
                onChange={(e) => setQuantityInput(e.target.value)}
                className="w-full p-2 rounded-xl bg-translucid border border-translucid outline-none"
              />
              <p className="text-xs opacity-60 mt-1">
                Se maior que 1, cria mesas numeradas automaticamente (ex: {labelInput || "Mesa"} {tables.length + 1},{" "}
                {labelInput || "Mesa"} {tables.length + 2}...).
              </p>
            </div>

            <button
              onClick={createTables}
              disabled={saving}
              className="cursor-pointer p-2 bg-verde hover:opacity-90 disabled:opacity-60 text-white font-semibold rounded-full transition"
            >
              {saving ? "Criando..." : "Criar"}
            </button>
          </div>
        </GenericModal>
      )}

      {renameTable && (
        <GenericModal title="Renomear mesa" onClose={() => setRenameTable(null)} wfull size="sm">
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs opacity-80 block mb-1">Nome da mesa</label>
              <input
                type="text"
                value={renameInput}
                onChange={(e) => setRenameInput(e.target.value)}
                className="w-full p-2 rounded-xl bg-translucid border border-translucid outline-none"
                placeholder="Mesa"
              />
            </div>

            <button
              onClick={renameTableSubmit}
              disabled={renaming}
              className="cursor-pointer p-2 bg-verde hover:opacity-90 disabled:opacity-60 text-white font-semibold rounded-full transition"
            >
              {renaming ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </GenericModal>
      )}

      <QrCodeModal
        isOpen={Boolean(qrTable)}
        onClose={() => setQrTable(null)}
        url={qrUrl}
        externalUrl={qrExternalUrl}
        filename={`mesa-${qrTable?.label || ""}`}
        onToast={customAlert}
      />

      {planModalOpen && (
        <UpdatePlanModal
          onClose={() => setPlanModalOpen(false)}
          title="Você atingiu o limite de mesas do seu plano"
          text={
            ownerRole === "free"
              ? "Seu plano gratuito permite até 5 mesas. Faça upgrade para o Plus (15 mesas) ou Pro (100 mesas) para criar mais."
              : ownerRole === "plus"
                ? "Seu plano Plus permite até 15 mesas. Faça upgrade para o Pro (100 mesas) para criar mais."
                : ["business", "enterprise"].includes(ownerRole)
                  ? BUSINESS_LIMIT_TEXT
                  : "Seu plano atual atingiu o limite de mesas."
          }
          ctaText={["business", "enterprise"].includes(ownerRole) ? "Falar com o suporte" : undefined}
          onCta={() => {
            const next = nextPlan(ownerRole);
            if (next) goToPlan(next);
            else window.location.href = "/support";
          }}
        />
      )}
    </div>
  );
};

export default Tables;
