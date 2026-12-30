"use client";

// Botão "Conversar" de um pedido + janela com a conversa dele. Usado em /conta (cliente) e na aba Pedidos (dono e caixa).
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FaComments } from "react-icons/fa";
import ChatThread from "@/components/ChatThread";
import { fluid } from "@/lib/fluid";
import useModalBackHandler from "@/hooks/useModalBackHandler";

export default function OrderChat({ orderId, side, title, unread = 0, onRead, className }) {
  const [open, setOpen] = useState(false);
  const [vp, setVp] = useState(null); // área visível (sem o teclado do celular)
  useModalBackHandler(open, () => setOpen(false));

  // igual ao atendente IA: a janela segue a área visível para o campo ficar acima do teclado
  useEffect(() => {
    const vv = window.visualViewport;
    if (!open || !vv) return;
    const update = () => setVp({ top: vv.offsetTop, height: vv.height });
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? `Conversar sobre o pedido (${unread} não lidas)` : "Conversar sobre o pedido"}
        className={className}
      >
        <FaComments /> Conversar
        {unread > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-bite px-1 text-[11px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={fluid}
            className="fluid-overlay fixed inset-0 z-[160] flex items-center justify-center p-3 sm:p-6"
            style={vp ? { top: vp.top, height: vp.height, bottom: "auto" } : undefined}
            role="dialog"
            aria-modal="true"
            aria-label={`Conversa: ${title}`}
          >
            <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <div className="fluid-panel relative flex h-[min(640px,100%)] w-full max-w-[480px] flex-col overflow-hidden rounded-2xl border border-brand-line bg-brand-surface shadow-2xl">
              <div className="flex items-center gap-3 border-b border-brand-line px-4 py-3">
                <FaComments className="shrink-0 text-brand-select" />
                <p className="min-w-0 flex-1 truncate font-semibold">{title}</p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Fechar conversa"
                  className="cursor-pointer rounded-lg px-2 py-1 hover-bg-translucid"
                >
                  ✕
                </button>
              </div>
              <ChatThread
                orderId={orderId}
                side={side}
                emptyText={
                  side === "customer"
                    ? "Fale com o estabelecimento sobre este pedido."
                    : "Fale com o cliente sobre este pedido. Ele vê a mensagem em Meus pedidos."
                }
                onRead={onRead}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
