"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FaComments, FaReceipt, FaSignOutAlt } from "react-icons/fa";
import { supabase } from "@/lib/supabaseClient";
import { countVisibleOrders } from "@/lib/queries/orders";
import { getStaff, STAFF_ROLES } from "@/lib/staff";
import useUser from "@/hooks/useUser";
import useMenu from "@/hooks/useMenu";
import { SkeletonList } from "@/components/Skeleton";
import ThemeToggle from "@/components/ThemeToggle";
import { useAlert } from "@/providers/AlertProvider";
import Orders from "@/app/dashboard/tabs/Orders";
import Chat from "@/app/dashboard/tabs/Chat";
import { countUnread } from "@/lib/chat";
import Kitchen from "./Kitchen";
import Delivery from "./Delivery";

// Tela dos logins da equipe: caixa vê a aba Pedidos (e o Chat, se o dono liberar em Conta > Equipe), cozinha a fila de preparo, entregador as entregas
export default function EquipePage() {
  const router = useRouter();
  const customAlert = useAlert();
  const { user, loading } = useUser();
  const { menu, loading: menuLoading } = useMenu();
  const [staff, setStaff] = useState(null);
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const previousCountRef = useRef(null);

  useEffect(() => {
    if (loading) return;
    if (!user) return router.replace("/login");

    getStaff(supabase, user.id).then(({ data }) => {
      if (!data) return router.replace("/dashboard"); // não é da equipe
      setStaff(data);
    });
  }, [user, loading, router]);

  // novos pedidos: mesmo esquema do Dashboard (contagem a cada 30s)
  useEffect(() => {
    if (!menu?.id || !staff) return;

    const check = async () => {
      const { count, error } = await countVisibleOrders(supabase, menu.id);
      if (error || typeof count !== "number") return;

      if (previousCountRef.current != null && count > previousCountRef.current) {
        customAlert("Novo pedido recebido!", "success");
        if (menu.sound_new_order) new Audio("/sounds/new-order.wav").play().catch(() => {});
      }
      if (previousCountRef.current != null && count !== previousCountRef.current) {
        setReloadTrigger((prev) => prev + 1);
      }
      previousCountRef.current = count;
    };

    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, [menu?.id, staff]);

  // Chat do caixa: a permissão é relida a cada 30s, para o dono ligar ou desligar sem o caixa recarregar a página
  const isCashier = staff?.role === "caixa";
  const [chatAllowed, setChatAllowed] = useState(false);
  const [view, setView] = useState("orders"); // "orders" | "chat"
  const [chatUnread, setChatUnread] = useState(0);
  const chatUnreadRef = useRef(null); // null = ainda não checou
  const viewRef = useRef(view);
  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const checkChat = async () => {
    const { data, error } = await supabase
      .from("menus")
      .select("chat_enabled, cashier_chat_enabled")
      .eq("id", menu.id)
      .maybeSingle();
    if (error) return console.warn("[chat] permissão indisponível:", error.message);
    const allowed = !!data?.chat_enabled && !!data?.cashier_chat_enabled;
    setChatAllowed(allowed);
    if (!allowed) {
      chatUnreadRef.current = null;
      setChatUnread(0);
      return setView("orders");
    }

    const total = await countUnread("store", "menu_id", menu.id);
    if (chatUnreadRef.current !== null && total > chatUnreadRef.current && viewRef.current !== "chat") {
      customAlert("Nova mensagem no chat!", "success");
      if (menu.sound_new_order) new Audio("/sounds/new-order.wav").play().catch(() => {});
    }
    chatUnreadRef.current = total;
    setChatUnread(total);
  };

  useEffect(() => {
    if (!menu?.id || !isCashier) return;
    checkChat();
    const interval = setInterval(checkChat, 30000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu?.id, isCashier]);

  const signOut = async () => {
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (!staff || menuLoading) {
    return (
      <div className="pt-[95px] px-4">
        <div className="fixed top-0 inset-x-0 h-[62px] m-2 my-3 rounded-xl bg-translucid border border-translucid" />
        <SkeletonList count={4} className="h-40 rounded-2xl" gap="space-y-4" />
      </div>
    );
  }

  return (
    <>
      <header className="z-10 backdrop-blur-2xl flex items-center fixed top-0 w-[calc(100%-20px)] justify-between gap-2 p-2 m-2 my-3 bg-translucid border border-translucid rounded-xl shadow-[0_0_10px_var(--shadow)]">
        <div className="min-w-0 px-2">
          <p className="font-semibold truncate">{menu?.title || "Bite Menu"}</p>
          <p className="text-xs color-gray truncate">
            {staff.name} · {STAFF_ROLES[staff.role] ?? staff.role}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle />
          <button
            type="button"
            onClick={signOut}
            className="cursor-pointer flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[var(--translucid)] transition"
          >
            <FaSignOutAlt /> Sair
          </button>
        </div>
      </header>

      <main className="pt-[95px] pb-6">
        {!menu ? (
          <p className="p-6 text-center color-gray max-w-[480px] m-auto">
            Acesso indisponível: o plano Business deste estabelecimento não está ativo ou a tela{" "}
            {{ cozinha: "da cozinha", entregador: "de entregas" }[staff.role] ?? "do caixa"} foi desativada. Fale com o
            responsável.
          </p>
        ) : staff.role === "cozinha" ? (
          <Kitchen menu={menu} reloadTrigger={reloadTrigger} />
        ) : staff.role === "entregador" ? (
          <Delivery menu={menu} reloadTrigger={reloadTrigger} courierId={user.id} />
        ) : (
          <>
            {chatAllowed && (
              <div className="px-4 pb-2">
                <div className="inline-flex gap-1 rounded-full border border-translucid p-1 text-sm">
                  {[
                    ["orders", "Pedidos", FaReceipt],
                    ["chat", "Chat", FaComments],
                  ].map(([key, label, Icon]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setView(key)}
                      aria-pressed={view === key}
                      className={`flex cursor-pointer items-center gap-2 rounded-full px-4 py-1.5 font-semibold transition ${
                        view === key ? "bg-brand-select text-white" : "color-gray hover:opacity-80"
                      }`}
                    >
                      <Icon /> {label}
                      {key === "chat" && chatUnread > 0 && (
                        <span
                          aria-label={`${chatUnread} não lidas`}
                          className="flex h-5 min-w-5 items-center justify-center rounded-full bg-bite px-1 text-[11px] font-bold text-white"
                        >
                          {chatUnread}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chatAllowed && view === "chat" ? (
              <div className="mx-auto w-full max-w-[1100px]">
                <Chat onRead={checkChat} />
              </div>
            ) : (
              <Orders staff chatEnabled={chatAllowed} onChatRead={checkChat} reloadTrigger={reloadTrigger} setOrderQuantityChangeTrigger={() => {}} />
            )}
          </>
        )}
      </main>
    </>
  );
}
