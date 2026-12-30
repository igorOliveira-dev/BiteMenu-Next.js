import { brToday } from "@/lib/brDate";

// Limite de pedidos do Free (tasks/limite-pedidos). Quem conta e marca o pedido é o banco:
// limite e data também estão em tasks/limite-pedidos/limite-pedidos.sql, mudar nos dois lugares.
export const FREE_ORDER_LIMIT = 30;
export const FREE_ORDER_NEAR = 20; // a partir daqui o aviso do painel não fecha
export const FREE_ORDER_LIMIT_START = "2027-01-29"; // horário de Brasília
export const FREE_ORDER_LIMIT_START_LABEL = "29/01/2027";

export const freeOrderLimitStarted = () => brToday() >= FREE_ORDER_LIMIT_START;

// Pedido acima do limite: só fica bloqueado enquanto o dono está no Free
export const isOrderLocked = (order, role) => role === "free" && order?.over_free_limit === true;
