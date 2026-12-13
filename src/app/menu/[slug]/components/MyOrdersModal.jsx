"use client";

import { useEffect, useState } from "react";
import GenericModal from "@/components/GenericModal";
import { formatCurrency } from "@/lib/formatCurrency";
import { getReceipts } from "@/lib/orderReceipts";
import { FaReceipt } from "react-icons/fa";
import { getContrastTextColor } from "@/utils/color";
import { addonName } from "@/lib/stock";

export const paymentLabels = {
  pix: "Pix",
  pix_online: "Pix online (pago)",
  debit: "Débito",
  credit: "Crédito",
  cash: "Dinheiro",
  comanda: "Na comanda (paga no fechamento)",
  stripe: "Cartão (online)",
};

export const serviceLabels = {
  delivery: "Entrega",
  pickup: "Retirada",
  dinein: "No local",
  faceToFace: "Atendimento presencial",
};

export default function MyOrdersModal({
  menu,
  isOpen,
  onClose,
  foregroundToUse,
  translucidToUse,
}) {
  // tema do cardápio (não do Bite Menu)
  const border = { borderColor: translucidToUse };
  const [receipts, setReceipts] = useState([]);

  useEffect(() => {
    if (isOpen) setReceipts(getReceipts(menu?.id));
  }, [isOpen, menu?.id]);

  if (!isOpen) return null;

  return (
    <GenericModal
      title="Meus pedidos recentes"
      onClose={onClose}
      wfull
      size="md"
      bgColor={menu?.background_color}
      titleColor={foregroundToUse}
      hoverXButtonColor={translucidToUse}
    >
      <div style={{ color: foregroundToUse }}>
        {receipts.length === 0 ? (
          <p className="text-sm opacity-80 text-center py-4">
            Você ainda não fez nenhum pedido aqui.
          </p>
        ) : (
          <div className="flex flex-col gap-3 max-h-[70vh] overflow-y-auto">
            {receipts.map((receipt) => (
              <div
                key={receipt.id}
                className="rounded-2xl p-3"
                style={{ backgroundColor: translucidToUse }}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-sm font-semibold flex items-center gap-2">
                    <FaReceipt className="opacity-70" />
                    {new Date(receipt.createdAt).toLocaleString("pt-BR")}
                  </p>
                  {receipt.isPaid && (
                    <span
                      className="text-xs rounded-full px-2 py-0.5"
                      style={{
                        backgroundColor: menu?.details_color,
                        color: getContrastTextColor(menu?.details_color),
                      }}
                    >
                      Pago
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2 text-xs opacity-80 mb-2">
                  {receipt.tableLabel && (
                    <span
                      className="rounded-full border px-2 py-0.5"
                      style={border}
                    >
                      {receipt.tableLabel}
                    </span>
                  )}
                  <span
                    className="rounded-full border px-2 py-0.5"
                    style={border}
                  >
                    {serviceLabels[receipt.service] || "Não informado"}
                  </span>
                  <span
                    className="rounded-full border px-2 py-0.5"
                    style={border}
                  >
                    {paymentLabels[receipt.paymentMethod] || "Não informado"}
                  </span>
                </div>

                <div className="flex flex-col gap-1 text-sm mb-2">
                  {(receipt.itemsList || []).map((item, index) => (
                    <div key={index}>
                      <span className="font-medium">
                        {item.qty}x {item.name}
                      </span>
                      {(item.additionals || []).length > 0 && (
                        <p className="text-xs opacity-70 pl-4">
                          + {item.additionals.map(addonName).join(", ")}
                        </p>
                      )}
                      {item.note && (
                        <p className="text-xs opacity-70 pl-4">
                          Obs: {item.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2">
                  {receipt.orderId ? (
                    <a
                      href={`/pedido/${receipt.orderId}`}
                      className="text-sm font-semibold underline underline-offset-2"
                    >
                      Acompanhar pedido
                    </a>
                  ) : (
                    <span />
                  )}
                  <p className="font-bold">
                    Total: {formatCurrency(receipt.total, menu?.currency)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </GenericModal>
  );
}
