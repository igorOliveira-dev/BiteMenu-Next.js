"use client";

// Mensagens da conversa de um pedido + campo de envio, iguais em /conta e no painel (src/lib/chat.js).
// side: de que lado está quem usa ("customer" ou "store").
import { useCallback, useEffect, useRef, useState } from "react";
import { FaPaperPlane } from "react-icons/fa";
import { useAlert } from "@/providers/AlertProvider";
import { CHAT_MAX_LENGTH, chatErrorText, findConversation, listMessages, markRead, sendMessage } from "@/lib/chat";

const POLL_MS = 5000; // ponytail: polling, como os pedidos; só com a conversa aberta e a aba visível

const timeLabel = (iso) => {
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return d.toLocaleString("pt-BR", { ...(sameDay ? {} : { day: "2-digit", month: "2-digit" }), hour: "2-digit", minute: "2-digit" });
};

export default function ChatThread({ orderId, side, emptyText, onRead }) {
  const customAlert = useAlert();
  const [messages, setMessages] = useState(null); // null = carregando
  const [failed, setFailed] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const lastIdRef = useRef(0);
  const loadingRef = useRef(null);
  const aliveRef = useRef(true);
  const listRef = useRef(null);
  const onReadRef = useRef(onRead);
  useEffect(() => {
    onReadRef.current = onRead;
  }, [onRead]);

  const fetchNew = useCallback(async () => {
    const { data: conversation, error } = await findConversation(orderId);
    if (!aliveRef.current) return;
    if (error) return setFailed(true);
    if (!conversation) {
      // ainda não começou, ou já foi apagada
      lastIdRef.current = 0;
      setMessages([]);
      return setFailed(false);
    }
    const { data, error: listError } = await listMessages(conversation.id, lastIdRef.current);
    if (!aliveRef.current) return;
    if (listError) return setFailed(true);
    setFailed(false);
    const first = lastIdRef.current === 0;
    if (data.length) lastIdRef.current = data.at(-1).id;
    if (first || data.length) setMessages((prev) => (first ? data : [...(prev || []), ...data]));
    if (conversation[`${side}_unread`] > 0) {
      await markRead(conversation.id);
      onReadRef.current?.();
    }
  }, [orderId, side]);

  // uma busca por vez: duas juntas repetiriam as mesmas mensagens
  const load = useCallback(async () => {
    while (loadingRef.current) await loadingRef.current;
    if (!aliveRef.current) return;
    loadingRef.current = fetchNew().finally(() => {
      loadingRef.current = null;
    });
    await loadingRef.current;
  }, [fetchNew]);

  useEffect(() => {
    aliveRef.current = true;
    load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible" && !loadingRef.current) load();
    }, POLL_MS);
    return () => {
      aliveRef.current = false;
      clearInterval(timer);
    };
  }, [load]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    const body = input.trim();
    if (!body || sending) return;
    setSending(true);
    const { error } = await sendMessage(orderId, body);
    if (error) {
      console.error("[chat] envio:", error.message);
      customAlert(chatErrorText(error), "error");
    } else {
      setInput("");
      await load();
    }
    setSending(false);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={listRef} role="log" aria-label="Mensagens" className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 py-4">
        {messages === null ? (
          <p className="text-center text-sm opacity-70">{failed ? "Não foi possível carregar a conversa." : "Carregando..."}</p>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm opacity-70">{emptyText}</p>
        ) : (
          messages.map((m) => {
            const mine = m.sender === side;
            return (
              <div key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <p
                  className={`max-w-[85%] whitespace-pre-line break-words rounded-2xl px-3.5 py-2 text-sm ${mine ? "rounded-br-md" : "rounded-bl-md"} ${
                    mine ? "bg-brand-select text-white" : "bg-[var(--translucid)]"
                  }`}
                >
                  {m.body}
                </p>
                <span className="mt-0.5 px-1 text-[10px] color-gray">
                  {timeLabel(m.created_at)}
                </span>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={send}
        className="flex items-center gap-2 border-t border-brand-line px-3 py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={CHAT_MAX_LENGTH}
          aria-label="Mensagem"
          placeholder="Escreva uma mensagem"
          className="min-w-0 flex-1 rounded-full bg-[var(--translucid)] px-4 py-2.5 text-base outline-none sm:text-sm"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Enviar mensagem"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-brand-select text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <FaPaperPlane />
        </button>
      </form>
      <p className="-mt-1 pb-2 text-center text-[10px] color-gray">
        A conversa é apagada após 7 dias sem mensagens.
      </p>
    </div>
  );
}
