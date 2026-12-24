// Chat de um pedido entre estabelecimento e cliente (tasks/chat). Só existe com menus.chat_enabled ligado; a conversa é
// apagada depois de 7 dias sem mensagem nova. O banco (RLS e funções) decide quem lê e quem escreve.
import { supabase } from "@/lib/supabaseClient";

export const CHAT_MAX_LENGTH = 1000;

const ERRORS = {
  chat_disabled: "O chat deste estabelecimento está desativado.",
  chat_invalid: "Escreva uma mensagem de até 1000 caracteres.",
  chat_not_found: "Este pedido não aceita mais mensagens.",
  chat_no_account: "Este pedido foi feito sem conta e não tem chat.",
  chat_no_access: "Você não tem acesso a esta conversa.",
  chat_rate_limit: "Muitas mensagens seguidas. Espere um minutinho.",
};
export const chatErrorText = (error) => ERRORS[error?.message] || "Não foi possível enviar a mensagem. Tente novamente.";

// Conta exigida para finalizar (menus.require_account), direto do banco: o cardápio é cacheado. Fora da query principal:
// se a coluna ainda não existir, o cardápio continua abrindo e a conta não é exigida.
export async function isAccountRequired(menuId) {
  const { data, error } = await supabase.from("menus").select("require_account").eq("id", menuId).maybeSingle();
  if (error) console.warn("[pedido] exigência de conta indisponível:", error.message);
  return data?.require_account === true;
}

// Total de não lidas de quem está logado: lado "store" num cardápio, "customer" em todos
export async function countUnread(side, column, id) {
  const { data, error } = await supabase.from("chat_conversations").select(`${side}_unread`).eq(column, id).gt(`${side}_unread`, 0);
  return error ? 0 : data.reduce((sum, c) => sum + c[`${side}_unread`], 0);
}

export const findConversation = (orderId) =>
  supabase.from("chat_conversations").select("id, customer_unread, store_unread").eq("order_id", orderId).maybeSingle();

const MESSAGE_COLUMNS = "id, sender, body, created_at";

// As últimas 200 ao abrir; depois, só as que chegaram após afterId. Sempre da mais antiga para a mais nova.
export async function listMessages(conversationId, afterId) {
  const base = supabase.from("chat_messages").select(MESSAGE_COLUMNS).eq("conversation_id", conversationId);
  if (afterId) return base.gt("id", afterId).order("id");
  const { data, error } = await base.order("id", { ascending: false }).limit(200);
  return { data: data?.reverse(), error };
}

export const sendMessage = (orderId, body) => supabase.rpc("chat_send", { p_order_id: orderId, p_body: body });

export const markRead = (conversationId) => supabase.rpc("chat_mark_read", { p_conversation_id: conversationId });
