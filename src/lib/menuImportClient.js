// Chamadas da tela à /api/menu-import (tasks/cardapio-ia/)
import { supabase } from "@/lib/supabaseClient";

async function call(method, body) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  let res;
  try {
    res = await fetch("/api/menu-import", {
      method,
      body,
      cache: "no-store",
      headers: { Authorization: `Bearer ${session?.access_token}` },
    });
  } catch {
    throw new Error("A conexão caiu. Recarregue o painel em alguns minutos para ver se o cardápio ficou pronto.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "Não foi possível concluir. Recarregue o painel em alguns minutos.");
  return data;
}

export const getMenuImport = () => call("GET");
export const applyMenuImport = () => call("PATCH");

export function generateMenuImport({ files, description }) {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  form.append("description", description);
  return call("POST", form);
}

export const createdMessage = ({ created, hidden }) =>
  `${created} ${created === 1 ? "item criado" : "itens criados"} no seu cardápio. Confira nomes e preços.` +
  (hidden ? ` ${hidden} sem preço legível ${hidden === 1 ? "ficou oculto" : "ficaram ocultos"}.` : "");
