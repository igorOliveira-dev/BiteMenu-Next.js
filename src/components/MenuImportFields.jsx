"use client";

import { useState } from "react";
import { FaFilePdf, FaImage, FaTimes, FaUpload } from "react-icons/fa";
import { fileToWebp } from "@/app/utils/imageToWebp";
import { useAlert } from "@/providers/AlertProvider";
import { IMPORT_DESCRIPTION_MAX, IMPORT_MAX_BYTES, IMPORT_MAX_FILES } from "@/lib/menuImport";

const isPdf = (file) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

// Fotos/PDF do cardápio antigo + descrição opcional. Usado na criação da conta (/getstart) e no aviso do painel.
export default function MenuImportFields({ files, setFiles, description, setDescription }) {
  const alert = useAlert();
  const [preparing, setPreparing] = useState(false);

  const addFiles = async (e) => {
    const picked = [...(e.target.files ?? [])];
    e.target.value = "";
    if (!picked.length) return;
    if (files.length + picked.length > IMPORT_MAX_FILES) {
      return alert(`Envie no máximo ${IMPORT_MAX_FILES} arquivos.`, "error");
    }
    setPreparing(true);
    try {
      const ready = [];
      for (const file of picked) {
        // foto de celular passa fácil de 5MB: reduz mantendo o texto legível
        ready.push(
          isPdf(file) ? file : await fileToWebp(file, { maxBytes: 1.5 * 1024 * 1024, maxDimension: 2400, minDimension: 1200 }),
        );
      }
      const next = [...files, ...ready];
      if (next.reduce((sum, f) => sum + f.size, 0) > IMPORT_MAX_BYTES) {
        return alert("Os arquivos passam de 9MB no total. Envie um PDF menor ou fotos das páginas.", "error");
      }
      setFiles(next);
    } catch (err) {
      console.error("[menu-import] erro ao preparar arquivo:", err);
      alert("Não foi possível abrir a imagem. Envie em JPG, PNG ou PDF.", "error");
    } finally {
      setPreparing(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {files.length < IMPORT_MAX_FILES && (
        <label
          className={`flex flex-col items-center justify-center gap-1.5 min-h-28 p-4 rounded-2xl border-2 border-dashed border-brand-line bg-brand-bg text-center transition hover:border-brand-select/50 hover:bg-brand-select/5 focus-within:border-brand-select ${
            preparing ? "opacity-60 pointer-events-none" : "cursor-pointer"
          }`}
        >
          <FaUpload size={20} className="text-brand-muted" />
          <span className="text-sm font-semibold text-brand-fg">
            {preparing ? "Preparando…" : files.length ? "Adicionar outro arquivo" : "Enviar foto ou PDF do cardápio"}
          </span>
          <span className="text-xs text-brand-muted">Até {IMPORT_MAX_FILES} arquivos, 9MB no total</span>
          <input type="file" accept="image/*,application/pdf" multiple onChange={addFiles} disabled={preparing} className="sr-only" />
        </label>
      )}

      {files.length > 0 && (
        <ul className="flex flex-col gap-2">
          {files.map((file, i) => (
            <li key={`${file.name}-${i}`} className="flex items-center gap-3 px-3 py-2 rounded-xl border border-brand-line bg-brand-bg text-sm">
              {isPdf(file) ? <FaFilePdf className="shrink-0 text-bite" /> : <FaImage className="shrink-0 text-brand-muted" />}
              <span className="flex-1 min-w-0 truncate">{file.name}</span>
              <button
                type="button"
                onClick={() => setFiles(files.filter((_, idx) => idx !== i))}
                aria-label={`Remover ${file.name}`}
                className="cursor-pointer p-2 text-brand-muted hover:text-brand-fg"
              >
                <FaTimes />
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className="text-sm font-semibold text-brand-fg">
        Descrição do cardápio <span className="font-normal text-brand-muted">(opcional)</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={IMPORT_DESCRIPTION_MAX}
          rows={3}
          placeholder="Ex.: as pizzas grandes agora custam R$ 5 a mais e não vendemos mais sucos."
          className="mt-2 w-full px-4 py-3 font-normal bg-brand-bg text-brand-fg placeholder:text-brand-muted/70 border border-brand-line rounded-2xl focus:outline-none focus:border-brand-select focus:ring-4 focus:ring-brand-select/15 transition"
        />
      </label>
    </div>
  );
}
