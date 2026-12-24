"use client";

import { createContext, useContext, useState } from "react";
import ConfirmModal from "../components/ConfirmModal";

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [options, setOptions] = useState(null);

  // Função global que será usada para abrir o modal.
  // Padrão é vermelho (remover, excluir, descartar); { tone: "confirm" } deixa verde pra confirmação positiva.
  // { delay: 5 } só libera o Confirmar depois de 5 segundos (ações sem volta).
  const confirm = (message, { tone, delay } = {}) => {
    return new Promise((resolve) => {
      setOptions({ message, tone, delay, resolve });
    });
  };

  const handleConfirm = () => {
    options?.resolve(true);
    setOptions(null);
  };

  const handleCancel = () => {
    options?.resolve(false);
    setOptions(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && <ConfirmModal message={options.message} tone={options.tone} delay={options.delay} onConfirm={handleConfirm} onCancel={handleCancel} />}
    </ConfirmContext.Provider>
  );
}

// Hook para acessar facilmente
export function useConfirm() {
  return useContext(ConfirmContext);
}
