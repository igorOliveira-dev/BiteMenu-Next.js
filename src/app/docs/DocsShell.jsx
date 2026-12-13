"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { FaBars, FaSearch, FaTimes, FaHeadset } from "react-icons/fa";
import BrandLogo from "@/components/BrandLogo";
import ThemeToggle from "@/components/ThemeToggle";
import SearchDialog, { openDocsSearch } from "./SearchDialog";
import { CategoryIcon } from "./icons";
import { DOC_CATEGORIES, DOC_AUDIENCES } from "@/content/docs/categories";

function Sidebar({ nav, current, audience, setAudience, onNavigate }) {
  return (
    <nav aria-label="Guias" className="flex flex-col gap-5 pb-8">
      <div className="flex gap-1 rounded-full border border-brand-line p-1 text-[13px]">
        {Object.entries(DOC_AUDIENCES).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setAudience(k)}
            aria-pressed={audience === k}
            className={`flex-auto cursor-pointer rounded-full px-2 py-1.5 font-semibold transition ${
              audience === k ? "bg-brand-select text-white" : "text-brand-muted hover:text-brand-fg"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {DOC_CATEGORIES.filter((c) => c.audience === audience).map((cat) => {
        const items = nav.filter((d) => d.category === cat.key);
        if (!items.length) return null;
        return (
          <div key={cat.key}>
            <p className="mb-1.5 flex items-center gap-2 px-3 text-xs font-bold uppercase tracking-wider text-brand-eyebrow">
              <CategoryIcon name={cat.icon} size={12} />
              {cat.label}
            </p>
            <ul>
              {items.map((d) => {
                const active = d.slug === current;
                return (
                  <li key={d.slug}>
                    <Link
                      href={`/docs/${d.slug}`}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-xl px-3 py-1.5 text-[0.92rem] leading-snug transition ${
                        active ? "bg-brand-select/10 font-semibold text-brand-fg" : "text-brand-muted hover:bg-brand-line/50 hover:text-brand-fg"
                      }`}
                    >
                      {d.title}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}

      <Link
        href="/support"
        onClick={onNavigate}
        className="flex items-center gap-2 rounded-2xl border border-brand-line px-3 py-2.5 text-sm text-brand-muted hover:text-brand-fg"
      >
        <FaHeadset className="text-brand-eyebrow" /> Não achou? Fale com o suporte
      </Link>
    </nav>
  );
}

export default function DocsShell({ nav, children }) {
  const pathname = usePathname();
  const current = pathname.split("/")[2] || "";
  const currentDoc = nav.find((d) => d.slug === current);
  const [audience, setAudience] = useState(currentDoc?.audience || "estabelecimento");
  const [menuOpen, setMenuOpen] = useState(false);

  // ao abrir um guia de cliente pelo link ou pela busca, o menu mostra os guias de cliente
  useEffect(() => {
    if (currentDoc) setAudience(currentDoc.audience);
  }, [currentDoc?.slug]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  const sidebar = (
    <Sidebar nav={nav} current={current} audience={audience} setAudience={setAudience} onNavigate={() => setMenuOpen(false)} />
  );

  return (
    <div className="brand-scope min-h-dvh">
      <header className="fixed inset-x-0 top-0 z-30 px-2 pt-3">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 rounded-full border border-brand-line bg-brand-surface/85 py-1.5 pl-4 pr-1.5 backdrop-blur-2xl">
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden xs:block">
              <BrandLogo href="/docs" />
            </div>
            <div className="xs:hidden">
              <BrandLogo href="/docs" showName={false} />
            </div>
            <Link href="/docs" className="hidden border-l border-brand-line pl-2 text-sm font-semibold text-brand-muted sm:block">
              Documentação
            </Link>
          </div>

          <button
            onClick={() => openDocsSearch()}
            className="mx-auto hidden w-full max-w-md cursor-pointer items-center gap-3 rounded-full border border-brand-line bg-brand-bg px-4 py-2 text-sm text-brand-muted transition hover:border-brand-select md:flex"
          >
            <FaSearch className="text-brand-eyebrow" />
            Pesquisar na documentação…
            <kbd className="docs-ui ml-auto text-xs">Ctrl K</kbd>
          </button>

          <div className="ml-auto flex items-center md:ml-0">
            <button
              onClick={() => openDocsSearch()}
              aria-label="Pesquisar na documentação"
              className="cursor-pointer rounded-full p-2.5 hover:bg-brand-line md:hidden"
            >
              <FaSearch size={18} />
            </button>
            <Link className="cta-button small hidden whitespace-nowrap sm:block" href="/">
              Criar cardápio
            </Link>
            <div className="hidden lg:block">
              <ThemeToggle />
            </div>
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menu de guias"
              className="cursor-pointer rounded-full p-2.5 hover:bg-brand-line lg:hidden"
            >
              <FaBars size={18} />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1400px] gap-8 px-3 pt-24 sm:px-5">
        <aside className="sticky top-24 hidden h-[calc(100dvh-7rem)] w-64 shrink-0 overflow-y-auto pr-1 scrollbar-none lg:block">{sidebar}</aside>
        <main className="min-w-0 flex-1 pb-20">{children}</main>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden" onClick={() => setMenuOpen(false)}>
          <div
            className="absolute inset-y-0 right-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-brand-bg p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="font-bold">Guias</span>
              <div className="flex items-center">
                <ThemeToggle />
                <button onClick={() => setMenuOpen(false)} aria-label="Fechar menu" className="cursor-pointer rounded-full p-2 hover:bg-brand-line">
                  <FaTimes size={18} />
                </button>
              </div>
            </div>
            {sidebar}
          </div>
        </div>
      )}

      <SearchDialog />
    </div>
  );
}
