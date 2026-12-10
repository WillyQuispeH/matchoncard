'use client';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { DataList, Section } from '@/components/ui/Section';
import { fechaLarga } from '@/utils/formato';
import { useTelemetria } from '@/store/hooks/useTelemetria.hook';
import type { IEventoTelemetria } from '@/store/interfaces/telemetria.interface';
import { EVENTOS, MODO, NIVEL, TIPO, duracion, paso } from './textos';

const reloj = (ms: number | null) => {
  if (ms == null) return '—';
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const PORCENTAJES = new Set(['probabilidad', 'cobertura']);

// datos del evento en una línea: «clave: valor · …» (sin el user-agent, que va arriba)
function resumenDatos(e: IEventoTelemetria): string {
  const d = e.datos || {};
  if (e.tipo === 'paso') return `${paso(e.paso)} · estuvo ${duracion(d.ms_en_anterior as number)} en ${paso(d.desde as string)}`;
  if (e.tipo === 'indicacion' || e.tipo === 'aviso_error') return String(d.texto ?? '');
  if (e.tipo === 'sesion_inicio') return [d.tipo, d.modelo, (d.pantalla as number[] | undefined)?.join('×')].filter(Boolean).join(' · ');
  return Object.entries(d)
    .filter(([, v]) => v !== null && v !== undefined && v !== '')
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${PORCENTAJES.has(k) && typeof v === 'number' ? `${Math.round(v * 100)}%` : typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(' · ');
}

const TONO: Record<string, string> = { aviso_error: 'text-bad', error_js: 'text-bad', error_promesa: 'text-bad', envio_ok: 'text-ok', resultado: 'text-ink', paso: 'text-accent' };

export function DetalleSesion({ id, alCerrar }: { id: string; alCerrar: () => void }) {
  const { detalle, estadoDetalle, telemetriaDetalle } = useTelemetria();
  const [conIndicaciones, setConIndicaciones] = useState(false);
  useEffect(() => { void telemetriaDetalle(id); }, [id, telemetriaDetalle]);

  if (estadoDetalle.onError) return <ErrorMessage mensaje={estadoDetalle.error} />;
  if (!detalle || detalle.sesion.id !== id) return <p className="text-ink-2">Cargando…</p>;
  const { sesion: s, eventos } = detalle, d = (s.dispositivo || {}) as Record<string, unknown>;
  const visibles = eventos.filter((e) => conIndicaciones || e.tipo !== 'indicacion');
  const red = d.red as { tipo?: string; mbps?: number } | null;

  return (
    <>
      <div className="flex items-start gap-3">
        <div>
          <span className="font-mono text-xs text-ink-3">{s.id}</span>
          <h2 className="mt-1 text-[26px]">{[TIPO[s.tipo_dispositivo || ''] || 'Dispositivo', s.modelo].filter(Boolean).join(' · ')}</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge tono="">{MODO[s.modo] || s.modo}</Badge>
            {s.resultado ? <Badge tono={s.resultado}>{NIVEL[s.resultado]}</Badge> : <Badge tono={s.abandonada ? 'bad' : ''}>{s.abandonada ? 'Abandonó' : 'Sin resultado'}</Badge>}
            {s.enviada && <Badge tono="ok">Evidencia enviada</Badge>}
          </div>
        </div>
        <Button variante="ghost" className="ml-auto" aria-label="Cerrar" onClick={alCerrar}>✕</Button>
      </div>

      <Section titulo="Sesión">
        <DataList items={[
          ['Inicio', fechaLarga(s.iniciada_en)],
          ['Última actividad', fechaLarga(s.ultima_en)],
          ['Duración', duracion(new Date(s.ultima_en).getTime() - new Date(s.iniciada_en).getTime())],
          ['Último paso', paso(s.ultimo_paso)],
          ['Validación', s.validacion_id || '—', true],
          ['Sesiones de este navegador', s.sesiones_visitante ? String(s.sesiones_visitante) : '—'],
          ['Errores', String(s.errores)],
        ]} />
      </Section>

      <Section titulo="Dispositivo">
        <DataList items={[
          ['Sistema', s.so || '—'],
          ['Navegador', s.navegador || '—'],
          ['Modelo', s.modelo || '—'],
          ['Pantalla', Array.isArray(d.pantalla) ? `${(d.pantalla as number[]).join(' × ')} · ${d.dpr ?? '?'}x` : '—'],
          ['Memoria / núcleos', `${d.memoria_gb ?? '?'} GB · ${d.nucleos ?? '?'} núcleos`],
          ['Red', red ? `${red.tipo}${red.mbps != null ? ` · ${red.mbps} Mbps` : ''}` : '—'],
          ['Llegó desde', (d.origen as string) || '—'],
          ['User-agent', String(d.ua || '—'), true],
        ]} />
      </Section>

      <Section titulo={`Línea de tiempo (${eventos.length} eventos)`}>
        <label className="flex items-center gap-2 text-[13px] text-ink-2">
          <input type="checkbox" checked={conIndicaciones} onChange={(e) => setConIndicaciones(e.target.checked)} />
          Mostrar las indicaciones en pantalla ({eventos.filter((e) => e.tipo === 'indicacion').length})
        </label>
        <ol className="m-0 grid list-none gap-1 p-0 text-[13px]">
          {visibles.map((e) => (
            <li key={e.id} className="grid grid-cols-[52px_170px_1fr] gap-2.5 border-b border-line/60 py-1.5 last:border-b-0 max-[700px]:grid-cols-[52px_1fr]">
              <span className="font-mono text-ink-3">{reloj(e.t_ms)}</span>
              <span className={`font-medium ${TONO[e.tipo] || 'text-ink-2'}`}>{EVENTOS[e.tipo] || e.tipo}</span>
              <span className={`break-words text-ink-2 max-[700px]:col-start-2 ${e.tipo === 'indicacion' ? 'italic text-ink-3' : ''}`}>{resumenDatos(e)}</span>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}
