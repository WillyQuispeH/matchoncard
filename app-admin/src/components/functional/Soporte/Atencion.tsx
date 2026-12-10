'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { PageHeader } from '@/components/layout/PageHeader';
import { config } from '@/utils/config';
import { fechaCorta } from '@/utils/formato';
import { ESTADOS, TONO_WEBHOOK } from '@/utils/textos';
import { ayudaMotivo } from '@/utils/soporte';
import { useCliente } from '@/store/hooks/useCliente.hook';
import { usePanel } from '@/store/hooks/usePanel.hook';
import { useSoporte } from '@/store/hooks/useSoporte.hook';
import { ClienteSelector } from '../Shell/ClienteSelector';
import { paso } from '../Telemetria/textos';

const fila = 'grid grid-cols-[118px_1fr_auto] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] hover:bg-sunken max-[560px]:grid-cols-[1fr_auto]';

function Grupo({ titulo, nota, n, children }: { titulo: string; nota: string; n: number; children: React.ReactNode }) {
  return (
    <section className="grid content-start gap-1 rounded-2xl border border-line bg-surface p-2">
      <div className="flex items-baseline gap-2 px-3 pt-2">
        <h2 className="text-[18px]">{titulo}</h2>
        <span className={`font-mono text-[13px] ${n ? 'text-warn' : 'text-ink-3'}`}>{n}</span>
      </div>
      <p className="m-0 px-3 pb-1 text-[13px] text-ink-3">{nota}</p>
      {n ? children : <p className="px-3 pb-3 text-[13px] text-ok">Nada pendiente.</p>}
    </section>
  );
}

// Casos que necesitan atención en el cliente elegido: validaciones sin terminar, rechazos recientes,
// firmantes que aún no firman (o cuya firma falló) y webhooks que agotaron los intentos
export function Atencion() {
  const { atencion: a, estadoAtencion, soporteAtencion } = useSoporte();
  const { lateral, dialogo, panelLateral } = usePanel();
  const { actual } = useCliente();

  useEffect(() => { if (actual) void soporteAtencion(); }, [actual, soporteAtencion]);
  useEffect(() => {
    if (lateral || dialogo) return;
    const t = setInterval(() => void soporteAtencion(), config.refrescoMs);
    return () => clearInterval(t);
  }, [lateral, dialogo, soporteAtencion]);

  const total = a ? a.sin_terminar.length + a.rechazos.length + a.firmantes.length + a.webhooks.length : 0;

  return (
    <>
      <PageHeader sobretitulo={a ? `${total} CASOS` : 'SOPORTE'} titulo="Por atender">
        <ClienteSelector />
        <Button variante="ghost" onClick={() => void soporteAtencion()}>Actualizar</Button>
      </PageHeader>
      <ErrorMessage mensaje={estadoAtencion.error} />
      {!a ? <p className="text-ink-2">Cargando…</p> : (
        <div className="grid grid-cols-2 gap-4 max-[1100px]:grid-cols-1">
          <Grupo titulo="Validaciones sin terminar" n={a.sin_terminar.length} nota={`Creadas hace más de ${a.horas_sin_terminar} horas y todavía abiertas.`}>
            {a.sin_terminar.map((v) => (
              <button key={v.id} type="button" className={fila} onClick={() => panelLateral({ tipo: 'validacion', id: v.id })}>
                <span className="font-mono text-[13px] text-ink-3 max-[560px]:hidden">{fechaCorta(v.creado_en)}</span>
                <span className="min-w-0 truncate">{v.nombre || v.rut_mascara || v.id}
                  <small className="block text-ink-3">{!v.sesion_iniciada_en ? 'No ha abierto el link' : v.ultimo_paso ? `Quedó en: ${paso(v.ultimo_paso)}` : 'Abrió el link'}{new Date(v.link_expira) < new Date() ? ' · link vencido' : ''}</small>
                </span>
                <Badge tono={v.estado}>{ESTADOS[v.estado] || v.estado}</Badge>
              </button>
            ))}
          </Grupo>

          <Grupo titulo="Rechazos recientes" n={a.rechazos.length} nota={`Rechazadas en los últimos ${a.dias} días.`}>
            {a.rechazos.map((v) => (
              <button key={v.id} type="button" className={fila} onClick={() => panelLateral({ tipo: 'validacion', id: v.id })}>
                <span className="font-mono text-[13px] text-ink-3 max-[560px]:hidden">{fechaCorta(v.actualizado_en)}</span>
                <span className="min-w-0">{v.nombre || v.rut_mascara || v.id}
                  <small className="block truncate text-ink-3">{v.motivos.map((m) => ayudaMotivo(m).simple).join(' · ') || '—'}</small>
                </span>
                <Badge tono="rechazada">{v.firmante_id ? 'Firma' : 'Validación'}</Badge>
              </button>
            ))}
          </Grupo>

          <Grupo titulo="Firmantes pendientes" n={a.firmantes.length} nota={`Documentos en curso de los últimos ${a.dias} días. Arriba, las firmas que fallaron al estamparse.`}>
            {a.firmantes.map((f) => (
              <button key={f.firmante_id} type="button" className={fila} onClick={() => panelLateral({ tipo: 'documento', id: f.documento_id })}>
                <span className="font-mono text-[13px] text-ink-3 max-[560px]:hidden">{fechaCorta(f.creado_en)}</span>
                <span className="min-w-0">{f.nombre} <span className="text-ink-3">· {f.documento}</span>
                  {f.ultimo_error ? <small className="block truncate text-bad">La firma falló ({f.intentos_firma} intentos): {f.ultimo_error}</small>
                    : <small className="block text-ink-3">{f.validacion_estado ? `Validación: ${(ESTADOS[f.validacion_estado] || f.validacion_estado).toLowerCase()}` : 'Sin validación todavía'}</small>}
                </span>
                <Badge tono={f.ultimo_error ? 'rechazada' : f.estado}>{f.ultimo_error ? 'Error' : ESTADOS[f.estado] || f.estado}</Badge>
              </button>
            ))}
          </Grupo>

          <Grupo titulo="Webhooks fallidos" n={a.webhooks.length} nota="Avisos al cliente que agotaron los reintentos. Ábrelos para reintentar.">
            {a.webhooks.map((w) => {
              const destino = w.documento_id ? { tipo: 'documento' as const, id: w.documento_id } : w.validacion_id ? { tipo: 'validacion' as const, id: w.validacion_id } : null;
              const cuerpo = (
                <>
                  <span className="font-mono text-[13px] text-ink-3 max-[560px]:hidden">{fechaCorta(w.proximo_en)}</span>
                  <span className="min-w-0"><span className="font-mono">#{w.id} {w.evento}</span>
                    <small className="block truncate text-warn">{w.ultimo_error || '—'}</small>
                  </span>
                  <Badge tono={TONO_WEBHOOK[w.estado]}>{w.estado}</Badge>
                </>
              );
              return destino
                ? <button key={w.id} type="button" className={fila} onClick={() => panelLateral(destino)}>{cuerpo}</button>
                : <Link key={w.id} href="/webhooks" className={`${fila} text-ink no-underline`}>{cuerpo}</Link>;
            })}
          </Grupo>
        </div>
      )}
    </>
  );
}
