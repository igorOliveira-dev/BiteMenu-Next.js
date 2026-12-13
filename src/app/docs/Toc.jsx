"use client";

import { useEffect, useState } from "react";

// Sumário do guia: marca a seção que está na tela
export default function Toc({ items }) {
  const [active, setActive] = useState(items[0]?.id);

  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter(Boolean);
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -65% 0px" },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [items]);

  if (items.length < 2) return null;
  return (
    <nav aria-label="Nesta página">
      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-eyebrow">Nesta página</p>
      <ul className="border-l border-brand-line">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              className={`-ml-px block border-l-2 py-1 pl-3 text-sm leading-snug transition ${
                active === i.id ? "border-brand-select font-semibold text-brand-fg" : "border-transparent text-brand-muted hover:text-brand-fg"
              }`}
            >
              {i.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
