import Link from "next/link";
import { notFound } from "next/navigation";
import { FaArrowLeft, FaArrowRight, FaChevronRight, FaCrown, FaHeadset } from "react-icons/fa";
import { getDocs } from "@/lib/docs";
import { headingsOf } from "@/lib/docsMarkdown";
import { docsImages } from "@/lib/docsSources";
import { categoryOf, DOC_AUDIENCES, DOC_PLANS } from "@/content/docs/categories";
import Markdown from "../Markdown";
import Toc from "../Toc";

export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getDocs()).map((d) => ({ slug: d.slug }));
}

const findDoc = async (slug) => {
  const docs = await getDocs();
  return { docs, doc: docs.find((d) => d.slug === slug) };
};

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { doc } = await findDoc(slug);
  if (!doc) return {};
  const url = `https://www.bitemenu.com.br/docs/${doc.slug}`;
  return {
    title: doc.seoTitle || `${doc.title} | Documentação Bite Menu`,
    description: doc.summary,
    alternates: { canonical: url },
    openGraph: { title: `${doc.title} - Bite Menu`, description: doc.summary, url, siteName: "Bite Menu", type: "article" },
  };
}

export default async function DocPage({ params }) {
  const { slug } = await params;
  const { docs, doc } = await findDoc(slug);
  if (!doc) notFound();
  // sem a pasta (ex.: servidor sem public/) não filtra; com ela, esconde print ainda não capturado
  const images = docsImages();

  const cat = categoryOf(doc.category);
  const toc = headingsOf(doc.body);
  const sameAudience = docs.filter((d) => d.audience === doc.audience);
  const i = sameAudience.findIndex((d) => d.slug === doc.slug);
  const prev = sameAudience[i - 1];
  const next = sameAudience[i + 1];
  const related = docs.filter((d) => d.category === doc.category && d.slug !== doc.slug).slice(0, 4);

  return (
    <div className="flex gap-10">
      <article className="min-w-0 max-w-3xl flex-1">
        <nav aria-label="Você está em" className="mb-5 flex flex-wrap items-center gap-1.5 text-sm text-brand-muted">
          <Link href="/docs" className="hover:text-brand-fg">
            Documentação
          </Link>
          <FaChevronRight size={9} />
          <span>{DOC_AUDIENCES[doc.audience]}</span>
          {cat && (
            <>
              <FaChevronRight size={9} />
              <span>{cat.label}</span>
            </>
          )}
        </nav>

        <h1 className="brand-title">{doc.title}</h1>
        {doc.summary && <p className="mt-3 text-lg text-brand-muted">{doc.summary}</p>}

        {doc.plan && doc.plan !== "free" && (
          <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-brand-select/40 bg-brand-select/8 px-3 py-1 text-sm font-semibold">
            <FaCrown className="text-brand-eyebrow" />
            Disponível a partir do plano {DOC_PLANS[doc.plan]}
            <Link href="/pricing" className="docs-link font-normal">
              ver planos
            </Link>
          </p>
        )}

        <div className="mt-8 border-t border-brand-line pt-8">
          <Markdown body={doc.body} images={images.length ? images : undefined} />
        </div>

        {(prev || next) && (
          <div className="mt-14 grid gap-3 sm:grid-cols-2">
            {prev ? (
              <Link href={`/docs/${prev.slug}`} className="brand-card group p-5 transition hover:border-brand-select">
                <span className="flex items-center gap-2 text-xs font-semibold text-brand-muted">
                  <FaArrowLeft size={10} /> Anterior
                </span>
                <span className="mt-1 block font-bold group-hover:text-brand-eyebrow">{prev.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`/docs/${next.slug}`} className="brand-card group p-5 text-right transition hover:border-brand-select">
                <span className="flex items-center justify-end gap-2 text-xs font-semibold text-brand-muted">
                  Próximo <FaArrowRight size={10} />
                </span>
                <span className="mt-1 block font-bold group-hover:text-brand-eyebrow">{next.title}</span>
              </Link>
            )}
          </div>
        )}

        <div className="brand-card mt-6 flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
          <FaHeadset className="text-brand-eyebrow" size={20} />
          <p className="flex-1 text-sm text-brand-muted">Ficou alguma dúvida ou algo está diferente na sua tela? Conte para a gente.</p>
          <Link href="/support" className="brand-line-button w-fit text-sm">
            Falar com o suporte
          </Link>
        </div>
      </article>

      <aside className="sticky top-24 hidden h-fit w-56 shrink-0 xl:block">
        <Toc items={toc} />
        {related.length > 0 && (
          <div className="mt-8">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-brand-eyebrow">Guias relacionados</p>
            <ul className="space-y-1.5">
              {related.map((d) => (
                <li key={d.slug}>
                  <Link href={`/docs/${d.slug}`} className="text-sm text-brand-muted hover:text-brand-fg">
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
