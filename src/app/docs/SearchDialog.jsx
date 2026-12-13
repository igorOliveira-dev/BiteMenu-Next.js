"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FaSearch, FaArrowRight, FaHeadset, FaTimes } from "react-icons/fa";
import { prepareIndex, searchDocs, highlight } from "@/lib/docsSearch";
import { categoryOf, DOC_AUDIENCES, DOC_PLANS } from "@/content/docs/categories";

export const OPEN_SEARCH_EVENT = "docs:search";
export const openDocsSearch = (q = "") => window.dispatchEvent(new CustomEvent(OPEN_SEARCH_EVENT, { detail: q }));

const SUGGESTIONS = ["Criar item", "Taxa de entrega por bairro", "Horário de funcionamento", "Imprimir pedido", "Cupom de desconto", "Cancelar plano"];

let indexPromise = null;
const loadIndex = () =>
  (indexPromise ||= fetch("/docs/indice.json")
    .then((r) => r.json())
    .then(prepareIndex)
    .catch((e) => {
      indexPromise = null;
      throw e;
    }));

// Campo de busca grande da página inicial do /docs: abre a janela de busca
export function SearchButton() {
  return (
    <button
      onClick={() => openDocsSearch()}
      className="flex w-full cursor-pointer items-center gap-3 rounded-full border border-brand-line bg-brand-surface px-5 py-4 text-left text-brand-muted shadow-[0_18px_40px_-28px_var(--shadow)] transition hover:border-brand-select"
    >
      <FaSearch className="shrink-0 text-brand-eyebrow" size={18} />
      <span className="flex-1 truncate">Ex.: como cadastrar um produto, taxa de entrega, cancelar plano…</span>
      <span className="hidden sm:inline-block"><kbd className="docs-ui text-xs">Ctrl K</kbd></span>
    </button>
  );
}

function Highlighted({ text, terms }) {
  return highlight(text, terms).map((p, i) =>
    p.hit ? (
      <mark key={i} className="rounded bg-brand-select/15 px-0.5 text-brand-fg">
        {p.text}
      </mark>
    ) : (
      p.text
    ),
  );
}

export default function SearchDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [audience, setAudience] = useState("");
  const [index, setIndex] = useState(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const onOpen = (e) => {
      setQuery(typeof e.detail === "string" ? e.detail : "");
      setOpen(true);
    };
    const onKey = (e) => {
      const typing = /input|textarea|select/i.test(e.target?.tagName) || e.target?.isContentEditable;
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setFailed(false);
    loadIndex().then(setIndex, () => setFailed(true));
    setTimeout(() => inputRef.current?.focus(), 30);
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const { results, approximate, terms } = useMemo(
    () => (index && query.trim() ? searchDocs(index, query, { audience: audience || undefined }) : { results: [], terms: [] }),
    [index, query, audience],
  );

  useEffect(() => setActive(0), [query, audience]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const close = () => setOpen(false);
  const go = (r) => {
    close();
    router.push(`/docs/${r.slug}${r.anchor ? `#${r.anchor}` : ""}`);
  };

  const onKeyDown = (e) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && results[active]) go(results[active]);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 p-3 pt-[8vh] backdrop-blur-sm" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pesquisar na documentação"
        className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-brand-line bg-brand-surface shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-brand-line px-5 py-4">
          <FaSearch className="shrink-0 text-brand-eyebrow" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Descreva o que você quer fazer ou o problema…"
            aria-label="Pesquisar"
            className="w-full bg-transparent text-base outline-none placeholder:text-brand-muted"
          />
          <button onClick={close} aria-label="Fechar busca" className="cursor-pointer rounded-full p-2 text-brand-muted hover:bg-brand-line">
            <FaTimes />
          </button>
        </div>

        <div className="flex gap-2 border-b border-brand-line px-5 py-2.5 text-sm">
          {[["", "Tudo"], ...Object.entries(DOC_AUDIENCES)].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setAudience(k)}
              className={`cursor-pointer rounded-full border px-3 py-1 font-semibold transition ${
                audience === k ? "border-brand-select bg-brand-select text-white" : "border-brand-line text-brand-muted hover:text-brand-fg"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div ref={listRef} className="overflow-y-auto p-2">
          {failed ? (
            <p className="p-6 text-center text-brand-muted">Não foi possível carregar a busca. Verifique sua conexão.</p>
          ) : !query.trim() ? (
            <div className="p-4">
              <p className="brand-eyebrow mb-3">Sugestões</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setQuery(s)}
                    className="cursor-pointer rounded-full border border-brand-line px-3 py-1.5 text-sm hover:border-brand-select"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <p className="mt-5 text-sm text-brand-muted">
                Dica: escreva do seu jeito, como “apagar produto” ou “cliente não consegue pagar”.
              </p>
            </div>
          ) : !index ? (
            <p className="p-6 text-center text-brand-muted">Carregando…</p>
          ) : results.length === 0 ? (
            <div className="p-6 text-center">
              <p className="font-semibold">Nenhum guia encontrado para “{query}”.</p>
              <p className="mt-1 text-sm text-brand-muted">Tente outras palavras ou fale com a gente.</p>
              <Link href="/support" onClick={close} className="cta-button small has-icon mx-auto mt-4 w-fit">
                <FaHeadset /> Falar com o suporte
              </Link>
            </div>
          ) : (
            <>
              {approximate && (
                <p className="px-3 pb-1 pt-2 text-xs text-brand-muted">Nenhum guia tem todas as palavras; estes são os mais próximos.</p>
              )}
              <ul>
                {results.map((r, i) => {
                  const cat = categoryOf(r.category);
                  return (
                    <li key={r.slug}>
                      <button
                        data-i={i}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => go(r)}
                        className={`flex w-full cursor-pointer items-start gap-3 rounded-2xl px-4 py-3 text-left transition ${
                          active === i ? "bg-brand-select/10" : ""
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-brand-eyebrow">
                            {cat?.label || "Guia"}
                            {r.audience === "cliente" && " · Clientes"}
                            {r.plan && r.plan !== "free" && ` · Plano ${DOC_PLANS[r.plan]}`}
                          </p>
                          <p className="font-bold">
                            <Highlighted text={r.title} terms={terms} />
                            {r.heading && <span className="font-normal text-brand-muted"> › {r.heading}</span>}
                          </p>
                          <p className="mt-0.5 line-clamp-2 text-sm text-brand-muted">
                            <Highlighted text={r.snippet} terms={terms} />
                          </p>
                        </div>
                        <FaArrowRight className={`mt-6 shrink-0 text-brand-eyebrow transition ${active === i ? "opacity-100" : "opacity-0"}`} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>

        <div className="hidden items-center gap-4 border-t border-brand-line px-5 py-2.5 text-xs text-brand-muted sm:flex">
          <span>
            <kbd className="docs-ui">↑</kbd> <kbd className="docs-ui">↓</kbd> navegar
          </span>
          <span>
            <kbd className="docs-ui">Enter</kbd> abrir
          </span>
          <span>
            <kbd className="docs-ui">Esc</kbd> fechar
          </span>
        </div>
      </div>
    </div>
  );
}
