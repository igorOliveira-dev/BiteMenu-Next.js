import Skeleton from "@/components/Skeleton";

// Prévia do painel (mesmo esqueleto do Dashboard.jsx: sidebar + cardápio) enquanto auth/menu carregam
export default function DashboardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Carregando painel"
      className="flex w-[100dvw] pt-[85px] lg:items-start lg:h-[calc(100dvh-110px)] lg:flex-row flex-col-reverse"
    >
      {/* sidebar: coluna no desktop, barra inferior no mobile */}
      <div className="max-lg:fixed max-lg:z-[60] max-lg:bottom-2 max-lg:inset-x-2 max-lg:rounded-2xl max-lg:bg-brand-surface/70 lg:m-2 lg:rounded-2xl lg:bg-brand-surface border border-brand-line lg:w-60 lg:h-[calc(100dvh-110px)] flex lg:flex-col gap-1 p-2 shrink-0">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`flex-1 lg:flex-none flex items-center justify-center lg:justify-start gap-3 py-4 lg:py-3 lg:px-3 ${i > 3 ? "max-lg:hidden" : ""}`}>
            <Skeleton className="h-5 w-5 rounded-md shrink-0" />
            <Skeleton className="hidden lg:block h-4 w-28" />
          </div>
        ))}
      </div>

      {/* conteúdo: banner, logo/título e itens do cardápio */}
      <div className="w-full lg:flex-1 lg:min-w-0 px-2 lg:m-2 lg:max-w-[calc(100%-30dvw+16px)] space-y-4">
        <Skeleton className="w-full aspect-[2/1] md:aspect-[4/1] rounded-xl" />
        <div className="flex items-center gap-4 px-4">
          <Skeleton className="w-20 h-20 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        </div>
        <MenuItemsSkeleton />
      </div>
    </div>
  );
}

// categorias + itens (também usado pelo MenuItems, sobre a cor de fundo do cardápio)
export function MenuItemsSkeleton({ color }) {
  const s = color ? { backgroundColor: color } : undefined;
  return (
    <div role="status" aria-label="Carregando categorias" className="p-4 space-y-6">
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-24 rounded-full shrink-0" style={s} />
        ))}
      </div>
      {Array.from({ length: 2 }, (_, c) => (
        <div key={c} className="space-y-3">
          <Skeleton className="h-6 w-40" style={s} />
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg p-3" style={s ?? { backgroundColor: "var(--low-translucid)" }}>
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" style={s} />
                <Skeleton className="h-3 w-5/6" style={s} />
                <Skeleton className="h-4 w-16" style={s} />
              </div>
              <Skeleton className="w-20 h-20 rounded-md shrink-0" style={s} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
