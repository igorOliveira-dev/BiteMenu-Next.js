import Link from "next/link";
import { FaArrowRight, FaHeadset } from "react-icons/fa";
import { getDocs } from "@/lib/docs";
import { DOC_CATEGORIES, DOC_PLANS } from "@/content/docs/categories";
import { CategoryIcon } from "./icons";
import { SearchButton } from "./SearchDialog";

export const revalidate = 3600;

export const metadata = {
  title: "Documentação e central de ajuda | Bite Menu",
  description:
    "Guias passo a passo do Bite Menu para estabelecimentos e clientes: criar o cardápio, cadastrar itens, receber pedidos, configurar entrega, planos e mais.",
  alternates: { canonical: "https://www.bitemenu.com.br/docs" },
  openGraph: {
    title: "Documentação - Bite Menu",
    description: "Guias passo a passo para usar o Bite Menu.",
    url: "https://www.bitemenu.com.br/docs",
    siteName: "Bite Menu",
    type: "website",
  },
};

// Atalhos da página inicial; guias que não existirem mais são ignorados
const POPULAR = ["criar-item", "configuracoes-basicas", "entrega-e-taxas", "horarios", "pedidos", "compartilhar-cardapio"];

function CategoryCard({ cat, docs }) {
  return (
    <section className="brand-card flex flex-col p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-select/10 text-brand-eyebrow">
          <CategoryIcon name={cat.icon} size={18} />
        </span>
        <div>
          <h2 className="brand-card-title">{cat.label}</h2>
          <p className="text-sm text-brand-muted">{cat.description}</p>
        </div>
      </div>
      <ul className="divide-y divide-brand-line">
        {docs.map((d) => (
          <li key={d.slug}>
            <Link href={`/docs/${d.slug}`} className="group flex items-center gap-2 py-2.5 text-[0.95rem]">
              <span className="flex-1 group-hover:text-brand-eyebrow">{d.title}</span>
              {d.plan && d.plan !== "free" && (
                <span className="rounded-full border border-brand-line px-2 py-0.5 text-[11px] font-semibold text-brand-muted">
                  {DOC_PLANS[d.plan]}
                </span>
              )}
              <FaArrowRight size={11} className="text-brand-eyebrow opacity-0 transition group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function DocsHome() {
  const docs = await getDocs();
  const byCat = (key) => docs.filter((d) => d.category === key);
  const popular = POPULAR.map((s) => docs.find((d) => d.slug === s)).filter(Boolean);
  const cats = (audience) => DOC_CATEGORIES.filter((c) => c.audience === audience && byCat(c.key).length);

  return (
    <div className="mx-auto max-w-5xl">
      <section className="relative overflow-hidden rounded-card bg-brand-gradient px-6 py-12 text-white sm:px-12 sm:py-16">
        <p className="text-[0.8125rem] font-bold uppercase tracking-[0.14em] text-white/80">Central de ajuda</p>
        <h1 className="brand-display mt-3 max-w-2xl">Como podemos ajudar?</h1>
        <p className="mt-3 max-w-xl text-white/85 sm:text-lg">
          Guias passo a passo, com imagens, para tudo o que você faz no Bite Menu: do primeiro item ao relatório de vendas.
        </p>
        <div className="mt-8 max-w-2xl text-brand-fg">
          <SearchButton />
        </div>
        {popular.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-white/75">Mais acessados:</span>
            {popular.map((d) => (
              <Link
                key={d.slug}
                href={`/docs/${d.slug}`}
                className="rounded-full border border-white/35 px-3 py-1 font-semibold transition hover:bg-white/15"
              >
                {d.title}
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="mt-14">
        <p className="brand-eyebrow">Para estabelecimentos</p>
        <h2 className="brand-title mt-2 text-[clamp(1.6rem,1.3rem+1.2vw,2.25rem)]">Guias para quem vende</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {cats("estabelecimento").map((c) => (
            <CategoryCard key={c.key} cat={c} docs={byCat(c.key)} />
          ))}
        </div>
      </div>

      <div className="mt-14">
        <p className="brand-eyebrow">Para clientes</p>
        <h2 className="brand-title mt-2 text-[clamp(1.6rem,1.3rem+1.2vw,2.25rem)]">Guias para quem pede</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {cats("cliente").map((c) => (
            <CategoryCard key={c.key} cat={c} docs={byCat(c.key)} />
          ))}
        </div>
      </div>

      <section className="brand-card mt-14 flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-bite text-white">
          <FaHeadset size={20} />
        </span>
        <div className="flex-1">
          <h2 className="brand-card-title">Não encontrou o que procurava?</h2>
          <p className="text-brand-muted">Nossa equipe responde pelo suporte. Conte o que aconteceu e a gente ajuda.</p>
        </div>
        <Link href="/support" className="cta-button has-icon">
          Falar com o suporte <FaArrowRight />
        </Link>
      </section>
    </div>
  );
}
