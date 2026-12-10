'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { claseCampo } from '@/components/ui/InputText';
import { fechaCorta, rutValido } from '@/utils/formato';
import { ESTADOS } from '@/utils/textos';
import { useCliente } from '@/store/hooks/useCliente.hook';
import { usePanel } from '@/store/hooks/usePanel.hook';
import { useSoporte } from '@/store/hooks/useSoporte.hook';

// Buscador único: un RUT abre la ficha de la persona; un id, nombre o referencia lleva directo al caso
// (si hay un solo resultado se abre; si hay varios, se elige de la lista). Busca en el cliente elegido.
export function Buscador() {
  const router = useRouter();
  const { busqueda, estadoBusqueda, estadoPersona, soporteBuscar, soporteLimpiarBusqueda, soportePersona } = useSoporte();
  const { panelLateral } = usePanel();
  const { actual } = useCliente();
  const [q, setQ] = useState('');
  const caja = useRef<HTMLDivElement>(null);

  // al hacer clic fuera, se cierra la lista de resultados
  useEffect(() => {
    if (!busqueda) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) soporteLimpiarBusqueda(); };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [busqueda, soporteLimpiarBusqueda]);

  const cerrar = () => soporteLimpiarBusqueda();
  const abrir = (tipo: 'validacion' | 'documento', id: string) => { panelLateral({ tipo, id }); cerrar(); setQ(''); };

  const buscar = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = q.trim();
    if (t.length < 2) return;
    if (rutValido(t) && /^[\d.\s-]+[\dkK]$/.test(t)) {
      if (await soportePersona(t)) { cerrar(); setQ(''); router.push('/persona'); }
      return;
    }
    const r = await soporteBuscar(t);
    if (!r) return;
    const total = r.validaciones.length + r.documentos.length;
    if (total === 1) {
      if (r.validaciones.length) abrir('validacion', r.validaciones[0].id);
      else abrir('documento', r.documentos[0].id);
    }
  };

  const cargando = estadoBusqueda.onLoading || estadoPersona.onLoading;
  const fallo = estadoBusqueda.error || estadoPersona.error;
  const vacio = busqueda && !busqueda.validaciones.length && !busqueda.documentos.length;

  return (
    <div ref={caja} className="relative">
      <form onSubmit={buscar} role="search" className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar caso"
          placeholder="Buscar por RUT, nombre, id de validación o documento, o referencia del cliente"
          className={`${claseCampo} flex-1`} />
        <Button type="submit" disabled={cargando || q.trim().length < 2}>{cargando ? 'Buscando…' : 'Buscar'}</Button>
      </form>
      {(busqueda || fallo) && (
        <div className="absolute inset-x-0 top-full z-30 mt-1.5 grid max-h-[60vh] gap-1 overflow-y-auto rounded-xl border border-line-2 bg-surface p-2 shadow-2xl">
          <div className="flex items-center gap-2 px-2 pb-1 text-[12px] text-ink-3">
            <span>{fallo ? 'No se pudo buscar' : vacio ? 'Sin resultados' : `${(busqueda?.validaciones.length || 0) + (busqueda?.documentos.length || 0)} resultados`}{actual ? ` en ${actual}` : ''}</span>
            <Button tamano="sm" variante="ghost" className="ml-auto" onClick={cerrar}>Cerrar</Button>
          </div>
          {fallo && <p className="px-2 text-[13px] text-bad">{fallo}</p>}
          {busqueda?.validaciones.map((v) => (
            <button key={`v${v.id}`} type="button" onClick={() => abrir('validacion', v.id)}
              className="grid grid-cols-[90px_1fr_auto] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-sunken">
              <span className="font-mono text-[11px] uppercase text-ink-3">Validación</span>
              <span className="min-w-0 truncate">{v.nombre || v.rut_mascara || v.id} <span className="text-ink-3">· {v.referencia || v.rut_mascara || ''} · {fechaCorta(v.creado_en)}</span></span>
              <Badge tono={v.estado}>{ESTADOS[v.estado] || v.estado}</Badge>
            </button>
          ))}
          {busqueda?.documentos.map((d) => (
            <button key={`d${d.id}`} type="button" onClick={() => abrir('documento', d.id)}
              className="grid grid-cols-[90px_1fr_auto] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-sunken">
              <span className="font-mono text-[11px] uppercase text-ink-3">Documento</span>
              <span className="min-w-0 truncate">{d.nombre} <span className="text-ink-3">· {d.referencia || ''} · {fechaCorta(d.creado_en)}</span></span>
              <Badge tono={d.estado}>{ESTADOS[d.estado] || d.estado}</Badge>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
