"use client";

import React, { useMemo, useRef } from "react";
import QRCode from "react-qr-code";
import GenericModal from "@/components/GenericModal";
import { FaRegCopy, FaDownload, FaChevronLeft, FaWhatsapp, FaShareAlt } from "react-icons/fa";
import useModalBackHandler from "@/hooks/useModalBackHandler";
import { IconAcessar } from "@/components/BrandIcons";
import Skeleton from "@/components/Skeleton";

export default function QrCodeModal({
  isOpen,
  onClose,
  url,
  externalUrl,
  filename = "qrcode",
  title = "QR Code do seu cardápio",
  onToast, // (msg, type) => void  // type: "success" | "error"
  zIndex = 180,
  shareText, // opcional: mostra "WhatsApp" e "Compartilhar" (linktree, tasks/linktree/)
}) {
  const qrRef = useRef(null);

  const canShow = useMemo(() => Boolean(url), [url]);

  // Fecha com botão "Voltar"
  useModalBackHandler(isOpen, onClose);

  const toast = (msg, type = "success") => {
    if (onToast) onToast(msg, type);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copiado!", "success");
    } catch {
      toast("Erro ao copiar link", "error");
    }
  };

  const open = () => {
    if (!externalUrl) return;

    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

    const urlToOpen = standalone ? externalUrl : url;

    window.open(urlToOpen, "_blank", "noopener,noreferrer");
  };

  const shareWhatsapp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${url}`)}`, "_blank", "noopener,noreferrer");
  };

  // compartilhar nativo do celular; cancelar não é erro
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const shareNative = () => navigator.share({ title: shareText, text: shareText, url }).catch(() => {});

  const downloadPng = () => {
    try {
      if (!qrRef.current) return toast("QR não encontrado", "error");

      const svg = qrRef.current.querySelector("svg");
      if (!svg) return toast("SVG do QR não encontrado", "error");

      const serializer = new XMLSerializer();
      const svgString = serializer.serializeToString(svg);

      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const svgUrl = URL.createObjectURL(svgBlob);

      const img = new Image();
      img.onload = () => {
        const size = 1024; // alta qualidade
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(svgUrl);
          return toast("Canvas não suportado", "error");
        }

        // Fundo branco (pra não ficar transparente)
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, size, size);

        ctx.drawImage(img, 0, 0, size, size);
        URL.revokeObjectURL(svgUrl);

        const pngUrl = canvas.toDataURL("image/png");
        const a = document.createElement("a");
        a.href = pngUrl;
        a.download = `${filename}.png`;
        a.click();

        toast("QR Code baixado!", "success");
      };

      img.onerror = () => {
        URL.revokeObjectURL(svgUrl);
        toast("Erro ao gerar imagem do QR", "error");
      };

      img.src = svgUrl;
    } catch {
      toast("Erro ao baixar o QR Code", "error");
    }
  };

  if (!isOpen) return null;

  return (
    <GenericModal title={title} zIndex={zIndex} onClose={onClose} wfull size="md" py={"24px"}>
      {!canShow ? (
        <div role="status" aria-label="Carregando link" className="flex flex-col items-center gap-3">
          <Skeleton className="w-[226px] h-[226px] rounded-xl" />
          <Skeleton className="h-4 w-56" />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <div ref={qrRef} className="bg-white p-3 rounded-xl border border-[var(--translucid)]">
            <QRCode value={url} size={200} />
          </div>

          <p className="text-xs opacity-80 break-all text-center px-2">{url}</p>

          <div className="grid grid-cols-1 xxs:grid-cols-3 gap-2 w-full mt-2">
            <button
              onClick={copy}
              className="cursor-pointer p-2 bg-azul text-white font-semibold rounded-full hover:opacity-90 transition flex items-center justify-center gap-2"
            >
              <FaRegCopy /> Copiar
            </button>

            <button
              onClick={open}
              className="cursor-pointer p-2 border border-brand-line font-semibold rounded-full hover:bg-[var(--translucid)] transition flex items-center justify-center gap-2"
            >
              <IconAcessar className="text-lg" /> Abrir
            </button>

            <button
              onClick={downloadPng}
              className="cursor-pointer p-2 border border-brand-line font-semibold rounded-full hover:bg-[var(--translucid)] transition flex items-center justify-center gap-2"
            >
              <FaDownload /> Baixar
            </button>
          </div>

          {shareText && (
            <div className={`grid grid-cols-1 gap-2 w-full ${canNativeShare ? "xxs:grid-cols-2" : ""}`}>
              <button
                onClick={shareWhatsapp}
                className="cursor-pointer p-2 border border-brand-line font-semibold rounded-full hover:bg-[var(--translucid)] transition flex items-center justify-center gap-2"
              >
                <FaWhatsapp className="text-lg" /> WhatsApp
              </button>
              {canNativeShare && (
                <button
                  onClick={shareNative}
                  className="cursor-pointer p-2 border border-brand-line font-semibold rounded-full hover:bg-[var(--translucid)] transition flex items-center justify-center gap-2"
                >
                  <FaShareAlt /> Compartilhar
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </GenericModal>
  );
}
