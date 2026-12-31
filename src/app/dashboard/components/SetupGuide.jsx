"use client";

import { useState } from "react";
import { FaCheckCircle, FaChevronRight, FaRegCircle } from "react-icons/fa";
import useUser, { updateCachedProfile } from "@/hooks/useUser";
import { supabase } from "@/lib/supabaseClient";
import { weekOrder, splitRanges } from "@/utils/storeHours";

const MAX_ACCOUNT_DAYS = 30; // guia inicial: contas antigas não veem
let sharedNow = null; // id de quem compartilhou nesta visita: marca o passo na hora, sem recarregar o perfil

// Vale para a conta toda: colunas de profiles em tasks/sql/setup-guide.sql
async function saveToProfile(userId, column) {
  const patch = { [column]: new Date().toISOString() };
  const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
  if (error) console.error("setup guide update failed:", error);
  else updateCachedProfile(patch);
}

// Conta como compartilhado quando o dono abre o QR Code do cardápio
export function markMenuShared(profile) {
  if (!profile || profile.setup_shared_at || sharedNow === profile.id) return;
  sharedNow = profile.id;
  saveToProfile(profile.id, "setup_shared_at");
}

// Guia inicial da aba Cardápio, para o dono de conta nova. Some ao completar tudo ou em "Dispensar guia".
// state/changedFields: edição do painel; só conta como feito o que já foi salvo.
export default function SetupGuide({ menu, state, changedFields = [], categories, onLogo, onBanner, onItems, onShare, onConfig }) {
  const { user, profile } = useUser();
  const [dismissed, setDismissed] = useState(false);

  if (!user || !profile || !menu || !state || !categories || menu.owner_id !== user.id) return null;
  if (dismissed || profile.setup_guide_dismissed_at) return null;
  if (Date.now() - new Date(user.created_at).getTime() > MAX_ACCOUNT_DAYS * 86400000) return null;

  const saved = (key) => !changedFields.includes(key);
  const hasHours = weekOrder.some((d) => splitRanges(state.hours?.[d]).length);

  const steps = [
    { done: categories.length > 0, title: "Crie suas categorias", text: "Ex.: Lanches, Bebidas, Sobremesas.", onClick: onItems },
    { done: categories.some((c) => c.menu_items?.length), title: "Adicione seus itens", text: "Nome, preço, foto e descrição.", onClick: onItems },
    { done: !!state.logoFile && saved("logoFile"), title: "Coloque sua logo", text: "Para o cliente reconhecer sua loja.", onClick: onLogo },
    { done: !!state.bannerFile && saved("bannerFile"), title: "Coloque um banner", text: "A capa no topo do cardápio.", onClick: onBanner },
    {
      done: !!menu.manual_control || (hasHours && saved("hours")),
      title: "Defina o horário de funcionamento",
      text: "Mostra ao cliente se a loja está aberta.",
      onClick: () => onConfig("horarios"),
    },
    {
      done: state.selectedPayments?.length > 0 && saved("selectedPayments"),
      title: "Escolha as formas de pagamento",
      text: "Dinheiro, cartão e Pix.",
      onClick: () => onConfig("pagamentos"),
    },
    {
      done: !!(state.addressDetails || state.address?.trim()) && saved("addressDetails") && saved("address"),
      title: "Informe o endereço",
      text: "Para retirada e para aparecer no Descobrir.",
      onClick: () => onConfig("basico"),
    },
    { done: !!profile.setup_shared_at || sharedNow === user.id, title: "Compartilhe seu cardápio", text: "Envie o link ou imprima o QR Code.", onClick: onShare },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  const dismiss = () => {
    saveToProfile(user.id, "setup_guide_dismissed_at");
    setDismissed(true);
  };

  return (
    <section aria-label="Guia inicial" className="my-2 max-w-3xl p-4 rounded-2xl bg-brand-surface border border-brand-line">
      <div className="flex items-center justify-between gap-3">
        <p className="font-semibold">Configure seu cardápio</p>
        <span className="shrink-0 text-sm text-brand-muted">
          {doneCount} de {steps.length}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label="Progresso da configuração"
        aria-valuemin={0}
        aria-valuemax={steps.length}
        aria-valuenow={doneCount}
        className="mt-3 h-2 rounded-full bg-[var(--translucid)] overflow-hidden"
      >
        <div className="h-full bg-brand-gradient transition-[width] duration-500" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>

      <ul className="mt-2 grid sm:grid-cols-2 sm:gap-x-4">
        {/* pendentes primeiro: o próximo passo fica no topo */}
        {[...steps.filter((s) => !s.done), ...steps.filter((s) => s.done)].map((s) => (
          <li key={s.title}>
            <button type="button" onClick={s.onClick} className="cursor-pointer w-full flex items-center gap-3 py-2 text-left hover:opacity-80">
              {s.done ? (
                <FaCheckCircle className="text-st-done text-xl shrink-0" role="img" aria-label="Concluído" />
              ) : (
                <FaRegCircle className="text-brand-muted text-xl shrink-0" role="img" aria-label="Pendente" />
              )}
              <span className="flex-1 min-w-0">
                <span className={`block text-sm font-semibold ${s.done ? "line-through text-brand-muted" : ""}`}>{s.title}</span>
                {!s.done && <span className="block text-xs text-brand-muted">{s.text}</span>}
              </span>
              <FaChevronRight className="text-brand-muted text-xs shrink-0" />
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex justify-end">
        <button type="button" onClick={dismiss} className="cursor-pointer py-1 text-sm underline text-brand-muted hover:opacity-80">
          Dispensar guia
        </button>
      </div>
    </section>
  );
}
