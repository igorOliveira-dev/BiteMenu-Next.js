import Link from "next/link";
import { FaLightbulb, FaExclamationTriangle, FaCrown, FaInfoCircle, FaLink } from "react-icons/fa";
import { parseBlocks } from "@/lib/docsMarkdown";

// Sem hooks: usado no /docs (servidor) e na prévia do editor em /admin/docs (cliente).

const INLINE_RE = /(\*\*[^*]+\*\*|\[\[[^\]]+\]\]|\[[^\]]+\]\([^)\s]+\))/g;

function Inline({ text }) {
  return String(text)
    .split(INLINE_RE)
    .filter(Boolean)
    .map((part, i) => {
      if (part.startsWith("**")) return <strong key={i} className="font-semibold text-brand-fg">{part.slice(2, -2)}</strong>;
      if (part.startsWith("[[")) return <span key={i} className="docs-ui">{part.slice(2, -2)}</span>;
      const m = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (m) {
        const external = /^https?:/.test(m[2]);
        return external ? (
          <a key={i} href={m[2]} target="_blank" rel="noopener noreferrer" className="docs-link">
            {m[1]}
          </a>
        ) : (
          <Link key={i} href={m[2]} className="docs-link">
            {m[1]}
          </Link>
        );
      }
      return part;
    });
}

const CALLOUTS = {
  dica: { label: "Dica", Icon: FaLightbulb, cls: "border-st-done/40 bg-st-done/8", icon: "text-st-done" },
  atencao: { label: "Atenção", Icon: FaExclamationTriangle, cls: "border-st-wait/40 bg-st-wait/8", icon: "text-st-wait" },
  plano: { label: "Plano", Icon: FaCrown, cls: "border-brand-select/40 bg-brand-select/8", icon: "text-brand-eyebrow" },
  info: { label: "Bom saber", Icon: FaInfoCircle, cls: "border-info/40 bg-info/8", icon: "text-info" },
};

// images: lista de /docs-img que existem; quando passada, esconde print que ainda não foi capturado
export default function Markdown({ body, images }) {
  return (
    <div className="docs-content">
      {parseBlocks(body).map((b, i) => {
        if (b.type === "h2")
          return (
            <h2 key={i} id={b.id} className="group scroll-mt-28">
              <a href={`#${b.id}`} className="flex items-center gap-2">
                <Inline text={b.text} />
                <FaLink aria-hidden="true" size={13} className="opacity-0 transition group-hover:opacity-40" />
              </a>
            </h2>
          );
        if (b.type === "h3")
          return (
            <h3 key={i} id={b.id} className="scroll-mt-28">
              <Inline text={b.text} />
            </h3>
          );
        if (b.type === "p")
          return (
            <p key={i}>
              <Inline text={b.text} />
            </p>
          );
        if (b.type === "ul")
          return (
            <ul key={i}>
              {b.items.map((t, j) => (
                <li key={j}>
                  <Inline text={t} />
                </li>
              ))}
            </ul>
          );
        if (b.type === "ol")
          return (
            <ol key={i} className="docs-steps">
              {b.items.map((t, j) => (
                <li key={j}>
                  <span className="docs-step-n" aria-hidden="true">
                    {b.start + j}
                  </span>
                  <div>
                    <Inline text={t} />
                  </div>
                </li>
              ))}
            </ol>
          );
        if (b.type === "img") {
          if (images && b.src.startsWith("/docs-img/") && !images.includes(b.src)) return null;
          return (
            <figure key={i} className={b.mobile ? "docs-figure mobile" : "docs-figure"}>
              <a href={b.src} target="_blank" rel="noopener noreferrer" title="Abrir imagem em tamanho real">
                {/* eslint-disable-next-line @next/next/no-img-element -- imagens também vêm do Storage, enviadas pelo admin */}
                <img src={b.src} alt={b.alt} loading="lazy" />
              </a>
              {b.alt && <figcaption>{b.alt}</figcaption>}
            </figure>
          );
        }
        if (b.type === "callout") {
          const c = CALLOUTS[b.kind] || CALLOUTS.info;
          return (
            <aside key={i} className={`docs-callout ${c.cls}`}>
              <c.Icon className={`mt-1 shrink-0 ${c.icon}`} size={15} aria-hidden="true" />
              <div>
                <p className="mb-1 text-sm font-bold">{c.label}</p>
                {b.lines.filter(Boolean).map((l, j) => (
                  <p key={j}>
                    <Inline text={l} />
                  </p>
                ))}
              </div>
            </aside>
          );
        }
        return null;
      })}
    </div>
  );
}
