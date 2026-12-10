'use client';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { InputText } from '@/components/ui/InputText';
import { PageHeader } from '@/components/layout/PageHeader';
import { fechaCorta, rutValido } from '@/utils/formato';
import { ESTADOS } from '@/utils/textos';
import { ayudaMotivo } from '@/utils/soporte';
import { useCliente } from '@/store/hooks/useCliente.hook';
import { usePanel } from '@/store/hooks/usePanel.hook';
import { useSoporte } from '@/store/hooks/useSoporte.hook';
import { ClienteSelector } from '../Shell/ClienteSelector';

const fila = 'grid grid-cols-[118px_1fr_auto] items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] hover:bg-sunken max-[560px]:grid-cols-[1fr_auto]';

// Ficha de la persona por RUT: todas sus validaciones y sus firmas de documentos en el cliente elegido
export function FichaPersona() {
  const { persona, rutFicha, estadoPersona, soportePersona } = useSoporte();
  const { panelLateral } = usePanel();
  const { actual } = useCliente();
  const [rut, setRut] = useState('');

  // al cambiar de cliente se vuelve a pedir la ficha del mismo RUT
  useEffect(() => { if (actual && rutFicha) void soportePersona(rutFicha); }, [actual]);

  const consultar = async (e: React.FormEvent) => { e.preventDefault(); if (await soportePersona(rut.trim())) setRut(''); };

  return (
    <>
      <PageHeader sobretitulo="SOPORTE" titulo={persona ? persona.nombre || `RUT ${persona.rut}` : 'Ficha de la persona'}>
        <ClienteSelector />
      </PageHeader>

      <form onSubmit={consultar} className="flex max-w-[480px] gap-2">
        <InputText value={rut} onChange={(e) => setRut(e.target.value)} placeholder="RUT de la persona (ej. 12.345.678-5)" aria-label="RUT" />
        <Button type="submit" variante="primary" disabled={!rutValido(rut) || estadoPersona.onLoading}>{estadoPersona.onLoading ? 'Buscando…' : 'Ver ficha'}</Button>
      </form>
      <ErrorMessage mensaje={estadoPersona.error} />

      {persona && (
        <>
          <p className="text-ink-2">
            RUT <span className="font-mono">{persona.rut}</span> · {persona.validaciones.length} validaciones · {persona.firmas.length} firmas de documentos
            {actual && <span className="text-ink-3"> · cliente {actual}</span>}
          </p>

          <section className="grid gap-1 rounded-2xl border border-line bg-surface p-2">
            <h2 className="px-3 pb-1 pt-2 text-[18px]">Validaciones</h2>
            {persona.validaciones.length ? persona.validaciones.map((v) => (
              <button key={v.id} type="button" className={fila} onClick={() => panelLateral({ tipo: 'validacion', id: v.id })}>
                <span className="font-mono text-[13px] text-ink-3 max-[560px]:hidden">{fechaCorta(v.creado_en)}</span>
                <span className="min-w-0">
                  {v.referencia || (v.firmante_id ? 'Firma de documento' : 'Validación')}
                  {v.motivos.filter((m) => m !== 'aprobacion_manual').length > 0 && (
                    <small className="block truncate text-ink-3">{v.motivos.filter((m) => m !== 'aprobacion_manual').map((m) => ayudaMotivo(m).simple).join(' · ')}</small>
                  )}
                </span>
                <Badge tono={v.estado}>{ESTADOS[v.estado] || v.estado}</Badge>
              </button>
            )) : <p className="px-3 pb-3 text-[13px] text-ink-3">Sin validaciones en este cliente.</p>}
          </section>

          <section className="grid gap-1 rounded-2xl border border-line bg-surface p-2">
            <h2 className="px-3 pb-1 pt-2 text-[18px]">Firmas de documentos</h2>
            {persona.firmas.length ? persona.firmas.map((f) => (
              <button key={f.firmante_id} type="button" className={fila} onClick={() => panelLateral({ tipo: 'documento', id: f.documento_id })}>
                <span className="font-mono text-[13px] text-ink-3 max-[560px]:hidden">{fechaCorta(f.creado_en)}</span>
                <span className="min-w-0">
                  {f.documento} <span className="text-ink-3">· firmante {f.orden} · documento {(ESTADOS[f.documento_estado] || f.documento_estado).toLowerCase()}</span>
                  {f.firmado_en && <small className="block text-ink-3">Firmó {fechaCorta(f.firmado_en)}</small>}
                  {f.ultimo_error && <small className="block truncate text-warn">Error al firmar: {f.ultimo_error}</small>}
                </span>
                <Badge tono={f.estado}>{ESTADOS[f.estado] || f.estado}</Badge>
              </button>
            )) : <p className="px-3 pb-3 text-[13px] text-ink-3">No es firmante de ningún documento en este cliente.</p>}
          </section>
        </>
      )}
      {!persona && !estadoPersona.onLoading && <p className="text-ink-3">Escribe un RUT aquí o en el buscador de arriba para ver todo lo que tiene la persona: validaciones y documentos, con su estado.</p>}
    </>
  );
}
