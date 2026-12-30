import React, { useRef } from "react";
import XButton from "./XButton";
import { fluid } from "@/lib/fluid";

// Tamanhos padronizados de modal para a aplicação inteira
const MODAL_SIZES = {
  sm: "360px",
  md: "480px",
  lg: "640px",
  xl: "900px",
};

const GenericModal = ({
  children,
  onClose,
  bgColor,
  maxWidth,
  size = "md",
  margin,
  wfull,
  zIndex,
  py,
  title,
  titleColor,
  hoverXButtonColor,
  backdropDontClose,
  hideClose,
}) => {
  const resolvedMaxWidth = maxWidth || MODAL_SIZES[size] || MODAL_SIZES.md;
  // só fecha se o clique começou no fundo: arrastar de dentro do modal e soltar fora (ex.: recorte) não fecha
  const pressedOnBackdrop = useRef(false);

  return (
    <div
      ref={fluid}
      className="fluid-overlay fixed inset-0 bg-dark-gray-90 backdrop-blur-sm flex items-center justify-center z-150"
      onMouseDown={(e) => (pressedOnBackdrop.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (!backdropDontClose && pressedOnBackdrop.current && e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`fluid-panel rounded-2xl shadow-xl p-3 sm:p-6 min-w-70 mx-2 sm:mx-4 max-h-[100dvh] overflow-y-auto overscroll-contain ${wfull ? "w-full" : ""}`}
        style={{
          backgroundColor: bgColor ? bgColor : "var(--brand-surface)",
          maxWidth: resolvedMaxWidth || null,
          margin: margin ? margin : null,
          zIndex: zIndex ? zIndex : 150,
          paddingBlock: py ? py : null,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* fluid-body: o painel acompanha a altura do conteúdo (src/lib/fluid.js) */}
        <div className="fluid-body">
          <div className="flex items-center justify-between mb-4" style={{ color: titleColor }}>
            <h3 className="font-semibold">{title}</h3>
            {!hideClose && (
              <div onClick={onClose}>
                <XButton ariaLabel="Fechar" hoverColor={hoverXButtonColor} />
              </div>
            )}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};

export default GenericModal;
