"use client";

import { useEffect, useState } from "react";
import {
  FaBarcode,
  FaBolt,
  FaCalendarAlt,
  FaCcAmex,
  FaCcMastercard,
  FaCcVisa,
  FaCheck,
  FaChevronLeft,
  FaCreditCard,
  FaSyncAlt,
} from "react-icons/fa";
import { FaPix } from "react-icons/fa6";
import { SkeletonPage } from "@/components/Skeleton";
import useUser, { updateCachedProfile } from "@/hooks/useUser";
import { useConfirm } from "@/providers/ConfirmProvider";
import { useAlert } from "@/providers/AlertProvider";
import { supabase } from "@/lib/supabaseClient";
import { brDate } from "@/lib/brDate";
import { legacyPlanInfo } from "@/lib/legacyPlan";
import LegacyPlanNotice from "@/components/LegacyPlanNotice";
import GenericModal from "@/components/GenericModal";
import BillingAlert from "../components/BillingAlert";

const CANCEL_REASONS = [
  "Está caro",
  "Não estou usando o suficiente",
  "Faltou alguma funcionalidade",
  "Tive problemas técnicos",
  "Vou usar outra ferramenta",
  "Fechei / pausei o negócio",
  "Outro",
];

const CancelModal = ({ canceling, onClose, onConfirm }) => {
  const [reason, setReason] = useState("");
  const [comment, setComment] = useState("");

  return (
    <GenericModal
      wfull
      maxWidth={"420px"}
      py={"24px"}
      title="Cancelar assinatura"
      onClose={canceling ? undefined : onClose}
    >
      <div className="grid gap-5">
        <p className="text-sm opacity-70">Você continua com o plano até o fim do período já pago.</p>

        <div className="space-y-2">
          <div>
            <div className="text-sm font-semibold">Por que está cancelando?</div>
            <p className="mt-0.5 text-xs opacity-60">Opcional, mas ajuda a gente a melhorar.</p>
          </div>
          <div className="grid gap-2">
            {CANCEL_REASONS.map((r) => {
              const selected = reason === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(selected ? "" : r)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition ${
                    selected
                      ? "border-brand-select/60 bg-brand-select/10"
                      : "border-[var(--translucid)] bg-translucid hover:border-brand-select/30"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                      selected ? "border-brand-select bg-brand-select text-white" : "border-[var(--high-translucid)] text-transparent"
                    }`}
                  >
                    <FaCheck className="text-[9px]" />
                  </span>
                  <span className="text-sm font-semibold">{r}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold">Quer comentar algo mais?</div>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Conte o que poderíamos melhorar (opcional)"
            className="w-full resize-none rounded-xl border border-[var(--translucid)] bg-translucid px-3 py-3 text-[15px] outline-none transition focus:border-brand-select/70"
          />
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={onClose}
            disabled={canceling}
            className="h-11 cursor-pointer rounded-xl border border-[var(--translucid)] bg-translucid px-4 text-sm font-semibold transition hover:border-brand-select/40 disabled:opacity-50"
          >
            Manter assinatura
          </button>
          <button
            type="button"
            onClick={() => onConfirm(reason, comment.trim())}
            disabled={canceling}
            className="h-11 cursor-pointer rounded-full bg-bite px-4 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {canceling ? "Cancelando..." : "Confirmar cancelamento"}
          </button>
        </div>
      </div>
    </GenericModal>
  );
};

const PAYMENT_METHODS = {
  CREDIT_CARD: { label: "Cartão de crédito", Icon: FaCreditCard },
  PIX: { label: "PIX", Icon: FaPix },
  PIX_AUTOMATICO: { label: "Pix Automático", Icon: FaPix },
  BOLETO: { label: "Boleto", Icon: FaBarcode },
};
const CARD_ICONS = { VISA: FaCcVisa, MASTERCARD: FaCcMastercard, MASTER: FaCcMastercard, AMEX: FaCcAmex };
const INTERVAL_LABELS = { MONTHLY: "Mensal", YEARLY: "Anual" };
// Formas que o cliente pode escolher (valor enviado à ValidaPay → paymentType da resposta)
const METHOD_OPTIONS = [
  { value: "creditcard", type: "CREDIT_CARD" },
  { value: "pix_automatico", type: "PIX_AUTOMATICO" },
  { value: "boleto", type: "BOLETO" },
];
const BOLETO_STATUS = { PAID: "Pago", CANCELED: "Cancelado", OVERDUE: "Vencido", EXPIRED: "Expirado" };

const BillingRow = ({ Icon, label, children }) => (
  <div className="flex items-center gap-3 p-4">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--translucid)] text-lg">
      <Icon />
    </span>
    <div className="min-w-0">
      <p className="text-xs color-gray">{label}</p>
      <div className="font-semibold">{children}</div>
    </div>
  </div>
);

const BillingCard = ({
  billing,
  canCancel,
  canceling,
  onCancel,
  changingMethod,
  onChangeMethod,
  picking,
  setPicking,
}) => {
  if (billing === undefined) {
    return (
      <div className="mt-4 h-[236px] w-full max-w-[1024px] rounded-2xl bg-translucid border border-[var(--translucid)] animate-pulse" />
    );
  }
  if (!billing) return null;

  const method = PAYMENT_METHODS[billing.paymentType];
  const CardIcon = CARD_ICONS[billing.card?.brand?.toUpperCase()] ?? FaCreditCard;
  const isYearly = billing.interval === "YEARLY";
  const overdue = !!billing.alert?.overdue;
  // Cartão recusado: a forma atual continua na lista, pra pagar com outro cartão
  const isOtherCard = (type) => overdue && type === "CREDIT_CARD" && billing.paymentType === "CREDIT_CARD";

  return (
    <div className="mt-4 w-full max-w-[1024px] rounded-2xl bg-translucid border border-[var(--translucid)] overflow-hidden">
      <div className="flex items-center justify-between gap-3 p-4 border-b border-[var(--translucid)]">
        <p className="font-semibold">Faturamento</p>
        <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--translucid)]">
          {INTERVAL_LABELS[billing.interval] ?? billing.interval}
        </span>
      </div>

      {billing.scheduledChange && !billing.cancelAtPeriodEnd && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm bg-st-wait/10 border-b border-[var(--translucid)]">
          <span>
            Troca agendada: a partir de <strong>{formatDate(billing.scheduledChange.effectiveAt)}</strong> você passa
            para o plano <strong className="capitalize">{billing.scheduledChange.plan}</strong>.
          </span>
          <a href="/dashboard/pricing" className="underline">
            Desfazer
          </a>
        </div>
      )}

      <div className="grid sm:grid-cols-2 divide-y-2 sm:divide-y-0 sm:divide-x-2 divide-[var(--translucid)]">
        {billing.cancelAtPeriodEnd ? (
          <BillingRow Icon={FaCalendarAlt} label="Acesso até">
            {formatDate(billing.cancelEffectiveAt)}
            <p className="text-xs font-normal color-gray">Sem novas cobranças</p>
          </BillingRow>
        ) : (
          <BillingRow Icon={FaCalendarAlt} label="Próxima cobrança">
            <span className="text-lg">{formatDate(billing.nextChargeDate)}</span>
            <p className="text-sm font-normal color-gray">
              {formatBRL(billing.nextChargeAmount)}
              {isYearly ? " por ano" : " por mês"}
            </p>
          </BillingRow>
        )}

        {billing.card ? (
          <BillingRow Icon={CardIcon} label="Forma de pagamento">
            <span className="capitalize">{billing.card.brand?.toLowerCase()}</span>
            <span className="ml-2 font-mono tracking-wider">•••• {billing.card.lastFour}</span>
            {canCancel && <ChangeMethodButton onClick={() => setPicking(!picking)} />}
          </BillingRow>
        ) : (
          <BillingRow Icon={method?.Icon ?? FaSyncAlt} label="Forma de pagamento">
            {method?.label ?? "Escolhida a cada fatura"}
            {billing.paymentType !== "PIX_AUTOMATICO" && (
              <p className="text-xs font-normal color-gray">A fatura chega no seu e-mail antes do vencimento</p>
            )}
            {canCancel && <ChangeMethodButton onClick={() => setPicking(!picking)} />}
          </BillingRow>
        )}
      </div>

      {picking && canCancel && (
        <div id="payment-methods" className="p-4 border-t-2 border-[var(--translucid)]">
          <p className="text-sm color-gray mb-3">
            {overdue
              ? "Escolha como pagar a cobrança vencida. Ela é reemitida na forma escolhida, que passa a valer também para as próximas."
              : "Se houver cobrança em aberto, ela é reemitida na nova forma e o boleto em aberto é cancelado. Senão, a troca vale a partir da próxima cobrança."}
          </p>
          <div className="flex flex-wrap gap-2">
            {METHOD_OPTIONS.filter((m) => m.type !== billing.paymentType || isOtherCard(m.type)).map(({ value, type }) => {
              const { label, Icon } = PAYMENT_METHODS[type];
              return (
                <button
                  key={value}
                  onClick={() => onChangeMethod(value, label).then((ok) => ok && setPicking(false))}
                  disabled={changingMethod}
                  className="flex items-center gap-2 text-sm px-3 py-2 rounded-xl border border-[var(--translucid)] hover:bg-[var(--translucid)] transition cursor-pointer disabled:opacity-50"
                  type="button"
                >
                  <Icon /> {isOtherCard(type) ? "Usar outro cartão" : label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {billing.boletos?.length > 0 && (
        <div className="border-t-2 border-[var(--translucid)]">
          <p className="font-semibold px-4 pt-4 pb-2">Boletos</p>
          <ul className="divide-y-2 divide-[var(--translucid)]">
            {billing.boletos.map((b) => (
              <li key={b.chargeId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  <strong>{formatBRL(b.amount)}</strong> · vence em {formatDate(b.dueDate)}
                  <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-[var(--translucid)]">
                    {b.open ? "Em aberto" : (BOLETO_STATUS[b.status] ?? b.status)}
                  </span>
                </span>
                <span className="flex gap-1">
                  {b.status !== "CANCELED" && (
                    <a
                      href={b.boletoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl hover:bg-[var(--translucid)] transition"
                    >
                      Abrir
                    </a>
                  )}
                  {/* Cancelar só a cobrança deixaria o ciclo sem pagamento: cancela trocando a forma */}
                  {b.open && canCancel && (
                    <button
                      onClick={() => setPicking(true)}
                      className="px-3 py-1.5 rounded-lg text-brand-red hover:bg-bite/10 transition cursor-pointer"
                      type="button"
                    >
                      Cancelar
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {picking && billing.boletos.some((b) => b.open) && (
            <p className="px-4 pb-3 text-xs color-gray">Para cancelar o boleto em aberto, escolha a nova forma acima.</p>
          )}
        </div>
      )}

      {canCancel && (
        <div className="flex justify-between items-center gap-2 p-3 border-t-2 border-[var(--translucid)]">
          <a
            href="/dashboard/pricing"
            className="text-sm px-3 py-1.5 rounded-xl hover:bg-[var(--translucid)] transition"
          >
            Trocar de plano
          </a>
          <button
            onClick={onCancel}
            disabled={canceling}
            className="text-sm px-3 py-1.5 rounded-lg text-brand-red hover:bg-bite/10 transition cursor-pointer disabled:opacity-50"
            type="button"
          >
            {canceling ? "Cancelando..." : "Cancelar assinatura"}
          </button>
        </div>
      )}
    </div>
  );
};

const ChangeMethodButton = ({ onClick }) => (
  <button onClick={onClick} className="block text-xs font-normal underline cursor-pointer mt-1" type="button">
    Alterar forma de pagamento
  </button>
);

const formatDate = (iso) => brDate(iso) || "-";
const formatBRL = (value) =>
  value != null ? Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "-";

async function authHeaders() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return { Authorization: `Bearer ${session?.access_token}` };
}

export default function PlanDetails({ setSelectedTab }) {
  const { profile, loading } = useUser();
  const [patch, setPatch] = useState({});
  const [canceling, setCanceling] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [changingMethod, setChangingMethod] = useState(false);
  const [billingVersion, setBillingVersion] = useState(0); // muda pra recarregar o faturamento
  const [billing, setBilling] = useState(undefined); // undefined = carregando
  const [picking, setPicking] = useState(false); // seletor de forma de pagamento aberto
  const confirm = useConfirm();
  const alert = useAlert();

  const subscriptionId = profile?.validapay_subscription_id;
  const canceledAt = patch.cancel_at_period_end;

  // Recarrega também depois de cancelar/restaurar, pra mostrar a data em que o acesso termina
  useEffect(() => {
    if (!subscriptionId) return;
    let cancelled = false;

    authHeaders()
      .then((headers) => fetch("/api/validapay/subscription", { headers }))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        setBilling(data);
        // Cartão/Pix Automático vencido: já mostra as formas de pagar (boleto tem o link no aviso)
        if (data?.alert?.overdue && data.alert.paymentType !== "BOLETO") setPicking(true);
      })
      .catch(() => !cancelled && setBilling(null));

    return () => {
      cancelled = true;
    };
  }, [subscriptionId, canceledAt, billingVersion]);

  if (loading || !profile) return <SkeletonPage />;

  const p = { ...profile, ...patch };

  const accessUntil = p.plan_until ? brDate(p.plan_until) : null;

  const cancelSubscription = async (reason, comment) => {
    setCanceling(true);
    try {
      const res = await fetch("/api/validapay/cancel", { method: "POST", headers: await authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Motivo é opcional e não pode atrapalhar o cancelamento: erro aqui é ignorado
      if (reason || comment) {
        supabase
          .from("cancellation_reasons")
          .insert({ user_id: profile.id, plan: p.role, reason: reason || null, comment: comment || null })
          .then(() => {});
      }

      updateCachedProfile(data);
      setPatch((prev) => ({ ...prev, ...data }));
      setShowCancelModal(false);
      alert("Assinatura cancelada.");
    } catch (err) {
      alert(err.message || "Não foi possível cancelar. Tente novamente.");
    } finally {
      setCanceling(false);
    }
  };

  // true quando trocou (o seletor fecha)
  const changePaymentMethod = async (method, label) => {
    const otherCard = method === "creditcard" && billing?.paymentType === "CREDIT_CARD";
    const ok = await confirm(
      otherCard ? "Abrir a página de pagamento para usar outro cartão?" : `Trocar a forma de pagamento para ${label}?`,
      { tone: "confirm" },
    );
    if (!ok) return false;

    setChangingMethod(true);
    try {
      const res = await fetch("/api/validapay/payment-method", {
        method: "POST",
        headers: { ...(await authHeaders()), "Content-Type": "application/json" },
        body: JSON.stringify({ method }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      // Cartão / Pix Automático: o cliente informa o cartão ou autoriza o débito na página da ValidaPay
      if (data.url) {
        window.location.href = data.url;
        return true;
      }
      setBillingVersion((v) => v + 1);
      // Cobrança vencida só é paga na página da ValidaPay: sem o link, não dá pra dizer que deu certo
      if (method !== "boleto" && billing?.alert?.overdue) {
        alert("Não conseguimos abrir a página de pagamento, e a cobrança continua em aberto. Tente outra forma, como o boleto, que também aceita Pix.");
        return false;
      }
      alert(data.type === "NO_CHANGE" ? "Essa já é a sua forma de pagamento." : "Forma de pagamento alterada.");
      return true;
    } catch (err) {
      alert(err.message || "Não foi possível trocar a forma de pagamento. Tente novamente.");
      return false;
    } finally {
      setChangingMethod(false);
    }
  };

  const openPaymentMethods = () => {
    setPicking(true);
    // espera o seletor aparecer na tela
    setTimeout(
      () => document.getElementById("payment-methods")?.scrollIntoView({ behavior: "smooth", block: "center" }),
      50,
    );
  };

  const restoreSubscription = async () => {
    setRestoring(true);
    try {
      const res = await fetch("/api/validapay/reactivate", { method: "POST", headers: await authHeaders() });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      updateCachedProfile(data);
      setPatch((prev) => ({ ...prev, ...data }));
      alert("Assinatura restaurada! As cobranças seguem normalmente.");
    } catch (err) {
      alert(err.message || "Não foi possível restaurar. Tente novamente.");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="p-2">
      <div className="flex items-center mb-4 gap-2">
        <div onClick={() => setSelectedTab("account")}>
          <FaChevronLeft className="cursor-pointer" />
        </div>
        <h2 className="font-semibold">Detalhes do plano</h2>
      </div>

      <BillingAlert
        onRegularize={p.cancel_at_period_end ? undefined : openPaymentMethods}
        version={billingVersion}
        className="mb-4 w-full max-w-[1024px]"
      />
      <LegacyPlanNotice info={legacyPlanInfo(p)} className="mb-4 max-w-[1024px]" />

      {p.validapay_subscription_id && p.cancel_at_period_end && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 mb-4 rounded-2xl border border-info/30 bg-info/10 max-w-[1024px]">
          <p>
            Assinatura cancelada. Você mantém acesso ao plano <span className="capitalize">{p.role}</span>
            {accessUntil ? ` até ${accessUntil}` : " até o fim do período já pago"}. Depois disso seu plano volta pra
            Free.
          </p>
          <button
            onClick={restoreSubscription}
            disabled={restoring}
            className="cursor-pointer underline shrink-0 disabled:opacity-50"
            type="button"
          >
            {restoring ? "Restaurando..." : "Restaurar assinatura"}
          </button>
        </div>
      )}

      <div className="flex flex-col justify-center p-4 bg-translucid border border-[var(--translucid)] rounded-2xl text-center w-full max-w-[1024px]">
        <p className="text-sm color-gray">Plano atual:</p>
        <p className="capitalize default-h1 mb-2">{p.role}</p>

        {!["pro", "business", "enterprise", "admin", "designer"].includes(p.role) && !p.validapay_subscription_id && (
          <div className="flex flex-col items-center">
            <a href="/dashboard/pricing" className="cta-button has-icon small mt-2">
              <FaBolt /> Melhorar plano!
            </a>
          </div>
        )}

        {p.role === "free" && (
          <p className="text-sm color-gray mt-4">
            Acabou de assinar? A liberação do plano leva alguns minutos (boleto: até 3 dias úteis).{" "}
            <button onClick={() => window.location.reload()} className="underline cursor-pointer" type="button">
              Atualizar
            </button>
          </p>
        )}
      </div>

      {p.validapay_subscription_id && (
        <BillingCard
          billing={billing}
          canCancel={!p.cancel_at_period_end}
          canceling={canceling}
          onCancel={() => setShowCancelModal(true)}
          changingMethod={changingMethod}
          onChangeMethod={changePaymentMethod}
          picking={picking}
          setPicking={setPicking}
        />
      )}

      {showCancelModal && (
        <CancelModal
          canceling={canceling}
          onClose={() => setShowCancelModal(false)}
          onConfirm={cancelSubscription}
        />
      )}
    </div>
  );
}
