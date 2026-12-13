"use client";

import React, { useState, useEffect } from "react";
import useUser from "@/hooks/useUser";
import { STAFF_PLAN_ROLES } from "@/lib/staff";
import { FaChevronLeft, FaPen, FaChevronRight, FaLock, FaSignOutAlt } from "react-icons/fa";
import { SkeletonPage } from "@/components/Skeleton";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { supabase } from "@/lib/supabaseClient";
import { useAlert } from "@/providers/AlertProvider";
import { useConfirm } from "@/providers/ConfirmProvider";
import GenericModal from "@/components/GenericModal";
import ActionMenu from "@/components/ActionMenu";
import ActionsMenu from "@/components/ActionMenu";

const Account = ({ setSelectedTab }) => {
  const { profile, loading } = useUser();
  const customAlert = useAlert();
  const confirm = useConfirm();
  // Cliente usa esta tela em /conta: sem plano, equipe ou cardápio
  const isCustomer = profile?.account_type === "customer";

  const [nameModalOpen, setNameModalOpen] = useState(false);
  const [name, setName] = useState(profile?.display_name);
  const [tempName, setTempName] = useState(profile?.display_name);

  const [phone, setPhone] = useState("");
  const [originalPhone, setOriginalPhone] = useState("");
  const [saving, setSaving] = useState(false);

  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [tempEmail, setTempEmail] = useState(profile?.email);

  const [deletionRequestedAt, setDeletionRequestedAt] = useState(profile?.deletion_requested_at ?? null);
  const [deletionSaving, setDeletionSaving] = useState(false);

  // quando o profile carregar, preenche o telefone
  useEffect(() => {
    if (profile?.phone) {
      const phoneStr = String(profile.phone);
      setPhone(phoneStr);
      setOriginalPhone(phoneStr);
    }
    if (profile?.display_name) {
      setName(profile.display_name);
      setTempName(profile.display_name);
    }
    if (profile?.email) {
      setTempEmail(profile.email); // adicionado
    }
    setDeletionRequestedAt(profile?.deletion_requested_at ?? null);
  }, [profile]);

  async function handleLogout() {
    const ok = await confirm("Quer mesmo sair da sua conta?");
    if (!ok) {
      console.log("[submit] usuário cancelou");
      return;
    }

    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Erro ao sair:", error.message);
    } else {
      console.log("Logout realizado com sucesso");
      window.location.href = "/login";
    }
  }

  const handleSaveName = async () => {
    if (!tempName.trim()) {
      customAlert("O nome não pode ficar vazio.", "error");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ display_name: tempName.trim() }).eq("id", profile.id);

    if (error) {
      console.error(error.message);
      customAlert("Não foi possível atualizar o nome.", "error");
    } else {
      customAlert("Nome atualizado com sucesso!", "success");
      setName(tempName);
      setTempName(tempName);
    }
    setSaving(false);
    setNameModalOpen(false);
  };

  const handleSavePhone = async () => {
    try {
      const rawValue = `+${phone}`;
      const phoneNumber = parsePhoneNumberFromString(rawValue);
      if (!phoneNumber || !phoneNumber.isValid()) {
        customAlert("Telefone inválido.", "error");
        return;
      }

      const fullPhone = phoneNumber.number.replace(/^\+/, "");
      setSaving(true);

      const { error } = await supabase.from("profiles").update({ phone: fullPhone }).eq("id", profile.id);

      if (error) {
        if (error.message.includes("duplicate key")) {
          customAlert("Esse telefone já está em uso.", "error");
        } else {
          customAlert("Não foi possível atualizar o telefone.", "error");
        }
      } else {
        customAlert("Telefone atualizado com sucesso!", "success");
        setOriginalPhone(phone);
      }
    } catch (err) {
      console.error(err);
      customAlert("Erro inesperado ao salvar telefone.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEmail = async () => {
    const trimmed = tempEmail.trim();

    // validação simples de formato
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      customAlert("Digite um email válido.", "error");
      return;
    }

    if (trimmed === profile.email) {
      setEmailModalOpen(false);
      return;
    }

    setSaving(true);

    const { error } = await supabase.auth.updateUser(
      { email: trimmed },
      { emailRedirectTo: "https://www.bitemenu.com.br/dashboard" },
    );

    if (error) {
      console.error(error.message);
      if (error.message.toLowerCase().includes("already registered")) {
        customAlert("Esse email já está em uso.", "error");
      } else {
        customAlert("Não foi possível atualizar o email.", "error");
      }
    } else {
      customAlert("Verifique sua caixa de entrada para confirmar o novo email.", "success");
      setEmailModalOpen(false);
    }

    setSaving(false);
  };

  // Pedido de exclusão (POST) ou desistência (DELETE); a exclusão em si é feita manualmente
  const handleDeletionRequest = async (cancel = false) => {
    const ok = await confirm(
      cancel
        ? isCustomer
          ? "Cancelar o pedido de exclusão?"
          : "Cancelar o pedido de exclusão? Seu cardápio volta a ficar no ar."
        : isCustomer
          ? "Quer mesmo excluir sua conta? Seus dados serão apagados em até 15 dias. Isso não pode ser desfeito depois da exclusão."
          : "Quer mesmo excluir sua conta? Seu cardápio sai do ar na hora e todos os seus dados (cardápio, produtos, pedidos e imagens) serão apagados em até 15 dias. Isso não pode ser desfeito depois da exclusão.",
      cancel ? { tone: "confirm" } : undefined,
    );
    if (!ok) return;

    setDeletionSaving(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const res = await fetch("/api/account/deletion", {
        method: cancel ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Erro inesperado");

      // mantém o profile em cache (useUser) coerente ao trocar de aba
      profile.deletion_requested_at = data.deletion_requested_at;
      setDeletionRequestedAt(data.deletion_requested_at);
      customAlert(
        cancel ? "Pedido de exclusão cancelado." : "Pedido de exclusão registrado. Avisaremos por e-mail quando for concluída.",
        "success",
      );
    } catch (err) {
      console.error(err);
      customAlert("Não foi possível concluir. Tente novamente ou escreva para contato@bitemenu.com.br.", "error");
    } finally {
      setDeletionSaving(false);
    }
  };

  if (loading) {
    return <SkeletonPage />;
  }

  return (
    <>
      <div className="pt-2 px-4 md:m-auto lg:m-0 max-w-[812px] min-h-[calc(100dvh-110px)] overflow-y-auto rounded-2xl">
        <div className="flex items-center mb-4">
          <button
            type="button"
            className="p-2 rounded-xl hover:bg-[var(--translucid)] transition cursor-pointer"
            onClick={() => setSelectedTab("menu")}
            aria-label="Voltar"
          >
            <FaChevronLeft />
          </button>
          <h2 className="ml-2 font-semibold">Conta</h2>
        </div>

        <div className="bg-translucid border border-[var(--translucid)] rounded-2xl divide-y divide-[var(--translucid)]">
          {/* Perfil */}
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="text-xl font-bold line-clamp-1">{name}</p>
              <p className="color-gray text-sm break-all">{profile?.email}</p>
            </div>
            <ActionsMenu
              options={[
                {
                  label: "Alterar nome",
                  icon: <FaPen size={13} />,
                  onClick: () => setNameModalOpen(true),
                },
                {
                  label: "Alterar email",
                  icon: <FaPen size={13} />,
                  onClick: () => setEmailModalOpen(true),
                },
              ]}
            />
          </div>

          {!isCustomer && (<>
          {/* Plano */}
          <button
            type="button"
            onClick={() => setSelectedTab("planDetails")}
            className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer transition hover:bg-[var(--translucid)]"
          >
            <div>
              <p className="text-sm color-gray">Plano atual</p>
              <p className="capitalize text-lg font-semibold">{profile?.role}</p>
            </div>
            <span className="flex items-center gap-2 text-sm color-gray">
              Detalhes do plano <FaChevronRight />
            </span>
          </button>

          {/* Equipe (logins de caixa/cozinha/entregador): aparece em qualquer plano, só cria no Business */}
          <button
            type="button"
            onClick={() => setSelectedTab("team")}
            className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer transition hover:bg-[var(--translucid)]"
          >
            <div>
              <p className="text-sm color-gray">Equipe</p>
              <p className="text-lg font-semibold">Logins de caixa, cozinha e entregador</p>
            </div>
            <span className="flex items-center gap-2 text-sm color-gray">
              {!STAFF_PLAN_ROLES.includes(profile?.role) && (
                <span
                  title="Plano Business"
                  className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--translucid)] px-2 py-1 text-xs"
                >
                  <FaLock className="text-[10px]" />
                  <span className="hidden xs:inline">Business</span>
                </span>
              )}
              Gerenciar <FaChevronRight />
            </span>
          </button>
          </>)}

          {/* Telefone */}
          <div className="p-4">
            <label className="block text-sm color-gray mb-2">Telefone</label>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="flex-shrink">
                <PhoneInput
                  country="br"
                  value={phone}
                  onChange={(value) => setPhone(value)}
                  inputProps={{ required: true }}
                  inputClass="!w-[220px] !px-3 !py-2 !bg-[var(--translucid)] !border !border-[var(--low-gray)] !rounded-xl !focus:outline-none !focus:ring-2 !focus:ring-brand-select !pl-14"
                  buttonClass="!border-r !border-[var(--low-gray)] !bg-[transparent] !rounded-l !hover:bg-[var(--low-gray)]"
                  containerClass="!flex !items-center"
                />
              </div>
              {phone !== originalPhone && (
                <button
                  onClick={handleSavePhone}
                  disabled={saving}
                  className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90 disabled:opacity-50"
                >
                  {saving ? "Salvando..." : "Salvar"}
                </button>
              )}
            </div>
          </div>

          {/* Sair */}
          <div className="flex items-center gap-3 p-4">
            <button
              className="flex items-center gap-2 cursor-pointer rounded-full border border-bite/30 px-4 py-2 text-brand-red transition hover:bg-bite/10"
              onClick={handleLogout}
            >
              <FaSignOutAlt /> Sair da conta
            </button>
            {["admin", "designer"].includes(profile?.role) && (
              <a href="/admin" className="underline color-gray">
                Admin page
              </a>
            )}
          </div>
        </div>

        {/* Exclusão de conta (LGPD): só registra o pedido; a exclusão é feita manualmente em até 15 dias */}
        <div className="px-4 pt-3 pb-6 text-sm color-gray">
          {deletionRequestedAt ? (
            <p>
              Exclusão de conta solicitada em {new Date(deletionRequestedAt).toLocaleDateString("pt-BR")}.{" "}
              {!isCustomer && "Seu cardápio está fora do ar e "}seus dados serão apagados em até 15 dias.{" "}
              <button
                onClick={() => handleDeletionRequest(true)}
                disabled={deletionSaving}
                className="cursor-pointer underline hover:opacity-80 disabled:opacity-50"
              >
                {deletionSaving ? "Cancelando..." : "Cancelar pedido"}
              </button>
            </p>
          ) : (
            <button
              onClick={() => handleDeletionRequest()}
              disabled={deletionSaving}
              className="cursor-pointer underline hover:text-brand-eyebrow transition disabled:opacity-50"
            >
              {deletionSaving ? "Enviando..." : "Excluir minha conta"}
            </button>
          )}
        </div>

      </div>
      {nameModalOpen && (
        <GenericModal title="Alterar nome" onClose={() => setNameModalOpen(false)} maxWidth={"420px"} wfull>
          <input
            type="text"
            placeholder="Novo nome"
            value={tempName ?? ""}
            maxLength={40}
            onChange={(e) => setTempName(e.target.value)}
            className="w-full p-3 rounded-xl border border-[var(--translucid)] bg-translucid mb-4 outline-none transition focus:border-brand-select/70"
          />
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setTempName(name);
                setNameModalOpen(false);
              }}
              className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition"
            >
              Cancelar
            </button>
            <button
              onClick={handleSaveName}
              className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </GenericModal>
      )}
      {emailModalOpen && (
        <GenericModal title="Alterar email" onClose={() => setEmailModalOpen(false)} maxWidth={"420px"} wfull>
          <input
            type="email"
            placeholder="Novo email"
            value={tempEmail ?? ""}
            onChange={(e) => setTempEmail(e.target.value)}
            className="w-full p-3 rounded-xl border border-[var(--translucid)] bg-translucid mb-2 outline-none transition focus:border-brand-select/70"
          />
          <p className="text-xs color-gray mb-4">Você precisará confirmar a alteração pelo link enviado ao novo email.</p>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setTempEmail(profile.email);
                setEmailModalOpen(false);
              }}
              className="cursor-pointer px-4 py-2 border border-brand-line hover:bg-[var(--translucid)] rounded-full transition"
            >
              Cancelar
            </button>
            <button
              onClick={handleSaveEmail}
              disabled={saving}
              className="cursor-pointer px-4 py-2 bg-verde text-white rounded-full transition hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </GenericModal>
      )}
    </>
  );
};

export default Account;
