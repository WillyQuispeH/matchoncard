'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { Badge } from '@/components/ui/Badge';
import { DataList, Section } from '@/components/ui/Section';
import { fechaCorta } from '@/utils/formato';
import { ETAPAS, armarRecorrido, dispositivoDe, duracionTexto, nombreEtapa, problemasDeCaptura } from '@/utils/soporte';
import { useSoporte } from '@/store/hooks/useSoporte.hook';
import type { IValidacionDetalle } from '@/store/interfaces/validacion.interface';
import { NIVEL, TIPO, paso } from '../Telemetria/textos';

// Dónde quedó la persona: etapas a las que llegó (auditoría + pasos en el teléfono), cuánto tardó, con qué equipo
// y los problemas de captura que tuvo (cámara bloqueada, navegador sin cámara, conexión, link vencido…)
export function Recorrido({ v }: { v: IValidacionDetalle }) {
  const { recorrido, soporteRecorrido } = useSoporte();
  const id = v.validacion_id;
  useEffect(() => { void soporteRecorrido(id); }, [id, v.estado, soporteRecorrido]);

  const sesiones = recorrido?.id === id ? recorrido.sesiones : [];
  const r = armarRecorrido(v, sesiones);
  const problemas = problemasDeCaptura(sesiones);   // también los del intento anterior: suelen repetirse
  const vigentes = sesiones.filter((s) => !r.link_nuevo || s.ultima_en >= r.link_nuevo);
  const ultima = vigentes[vigentes.length - 1];
  const iHasta = ETAPAS.findIndex(([k]) => k === r.hasta);

  return (
    <Section titulo={r.terminada ? 'Recorrido de la persona' : `Dónde quedó: ${nombreEtapa(r.hasta)}`}>
      <ol className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {ETAPAS.map(([k, t], i) => {
          const llego = !!r.cuando[k] || i <= iHasta;
          const actual = !r.terminada && k === r.hasta;
          return (
            <li key={k} title={r.cuando[k] ? fechaCorta(r.cuando[k]!) : undefined}
              className={`rounded-full px-2.5 py-1 text-[12px] ${actual ? 'bg-warn/15 font-semibold text-warn' : llego ? 'bg-ok/10 text-ok' : 'bg-sunken text-ink-3'}`}>
              {llego && !actual ? '✓ ' : actual ? '● ' : ''}{t}
            </li>
          );
        })}
      </ol>
      <DataList items={[
        ['Abrió el link', r.aperturas ? `${r.aperturas} ${r.aperturas === 1 ? 'vez' : 'veces'}${r.cuando.abrio ? ` · la primera ${fechaCorta(r.cuando.abrio)}` : ''}` : 'Todavía no'],
        ['Tiempo en el teléfono', duracionTexto(r.duracion_ms)],
        ['Dispositivo', dispositivoDe(ultima) || '—'],
        ...(ultima && !r.terminada ? [['Último paso en pantalla', `${paso(ultima.ultimo_paso)} · ${fechaCorta(ultima.ultima_en)}`] as [string, string]] : []),
      ]} />

      {problemas.length > 0 && (
        <div className="grid gap-2">
          <h4 className="text-[14px] font-semibold">Problemas que tuvo</h4>
          {problemas.map((p) => (
            <div key={p.titulo} className={`grid gap-1 rounded-xl border p-3 text-[13px] ${p.grave ? 'border-bad/40' : 'border-line'}`}>
              <div className="flex flex-wrap items-center gap-2">
                <b className={p.grave ? 'text-bad' : 'text-warn'}>{p.titulo}</b>
                {p.en && <span className="ml-auto font-mono text-ink-3">{fechaCorta(p.en)}</span>}
              </div>
              <span className="text-ink-2">{p.consejo}</span>
              {p.detalle && <span className="text-ink-3">En pantalla: “{p.detalle}”</span>}
            </div>
          ))}
        </div>
      )}
      {r.link_nuevo && <p className="text-[13px] text-ink-3">Se generó un link nuevo el {fechaCorta(r.link_nuevo)}: las etapas cuentan desde ahí. Los problemas y sesiones de abajo pueden ser del intento anterior.</p>}
      {r.aperturas === 0 && <p className="text-[13px] text-ink-3">La persona aún no abre {r.link_nuevo ? 'el link nuevo' : 'el link'}.</p>}

      {sesiones.length > 0 && (
        <div className="grid gap-1 text-[13px]">
          <span className="text-ink-3">Sesiones en el teléfono (ver detalle en Telemetría):</span>
          {sesiones.map((s) => (
            <Link key={s.id} href={`/telemetria?sesion=${s.id}`} className="grid grid-cols-[118px_1fr_auto] items-center gap-2.5 rounded-lg px-1 py-1 text-ink no-underline hover:bg-sunken">
              <span className="font-mono text-ink-3">{fechaCorta(s.iniciada_en)}</span>
              <span>{[TIPO[s.tipo_dispositivo || ''], s.modelo, s.so].filter(Boolean).join(' · ') || 'Dispositivo'} <span className="text-ink-3">· llegó a {paso(s.ultimo_paso)}</span></span>
              {s.resultado ? <Badge tono={s.resultado}>{NIVEL[s.resultado]}</Badge> : <Badge tono={s.enviada ? 'ok' : ''}>{s.enviada ? 'Enviada' : 'Sin resultado'}</Badge>}
            </Link>
          ))}
        </div>
      )}
    </Section>
  );
}
