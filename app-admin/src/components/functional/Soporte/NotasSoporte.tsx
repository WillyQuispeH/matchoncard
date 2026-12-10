'use client';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { InputText, claseCampo } from '@/components/ui/InputText';
import { Section } from '@/components/ui/Section';
import { fechaCorta } from '@/utils/formato';
import { usePanel } from '@/store/hooks/usePanel.hook';
import { useSoporte } from '@/store/hooks/useSoporte.hook';
import type { RefNota } from '@/store/interfaces/soporte.interface';

const MAX = 1000;

// Notas internas del equipo de soporte (con número de ticket). No se envían nunca al cliente.
export function NotasSoporte({ referencia }: { referencia: RefNota }) {
  const { notas, estadoAccion, soporteNotas, soporteAgregarNota, errorAccion } = useSoporte();
  const { panelAviso } = usePanel();
  const [texto, setTexto] = useState('');
  const [ticket, setTicket] = useState('');
  const [error, setError] = useState<string | null>(null);
  const clave = 'validacion_id' in referencia ? `v:${referencia.validacion_id}` : `d:${referencia.documento_id}`;
  useEffect(() => { void soporteNotas(referencia); }, [clave, soporteNotas]);

  const filas = notas?.clave === clave ? notas.filas : null;
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    setError(null);
    if (await soporteAgregarNota(referencia, texto.trim(), ticket.trim())) { setTexto(''); setTicket(''); panelAviso('Nota guardada'); }
    else setError(errorAccion() || 'No se pudo guardar la nota.');
  };

  return (
    <Section titulo={`Notas de soporte${filas?.length ? ` (${filas.length})` : ''}`}>
      {filas === null ? <p className="text-[13px] text-ink-3">Cargando…</p>
        : filas.length ? (
          <div className="grid gap-2 text-[13px]">
            {filas.map((n) => (
              <div key={n.id} className="grid gap-1 rounded-xl bg-sunken p-3">
                <div className="flex flex-wrap items-center gap-2 text-ink-3">
                  <span className="font-mono">{fechaCorta(n.creada_en)}</span>
                  <span>· {n.autor.replace(/^admin:/, '')}</span>
                  {n.ticket && <span className="ml-auto rounded-full bg-surface px-2 py-0.5 font-mono text-[12px] text-ink-2">Ticket {n.ticket}</span>}
                </div>
                <p className="m-0 whitespace-pre-wrap text-ink">{n.texto}</p>
              </div>
            ))}
          </div>
        ) : <p className="text-[13px] text-ink-3">Sin notas. Úsalas para dejar lo que hablaste con el cliente o la persona.</p>}
      <form onSubmit={guardar} className="grid gap-2">
        <textarea value={texto} onChange={(e) => setTexto(e.target.value.slice(0, MAX))} rows={3} placeholder="Nota interna (no la ve el cliente)"
          aria-label="Nota interna" className={`${claseCampo} py-2`} />
        <div className="flex flex-wrap items-center gap-2">
          <InputText value={ticket} onChange={(e) => setTicket(e.target.value.slice(0, 40))} placeholder="N° de ticket (opcional)" aria-label="Número de ticket" className="max-w-[220px]" />
          <span className="text-[12px] text-ink-3">{texto.length}/{MAX}</span>
          <Button type="submit" tamano="sm" className="ml-auto" disabled={!texto.trim() || estadoAccion.onLoading}>Guardar nota</Button>
        </div>
        <ErrorMessage mensaje={error} />
      </form>
    </Section>
  );
}
