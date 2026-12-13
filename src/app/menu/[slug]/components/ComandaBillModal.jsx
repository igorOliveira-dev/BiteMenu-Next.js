"use client";

import { useEffect, useState } from "react";
import GenericModal from "@/components/GenericModal";
import QrScanner, { comandaIdFromQr } from "@/components/QrScanner";
import { formatCurrency } from "@/lib/formatCurrency";
import { addonName } from "@/lib/stock";
import { FaSpinner, FaReceipt } from "react-icons/fa";
import { getContrastTextColor } from "@/utils/color";

// Conta em aberto da comanda. Sem comanda na URL, pede para mostrar a comanda na câmera (tablet da mesa).
export default function ComandaBillModal({ menu, comanda, loadComanda, onClose, foregroundToUse, grayToUse, translucidToUse }) {
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(!!comanda);
  const [scanKey, setScanKey] = useState(0);

  useEffect(() => {
    if (!comanda) return;
    loadComanda(comanda.id).then((data) => {
      setBill(data);
      setLoading(false);
    });
  }, [comanda?.id]);

  const onScanned = async (text) => {
    const id = comandaIdFromQr(text);
    setLoading(true);
    const data = id ? await loadComanda(id) : null;
    setLoading(false);
    if (data) setBill(data);
    else setScanKey((k) => k + 1);
  };

  const orders = bill?.orders || [];
  const discount = orders.reduce((sum, o) => sum + (Number(o.discount) || 0), 0);
  const itemsCount = orders.reduce(
    (sum, o) => sum + (o.items_list || []).reduce((n, it) => n + (Number(it.qty) || 0), 0),
    0,
  );
  const accent = menu?.details_color;
  const border = { borderColor: translucidToUse };

  return (
    <GenericModal
      title={bill ? "Sua conta" : "Ver conta"}
      onClose={onClose}
      wfull
      size="md"
      zIndex={200}
      bgColor={menu?.background_color}
      titleColor={foregroundToUse}
      hoverXButtonColor={translucidToUse}
    >
      <div className="flex flex-col gap-4" style={{ color: foregroundToUse }}>
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-10 text-sm" style={{ color: grayToUse }}>
            <FaSpinner className="animate-spin text-2xl" style={{ color: accent }} />
            Carregando sua conta...
          </div>
        ) : !bill ? (
          <>
            <div className="text-center -mt-1">
              <p className="font-semibold">Mostre sua comanda para a câmera</p>
              <p className="text-sm" style={{ color: grayToUse }}>
                Centralize o QR Code dentro do quadro. A leitura é automática.
              </p>
            </div>
            <QrScanner key={scanKey} onResult={onScanned} color={accent} />
          </>
        ) : (
          <>
            <div
              className="flex items-center justify-between gap-3 rounded-2xl p-4"
              style={{ backgroundColor: accent, color: getContrastTextColor(accent) }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <FaReceipt className="text-2xl shrink-0 opacity-90" />
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-widest opacity-80">{menu?.title}</p>
                  <p className="text-lg font-bold truncate">{bill.label}</p>
                </div>
              </div>
              {orders.length > 0 && (
                <span className="text-xs text-right opacity-90 shrink-0">
                  {itemsCount} {itemsCount === 1 ? "item" : "itens"}
                  <br />
                  desde {new Date(orders[0].created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                </span>
              )}
            </div>

            {orders.length === 0 ? (
              <p className="text-sm text-center py-6" style={{ color: grayToUse }}>
                Nenhum pedido em aberto nesta comanda ainda.
              </p>
            ) : (
              <>
                <div className="flex flex-col max-h-[45vh] overflow-y-auto rounded-2xl border" style={border}>
                  {orders.flatMap((o) => o.items_list || []).map((item, i) => {
                    const unit =
                      (Number(item.price) || 0) +
                      (item.additionals || []).reduce((sum, a) => sum + (Number(a.price) || 0), 0);
                    return (
                      <div
                        key={i}
                        className="flex items-start gap-3 px-3 py-2.5 text-sm border-b last:border-b-0"
                        style={border}
                      >
                        <span
                          className="shrink-0 min-w-7 h-6 px-1.5 rounded-md flex items-center justify-center text-xs font-bold"
                          style={{ backgroundColor: translucidToUse }}
                        >
                          {item.qty}x
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium">{item.name}</p>
                          {(item.additionals || []).length > 0 && (
                            <p className="text-xs" style={{ color: grayToUse }}>
                              + {item.additionals.map(addonName).join(", ")}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 tabular-nums">
                          {formatCurrency(unit * (Number(item.qty) || 0), menu?.currency)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl p-4 flex flex-col gap-1" style={{ backgroundColor: translucidToUse }}>
                  {discount > 0 && (
                    <div className="flex justify-between text-sm" style={{ color: grayToUse }}>
                      <span>Descontos</span>
                      <span>-{formatCurrency(discount, menu?.currency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-baseline">
                    <span className="font-semibold">Total</span>
                    <span className="text-2xl font-bold tabular-nums">{formatCurrency(bill.total, menu?.currency)}</span>
                  </div>
                </div>
              </>
            )}

            <p className="text-xs text-center" style={{ color: grayToUse }}>
              Para pagar, chame um atendente e apresente sua comanda.
            </p>
            <button
              onClick={onClose}
              className="cursor-pointer py-3 rounded-full font-semibold transition hover:opacity-90"
              style={{ backgroundColor: accent, color: getContrastTextColor(accent) }}
            >
              Continuar pedindo
            </button>
          </>
        )}
      </div>
    </GenericModal>
  );
}
