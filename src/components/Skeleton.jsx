// Carregamento fantasma: bloco pulsante que ocupa o lugar do conteúdo enquanto os dados chegam.
// Monte a prévia da tela com vários <Skeleton className="h-4 w-32" /> imitando o layout real.
export default function Skeleton({ className = "", style }) {
  // rounded-lg só como padrão: duas classes rounded-* juntas não têm ordem garantida no CSS
  const rounded = /(^|\s)rounded/.test(className) ? "" : "rounded-lg";
  return <div aria-hidden="true" className={`animate-pulse bg-[var(--translucid)] ${rounded} ${className}`} style={style} />;
}

// Cards empilhados (listas de pedidos, mesas, membros...). Anuncia "Carregando" para leitores de tela.
export function SkeletonList({ count = 3, className = "h-24 rounded-2xl", gap = "space-y-3" }) {
  return (
    <div role="status" aria-label="Carregando" className={gap}>
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={`w-full ${className}`} />
      ))}
    </div>
  );
}

// Tela genérica de aba: título + bloco de destaque + lista
export function SkeletonPage({ className = "" }) {
  return (
    <div role="status" aria-label="Carregando" className={`p-4 space-y-4 ${className}`}>
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-4 w-72 max-w-full" />
      <Skeleton className="h-32 w-full rounded-2xl" />
      <SkeletonList count={3} className="h-20 rounded-2xl" />
    </div>
  );
}
