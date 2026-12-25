import Link from "next/link";
import { notFound } from "next/navigation";
import { GUIAS } from "@/content/guias";
import Markdown from "@/app/docs/Markdown";
import BrandLogo from "@/components/BrandLogo";
import ThemeToggle from "@/components/ThemeToggle";

const BASE_URL = "https://www.bitemenu.com.br";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIAS.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const guia = GUIAS.find((g) => g.slug === slug);
  if (!guia) return {};
  const title = `${guia.title} | Bite Menu`;
  const url = `${BASE_URL}/guias/${guia.slug}`;
  return {
    title,
    description: guia.summary,
    alternates: { canonical: url },
    openGraph: { title, description: guia.summary, url, siteName: "Bite Menu", type: "article" },
  };
}

export default async function GuiaPage({ params }) {
  const { slug } = await params;
  const guia = GUIAS.find((g) => g.slug === slug);
  if (!guia) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guia.title,
    description: guia.summary,
    dateModified: guia.updated,
    inLanguage: "pt-BR",
    mainEntityOfPage: `${BASE_URL}/guias/${guia.slug}`,
    author: { "@type": "Organization", name: "Bite Menu", url: BASE_URL },
    publisher: { "@type": "Organization", name: "Bite Menu", url: BASE_URL },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="fixed top-0 inset-x-0 flex items-center justify-between m-2 my-3 bg-brand-surface/85 border border-brand-line rounded-full pl-4 pr-1.5 py-1.5 z-10 backdrop-blur-2xl">
        <BrandLogo />
        <ThemeToggle />
      </header>

      <main className="mx-auto max-w-3xl px-4 pb-20 pt-28">
        <article>
          <h1 className="brand-title">{guia.title}</h1>
          <p className="mt-3 text-lg text-brand-muted">{guia.summary}</p>
          <p className="mt-3 text-sm text-brand-muted">Atualizado em {guia.updated.split("-").reverse().join("/")}</p>
          <div className="mt-8 border-t border-brand-line pt-8">
            <Markdown body={guia.body} />
          </div>
        </article>

        <div className="brand-card mt-12 flex flex-col items-center gap-4 p-6 text-center">
          <p className="text-xl font-bold">Crie seu cardápio digital agora</p>
          <p className="text-sm text-brand-muted">Grátis para sempre no plano Free, sem cartão de crédito.</p>
          <Link href="/register" className="cta-button">
            Criar cardápio grátis
          </Link>
        </div>

        <nav aria-label="Outros guias" className="mt-10">
          <p className="mb-2 font-bold">Leia também</p>
          <ul className="space-y-2">
            {GUIAS.filter((g) => g.slug !== guia.slug).map((g) => (
              <li key={g.slug}>
                <Link href={`/guias/${g.slug}`} className="docs-link">
                  {g.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </main>
    </>
  );
}
