"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FaMagic, FaTimes } from "react-icons/fa";
import GenericModal from "@/components/GenericModal";
import Loading from "@/components/Loading";
import MenuImportFields from "@/components/MenuImportFields";
import { useAlert } from "@/providers/AlertProvider";
import { plans } from "@/consts/Plans";
import { applyMenuImport, createdMessage, generateMenuImport, getMenuImport } from "@/lib/menuImportClient";

const MAX_DISMISSALS = 2; // removeu o aviso 2 vezes: não aparece mais neste navegador
const storageKey = (kind, userId) => `bite_menu_import_${kind}:${userId}`;

function readDismissals(kind, userId) {
  try {
    return Number(window.localStorage.getItem(storageKey(kind, userId))) || 0;
  } catch {
    return 0;
  }
}

// Aviso da aba Cardápio: criar o cardápio a partir de foto/PDF (uma vez, tasks/cardapio-ia/).
// kind "offer": ainda não usou e tem 0 ou 1 item | "plan": gerado, mas não cabe no plano | "ready": gerado e já cabe.
// /dashboard?gerar-cardapio=1 abre direto, para quem dispensou o aviso ou teve o direito devolvido.
export default function MenuImportNotice({ userId }) {
  const alert = useAlert();
  const [status, setStatus] = useState(null);
  const [closed, setClosed] = useState({}); // { [kind]: true } nesta visita
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState([]);
  const [description, setDescription] = useState("");
  const [working, setWorking] = useState(false);

  const apply = useCallback(async () => {
    setWorking(true);
    try {
      const result = await applyMenuImport();
      setStatus((s) => ({ ...s, pending: null, itemCount: (s?.itemCount ?? 0) + result.created }));
      if (result.created) alert(createdMessage(result), "success");
      window.dispatchEvent(new Event("menu-items-changed"));
    } catch (err) {
      alert(err.message, "error");
    } finally {
      setWorking(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // assinou: cria sozinho, a menos que o dono já tenha montado o cardápio à mão enquanto isso (aí ele confirma)
  const refresh = useCallback(async () => {
    const next = await getMenuImport().catch(() => null);
    if (!next) return null;
    setStatus(next);
    if (next.pending?.fits && next.itemCount <= 1) apply();
    return next;
  }, [apply]);

  useEffect(() => {
    if (!userId) return;
    const forced = new URLSearchParams(window.location.search).get("gerar-cardapio") === "1";
    refresh().then((s) => {
      if (!forced || !s) return;
      if (s.available) setOpen(true);
      else if (!s.pending) alert("Você já usou a geração de cardápio por foto ou PDF.", "error");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, refresh]);

  // a confirmação do pagamento pode chegar depois de o dono voltar ao painel
  const waitingPlan = !!status?.pending && !status.pending.fits;
  useEffect(() => {
    if (!waitingPlan) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, 30000);
    return () => clearInterval(interval);
  }, [waitingPlan, refresh]);

  if (!status) return null;

  const { pending } = status;
  const kind = pending ? (pending.fits ? "ready" : "plan") : status.available && status.itemCount <= 1 ? "offer" : null;
  const show = !!kind && !working && !closed[kind] && readDismissals(kind, userId) < MAX_DISMISSALS;

  const dismiss = () => {
    try {
      window.localStorage.setItem(storageKey(kind, userId), String(readDismissals(kind, userId) + 1));
    } catch {}
    setClosed((c) => ({ ...c, [kind]: true }));
  };

  const generate = async () => {
    setWorking(true);
    try {
      const result = await generateMenuImport({ files, description });
      setOpen(false);
      setFiles([]);
      if (result.created) {
        alert(createdMessage(result), "success");
        window.dispatchEvent(new Event("menu-items-changed"));
      }
      await refresh();
    } catch (err) {
      alert(err.message, "error");
      await refresh();
    } finally {
      setWorking(false);
    }
  };

  const planName = plans.find((p) => p.id === pending?.plan)?.name;
  const copy = {
    offer: {
      title: "Já tem um cardápio? A gente monta para você",
      text: "Envie uma foto ou PDF do seu cardápio atual e a IA cria as categorias, itens e preços. Vale uma vez.",
    },
    plan: {
      title: `Seu cardápio está pronto, com ${pending?.items} itens`,
      text: planName
        ? `Ele não cabe no seu plano atual. Assine o ${planName} e os itens são criados automaticamente.`
        : "Ele passa do limite de itens dos planos. Fale com o suporte para continuar.",
    },
    ready: {
      title: `Seu cardápio gerado tem ${pending?.items} itens`,
      text: "Ele já cabe no seu plano. Quer adicionar esses itens aos que você já tem?",
    },
  }[kind];
  const ctaClass =
    "cursor-pointer inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-bite text-white text-sm font-semibold hover:opacity-90 transition";

  return (
    <>
      {show && (
        <div role="status" className="my-2 max-w-3xl relative flex flex-col sm:flex-row sm:items-center gap-3 p-4 pr-12 rounded-2xl bg-brand-surface border border-brand-line">
          <FaMagic className="hidden sm:block shrink-0 text-2xl text-bite" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold">{copy.title}</p>
            <p className="text-sm text-brand-muted">{copy.text}</p>
          </div>
          {kind === "offer" && (
            <button type="button" onClick={() => setOpen(true)} className={ctaClass}>
              Criar com foto ou PDF
            </button>
          )}
          {kind === "plan" && (
            <Link href={planName ? `/dashboard/pricing?plan=${pending.plan}` : "/support"} className={ctaClass}>
              {planName ? `Ver plano ${planName}` : "Falar com o suporte"}
            </Link>
          )}
          {kind === "ready" && (
            <button type="button" onClick={apply} className={ctaClass}>
              Adicionar itens
            </button>
          )}
          <button type="button" onClick={dismiss} aria-label="Remover aviso" className="absolute top-2 right-2 cursor-pointer p-2 opacity-60 hover:opacity-100">
            <FaTimes />
          </button>
        </div>
      )}

      {open && (
        <GenericModal title="Criar cardápio com foto ou PDF" size="md" wfull backdropDontClose hideClose={working} onClose={() => setOpen(false)}>
          {working ? (
            <div className="flex flex-col items-center text-center py-6">
              <Loading />
              <p className="mt-2 font-semibold">Lendo seu cardápio…</p>
              <p className="text-sm text-brand-muted">Pode levar alguns minutos. Não feche esta página.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-brand-muted">
                A IA lê os arquivos e cria categorias, itens e preços. Você só pode usar uma vez, então envie o cardápio completo.
              </p>
              <MenuImportFields files={files} setFiles={setFiles} description={description} setDescription={setDescription} />
              <button type="button" onClick={generate} disabled={!files.length} className={`${ctaClass} disabled:opacity-50 disabled:cursor-not-allowed`}>
                <FaMagic /> Gerar cardápio
              </button>
            </div>
          )}
        </GenericModal>
      )}
    </>
  );
}
