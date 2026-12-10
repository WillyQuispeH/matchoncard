'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Section } from '@/components/ui/Section';
import { fechaCorta } from '@/utils/formato';
import { useTelemetria } from '@/store/hooks/useTelemetria.hook';
import { NIVEL, TIPO, paso } from './textos';

// En el detalle de una validación: las veces que se abrió su link y hasta dónde llegó cada una
export function TelemetriaDeValidacion({ id }: { id: string }) {
  const { deValidacion, telemetriaDeValidacion } = useTelemetria();
  useEffect(() => { void telemetriaDeValidacion(id); }, [id, telemetriaDeValidacion]);
  if (!deValidacion || deValidacion.id !== id || !deValidacion.filas.length) return null;
  return (
    <Section titulo={`Pasos en el teléfono (${deValidacion.filas.length} ${deValidacion.filas.length === 1 ? 'sesión' : 'sesiones'})`}>
      <div className="grid gap-2 text-[13px]">
        {deValidacion.filas.map((s) => (
          <Link key={s.id} href={`/telemetria?sesion=${s.id}`} className="grid grid-cols-[118px_1fr_auto] items-center gap-2.5 rounded-lg px-1 py-1 text-ink no-underline hover:bg-sunken">
            <span className="font-mono text-ink-3">{fechaCorta(s.iniciada_en)}</span>
            <span>{[TIPO[s.tipo_dispositivo || ''], s.modelo, s.so].filter(Boolean).join(' · ') || 'Dispositivo'} <span className="text-ink-3">· llegó a {paso(s.ultimo_paso)}</span></span>
            {s.resultado ? <Badge tono={s.resultado}>{NIVEL[s.resultado]}</Badge> : <Badge tono={s.abandonada ? 'bad' : ''}>{s.abandonada ? 'Abandonó' : 'Sin resultado'}</Badge>}
          </Link>
        ))}
      </div>
    </Section>
  );
}
