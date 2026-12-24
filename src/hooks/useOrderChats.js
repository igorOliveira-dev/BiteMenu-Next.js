"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

const POLL_MS = 10000;

// Conversas por pedido de quem está logado: { [order_id]: conversa }. column/id: "menu_id" do cardápio (painel)
// ou "customer_id" do cliente (/conta). tasks/chat
export default function useOrderChats(column, id, enabled = true) {
  const [chats, setChats] = useState({});

  const reload = useCallback(async () => {
    if (!id || !enabled) return;
    const { data, error } = await supabase
      .from("chat_conversations")
      .select("order_id, store_unread, customer_unread")
      .eq(column, id);
    if (error) return console.warn("[chat] conversas indisponíveis:", error.message);
    setChats(Object.fromEntries(data.map((c) => [c.order_id, c])));
  }, [column, id, enabled]);

  useEffect(() => {
    reload();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [reload]);

  return { chats, reload };
}
