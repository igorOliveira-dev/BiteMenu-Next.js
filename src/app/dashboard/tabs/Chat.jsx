"use client";

import { useCallback, useEffect, useState } from "react";
import { FaChevronLeft, FaComments } from "react-icons/fa";
import useMenu from "@/hooks/useMenu";
import { supabase } from "@/lib/supabaseClient";
import { SkeletonList } from "@/components/Skeleton";
import ChatThread from "@/components/ChatThread";

const POLL_MS = 10000;

const whenLabel = (iso) => {
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
};

const orderTitle = (c) => [c.order_number ? `Pedido Nº ${c.order_number}` : "Pedido", c.customer_name].filter(Boolean).join(" · ");

// Aba Chat: as conversas dos pedidos num lugar só, inclusive dos já finalizados (que saem da aba Pedidos). tasks/chat
export default function Chat({ onRead }) {
  const { menu } = useMenu();
  const [conversations, setConversations] = useState(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState(null); // conversa aberta

  const load = useCallback(async () => {
    if (!menu?.id) return;
    const { data, error: err } = await supabase
      .from("chat_conversations")
      .select("id, order_id, order_number, customer_name, last_message_at, store_unread")
      .eq("menu_id", menu.id)
      .order("last_message_at", { ascending: false })
      .limit(200);
    setError(!!err);
    if (err) return console.warn("[chat] conversas indisponíveis:", err.message);
    setConversations(data);
  }, [menu?.id]);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  const handleRead = () => {
    load();
    onRead?.();
  };

  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <div className={selected ? "max-lg:hidden" : ""}>
        <h1 className="text-2xl font-bold">Chat</h1>
        <p className="text-sm color-gray">
          Conversas sobre os pedidos. Cada uma é apagada após 7 dias sem mensagens.
        </p>
      </div>

      {conversations === null ? (
        error ? (
          <p className="rounded-2xl border border-brand-line p-6 text-center color-gray">
            Não foi possível carregar as conversas. Tentando de novo...
          </p>
        ) : (
          <SkeletonList count={4} className="h-16 rounded-2xl" />
        )
      ) : conversations.length === 0 && !selected ? (
        <div className="rounded-2xl border border-brand-line bg-brand-surface p-8 text-center color-gray">
          <FaComments className="mx-auto mb-3 text-3xl" />
          Nenhuma conversa por enquanto. Use o botão Conversar de um pedido para começar.
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[300px_1fr]">
          <ul className={`space-y-2 overflow-y-auto ${selected ? "max-lg:hidden" : ""}`}>
            {conversations.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => setSelected(c)}
                  aria-current={selected?.order_id === c.order_id ? "true" : undefined}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left transition hover-bg-translucid ${
                    selected?.order_id === c.order_id ? "border-brand-select" : "border-brand-line"
                  }`}
                >
                  <span className={`min-w-0 flex-1 truncate ${c.store_unread > 0 ? "font-bold" : ""}`}>
                    {orderTitle(c)}
                  </span>
                  <span className="shrink-0 text-xs color-gray">{whenLabel(c.last_message_at)}</span>
                  {c.store_unread > 0 && (
                    <span
                      aria-label={`${c.store_unread} não lidas`}
                      className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-bite px-1 text-[11px] font-bold text-white"
                    >
                      {c.store_unread}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <section className="flex h-[calc(100dvh-210px)] min-h-[320px] flex-col overflow-hidden rounded-2xl border border-brand-line bg-brand-surface">
              <div className="flex items-center gap-2 border-b border-brand-line px-4 py-3">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="Voltar às conversas"
                  className="cursor-pointer rounded-xl p-2 hover-bg-translucid lg:hidden"
                >
                  <FaChevronLeft />
                </button>
                <h2 className="truncate font-semibold">{orderTitle(selected)}</h2>
              </div>
              <ChatThread
                key={selected.order_id}
                orderId={selected.order_id}
                side="store"
                emptyText="Esta conversa expirou depois de 7 dias sem mensagens."
                onRead={handleRead}
              />
            </section>
          ) : (
            <div className="hidden items-center justify-center rounded-2xl border border-brand-line color-gray lg:flex">
              Escolha uma conversa para responder.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
