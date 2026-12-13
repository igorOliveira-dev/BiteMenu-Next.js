"use client";

import { useEffect, useRef, useState } from "react";
import { FaSyncAlt } from "react-icons/fa";

// Lê QR Code pela câmera (jsQR, funciona em Android, iPhone e tablets). Chama onResult(texto) uma vez.
// Começa na câmera frontal em tablet/computador (cliente mostra a comanda para a tela) e na traseira no celular.
export default function QrScanner({ onResult, color }) {
  const videoRef = useRef(null);
  const doneRef = useRef(false);
  // ref: o pai costuma passar função nova a cada render e isso não pode reabrir a câmera
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [facing, setFacing] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(pointer: coarse) and (max-width: 640px)").matches
      ? "environment"
      : "user",
  );
  const [error, setError] = useState(null);

  useEffect(() => {
    let stream;
    let raf;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });

    (async () => {
      try {
        const [{ default: jsQR }, media] = await Promise.all([
          import("jsqr"),
          navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false }),
        ]);
        stream = media;
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        setError(null);

        const tick = () => {
          if (stopped || doneRef.current) return;
          if (video.readyState >= 2 && video.videoWidth) {
            // reduz o quadro: mais rápido e o QR da comanda ocupa boa parte da imagem
            const scale = Math.min(1, 480 / video.videoWidth);
            canvas.width = video.videoWidth * scale;
            canvas.height = video.videoHeight * scale;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
            if (code?.data) {
              doneRef.current = true;
              onResultRef.current(code.data);
              return;
            }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      } catch (e) {
        console.error("[QrScanner]", e);
        setError(
          e?.name === "NotAllowedError"
            ? "Permita o acesso à câmera para ler a comanda."
            : "Não foi possível abrir a câmera neste aparelho.",
        );
      }
    })();

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-full aspect-square max-w-sm overflow-hidden rounded-2xl bg-black">
        <video
          ref={videoRef}
          playsInline
          muted
          className="w-full h-full object-cover"
          style={{ transform: facing === "user" ? "scaleX(-1)" : undefined }}
        />
        <div
          className="pointer-events-none absolute inset-[15%] rounded-xl border-4"
          style={{ borderColor: color || "#fff" }}
        />
      </div>
      {error ? (
        <p className="text-sm text-red-500 text-center">{error}</p>
      ) : (
        <button
          type="button"
          onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
          className="cursor-pointer flex items-center gap-2 text-sm opacity-80 hover:opacity-100"
        >
          <FaSyncAlt /> Trocar câmera
        </button>
      )}
    </div>
  );
}

// Id da comanda a partir do texto do QR (link do cardápio com ?comanda= ou o id puro)
export function comandaIdFromQr(text) {
  try {
    return new URL(text).searchParams.get("comanda");
  } catch {
    return /^[0-9a-f-]{36}$/i.test(text?.trim()) ? text.trim() : null;
  }
}
