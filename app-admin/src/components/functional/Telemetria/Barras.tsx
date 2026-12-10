import type { ReactNode } from 'react';

export interface FilaBarra { clave: string; etiqueta: string; valor: number; detalle?: ReactNode; ayuda?: string }

// Barras horizontales de una sola serie (embudo, abandonos). Cada fila lleva su número escrito:
// el color no carga información, solo el largo.
export function Barras({ filas, maximo, vacio }: { filas: FilaBarra[]; maximo?: number; vacio: string }) {
  const max = maximo || Math.max(1, ...filas.map((f) => f.valor));
  if (!filas.length) return <p className="text-sm text-ink-3">{vacio}</p>;
  return (
    <div className="grid gap-1.5" role="list">
      {filas.map((f) => (
        <div key={f.clave} role="listitem" title={f.ayuda}
          className="grid grid-cols-[180px_1fr_auto] items-center gap-3 rounded-lg px-1 py-1 text-sm hover:bg-sunken max-[700px]:grid-cols-[1fr_auto]">
          <span className="truncate text-ink-2 max-[700px]:col-span-2">{f.etiqueta}</span>
          <div className="h-3.5 overflow-hidden rounded-r bg-sunken">
            <div className="h-full rounded-r bg-accent" style={{ width: `${Math.max(f.valor ? 1 : 0, (f.valor / max) * 100)}%` }} />
          </div>
          <span className="min-w-[150px] text-right font-mono text-[13px] tabular text-ink">{f.detalle ?? f.valor}</span>
        </div>
      ))}
    </div>
  );
}
