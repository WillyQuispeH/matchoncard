'use client';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Drawer';
import { ErrorMessage } from '@/components/ui/ErrorMessage';
import { InputSelect } from '@/components/ui/InputSelect';
import { InputText } from '@/components/ui/InputText';
import { Section } from '@/components/ui/Section';
import { Table, type Columna } from '@/components/ui/Table';
import { fechaCorta } from '@/utils/formato';
import { useTelemetria } from '@/store/hooks/useTelemetria.hook';
import type { IFiltroTelemetria, IGrupo, IResumenTelemetria, ISesionTelemetria } from '@/store/interfaces/telemetria.interface';
import { Barras } from './Barras';
import { DetalleSesion } from './DetalleSesion';
import { MODO, MODOS, NIVEL, RESULTADOS, TIPO, TIPOS, duracion, paso, porc } from './textos';

function Cifra({ titulo, valor, nota }: { titulo: string; valor: string | number; nota?: string }) {
  return (
    <div className="rounded-[14px] border border-line bg-surface px-4 py-3.5">
      <b className="block font-cond text-[28px] font-semibold tabular">{valor}</b>
      <span className="text-[13px] text-ink-2">{titulo}</span>
      {nota && <span className="block text-xs text-ink-3">{nota}</span>}
    </div>
  );
}

function Dato({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-xl bg-sunken p-3">
      <span className="text-xs text-ink-3">{titulo}</span>
      <b className="block font-cond text-xl font-semibold tabular">{valor}</b>
      {nota && <span className="text-xs text-ink-3">{nota}</span>}
    </div>
  );
}

const pct = (v: number | null | undefined) => (v == null ? '—' : `${Math.round(v * 100)}%`);
const num = (v: number | null | undefined, d = 0) => (v == null ? '—' : Number(v).toFixed(d));

const DIMENSIONES: [keyof IResumenTelemetria['grupos'], string][] = [['tipo', 'Tipo de dispositivo'], ['so', 'Sistema operativo'], ['navegador', 'Navegador'], ['modelo', 'Modelo'], ['modo', 'Modo']];

function Factores({ f }: { f: Record<string, number | null> }) {
  const n = (k: string) => f[k] ?? 0;
  return (
    <div className="grid grid-cols-4 gap-2.5 max-[1100px]:grid-cols-2">
      <Dato titulo="Huella de la cédula · intentos" valor={num(f.cedula_intentos)} nota={`mediana · calidad promedio ${num(f.cedula_calidad)} · ${n('cedula_debil')} débiles de ${n('cedula_n')}`} />
      <Dato titulo="RUN leído de la cédula" valor={porc(n('run_leido'), n('lecturas'))} nota={`${n('run_leido')} de ${n('lecturas')} lecturas`} />
      <Dato titulo="Pulgar omitido" valor={porc(n('pulgar_omitido'), n('pulgar_n'))} nota={`${n('pulgar_omitido')} de ${n('pulgar_n')} · ${num(f.pulgar_revisados)} fotogramas revisados (mediana)`} />
      <Dato titulo="Pulgar · probabilidad promedio" valor={pct(f.pulgar_prob)} nota={`escaneo en ${duracion(f.pulgar_ms)} (mediana)`} />
      <Dato titulo="Rostro · prueba de vida" valor={porc(n('rostro_vida'), n('rostro_n'))} nota={`${n('rostro_vida')} de ${n('rostro_n')} · probabilidad promedio ${pct(f.rostro_prob)}`} />
      <Dato titulo="Firma · parecido promedio" valor={f.firma_parecido == null ? '—' : `${num(f.firma_parecido)}/100`} nota={`${num(f.firma_intentos)} intentos (mediana) · ${n('firma_n')} firmas`} />
      <Dato titulo="Sesiones que abrieron la cámara" valor={String(n('sesiones_con_camara'))} />
      <Dato titulo="Sesiones con aviso de error" valor={String(n('sesiones_con_aviso'))} nota="permiso de cámara, conexión, envío…" />
    </div>
  );
}

export function Telemetria() {
  const { filtro, resumen: r, lista, estadoResumen, estadoLista, telemetriaCargar, telemetriaFiltrar, telemetriaPagina, telemetriaLimpiar } = useTelemetria();
  const [f, setF] = useState<IFiltroTelemetria>(filtro);
  const [dim, setDim] = useState<keyof IResumenTelemetria['grupos']>('tipo');
  const [abierta, setAbierta] = useState<string | null>(null);
  const cerrar = useCallback(() => setAbierta(null), []);

  // ?sesion=<id> abre una sesión (enlace desde el detalle de una validación)
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const v = q.get('validacion');
    if (v) void telemetriaFiltrar({ validacion_id: v, desde: '' }); else void telemetriaCargar();
    if (q.get('sesion')) setAbierta(q.get('sesion'));
  }, [telemetriaCargar, telemetriaFiltrar]);
  useEffect(() => setF(filtro), [filtro]);

  const t = r?.totales;
  const inicio = r?.embudo.find((e) => e.paso === 'inicio')?.sesiones || 0;
  const columnasGrupo: Columna<IGrupo>[] = [
    { titulo: DIMENSIONES.find(([k]) => k === dim)?.[1] || '', celda: (g) => (dim === 'tipo' ? TIPO[g.clave] : dim === 'modo' ? MODO[g.clave] : null) || g.clave },
    { titulo: 'Sesiones', numerica: true, celda: (g) => g.sesiones },
    { titulo: 'Llegan al resultado', numerica: true, celda: (g) => porc(g.terminadas, g.sesiones) },
    { titulo: 'Validadas', numerica: true, celda: (g) => porc(g.ok, g.sesiones) },
    { titulo: 'Abandonan', numerica: true, celda: (g) => porc(g.abandonadas, g.sesiones) },
  ];
  const columnas: Columna<ISesionTelemetria>[] = [
    { titulo: 'Inicio', celda: (s) => <span className="whitespace-nowrap font-mono text-[13px]">{fechaCorta(s.iniciada_en)}</span> },
    { titulo: 'Modo', celda: (s) => MODO[s.modo] || s.modo },
    { titulo: 'Dispositivo', celda: (s) => <span>{[TIPO[s.tipo_dispositivo || ''], s.modelo].filter(Boolean).join(' · ') || '—'}<span className="block text-xs text-ink-3">{[s.so, s.navegador].filter(Boolean).join(' · ')}</span></span> },
    { titulo: 'Último paso', ocultarMovil: true, celda: (s) => paso(s.ultimo_paso) },
    { titulo: 'Resultado', celda: (s) => (s.resultado ? <Badge tono={s.resultado}>{NIVEL[s.resultado]}</Badge> : s.abandonada ? <Badge tono="bad">Abandonó</Badge> : <Badge tono="">En curso</Badge>) },
    { titulo: 'Intento', numerica: true, ocultarMovil: true, celda: (s) => (s.intento_visitante ? `${s.intento_visitante}º` : '—') },
    { titulo: 'Errores', numerica: true, ocultarMovil: true, celda: (s) => (s.errores ? <span className="text-bad">{s.errores}</span> : '0') },
  ];

  return (
    <>
      <PageHeader sobretitulo="CAPTURA · DEMO Y FIRMA" titulo="Telemetría">
        <Button onClick={() => void telemetriaCargar()} disabled={estadoResumen.onLoading}>{estadoResumen.onLoading ? 'Cargando…' : 'Actualizar'}</Button>
      </PageHeader>

      <form className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] items-end gap-2.5" onSubmit={(e) => { e.preventDefault(); void telemetriaFiltrar(f); }}>
        <InputText etiqueta="Desde" type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} />
        <InputText etiqueta="Hasta" type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} />
        <label className="grid gap-1.5 text-[13px] font-medium text-ink-2">Modo
          <InputSelect value={f.modo} onChange={(e) => setF({ ...f, modo: e.target.value })} opciones={MODOS} />
        </label>
        <label className="grid gap-1.5 text-[13px] font-medium text-ink-2">Dispositivo
          <InputSelect value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} opciones={TIPOS} />
        </label>
        <label className="grid gap-1.5 text-[13px] font-medium text-ink-2">Resultado (lista)
          <InputSelect value={f.resultado} onChange={(e) => setF({ ...f, resultado: e.target.value })} opciones={RESULTADOS} />
        </label>
        <InputText etiqueta="Id de validación (lista)" placeholder="uuid completo" value={f.validacion_id} onChange={(e) => setF({ ...f, validacion_id: e.target.value })} />
        <div className="flex gap-2">
          <Button type="submit" variante="primary">Buscar</Button>
          <Button variante="ghost" onClick={() => void telemetriaLimpiar()}>Limpiar</Button>
        </div>
      </form>

      <ErrorMessage mensaje={estadoResumen.error} />
      {r && t && (
        <>
          <div className="grid grid-cols-6 gap-3 max-[1100px]:grid-cols-3">
            <Cifra titulo="Sesiones" valor={t.sesiones} nota={`${t.visitantes} navegadores distintos`} />
            <Cifra titulo="Llegan al resultado" valor={porc(t.con_resultado, t.sesiones)} nota={`${t.con_resultado} sesiones`} />
            <Cifra titulo="Validadas (3 o 2 de 3)" valor={porc(t.ok + t.warn, t.sesiones)} nota={`${t.ok} validadas · ${t.warn} con observación · ${t.bad} no`} />
            <Cifra titulo="Abandonan" valor={porc(t.abandonadas, t.sesiones)} nota={`${t.abandonadas} sin actividad hace 45 min o más`} />
            <Cifra titulo="Con errores" valor={porc(t.con_errores, t.sesiones)} nota={`${t.con_errores} sesiones`} />
            <Cifra titulo="Tiempo hasta el resultado" valor={duracion(t.mediana_s == null ? null : t.mediana_s * 1000)} nota="mediana" />
          </div>

          <Section titulo="Cuántas sesiones llegan a cada paso">
            <p className="text-[13px] text-ink-3">El porcentaje es sobre las sesiones que abrieron la página. A la derecha, el tiempo mediano en ese paso. «×N» indica que la gente vuelve a ese paso (repite).</p>
            <Barras maximo={inicio} vacio="Sin datos en este periodo."
              filas={r.embudo.map((e) => ({
                clave: e.paso, etiqueta: paso(e.paso), valor: e.sesiones,
                ayuda: `${e.sesiones} sesiones · tiempo mediano ${duracion(e.mediana_ms)} · 90 % tarda menos de ${duracion(e.p90_ms)}`,
                detalle: <>{e.sesiones} · {porc(e.sesiones, inicio)} · {duracion(e.mediana_ms)}{e.sesiones && e.entradas / e.sesiones > 1.05 ? ` · ×${(e.entradas / e.sesiones).toFixed(1)}` : ''}</>,
              }))} />
          </Section>

          <Section titulo="Dónde abandonan">
            <p className="text-[13px] text-ink-3">Sesiones sin resultado ni envío y sin actividad hace 45 minutos o más, según el último paso en que estaban.</p>
            <Barras vacio="Nadie abandonó en este periodo." filas={r.abandonos.map((a) => ({ clave: a.paso, etiqueta: paso(a.paso), valor: a.sesiones, detalle: `${a.sesiones} · ${porc(a.sesiones, t.abandonadas)}` }))} />
          </Section>

          <Section titulo="Calidad de las capturas">
            <Factores f={r.factores} />
          </Section>

          <Section titulo="Por dispositivo">
            <div className="flex flex-wrap gap-1.5" role="tablist">
              {DIMENSIONES.map(([k, txt]) => (
                <Button key={k} tamano="sm" variante={dim === k ? 'primary' : 'default'} role="tab" aria-selected={dim === k} onClick={() => setDim(k)}>{txt}</Button>
              ))}
            </div>
            <div className="overflow-x-auto rounded-xl border border-line">
              <Table columnas={columnasGrupo} filas={r.grupos[dim]} clave={(g) => g.clave} vacio="Sin datos." />
            </div>
          </Section>

          {r.errores.length > 0 && (
            <Section titulo="Errores más frecuentes" aviso>
              <div className="overflow-x-auto rounded-xl border border-line">
                <Table columnas={[
                  { titulo: 'Mensaje', celda: (e) => <span className="text-sm">{e.texto}</span> },
                  { titulo: 'Tipo', ocultarMovil: true, celda: (e) => <span className="font-mono text-xs text-ink-3">{e.tipo}</span> },
                  { titulo: 'Veces', numerica: true, celda: (e) => e.veces },
                  { titulo: 'Sesiones', numerica: true, celda: (e) => e.sesiones },
                ]} filas={r.errores} clave={(e) => e.tipo + e.texto} vacio="" />
              </div>
            </Section>
          )}
        </>
      )}

      <h2 className="mt-2 text-xl">Sesiones</h2>
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <Table columnas={columnas} filas={estadoLista.error ? [] : lista?.filas || null} clave={(s) => s.id} alElegir={(s) => setAbierta(s.id)}
          vacio={estadoLista.error || (lista ? 'No hay sesiones con estos filtros.' : 'Cargando…')} />
        {lista && (
          <div className="flex items-center justify-end gap-2.5 px-3.5 py-2.5 text-sm text-ink-2">
            Página {lista.pagina}
            <Button disabled={lista.pagina <= 1} onClick={() => void telemetriaPagina(lista.pagina - 1)}>Anterior</Button>
            <Button disabled={!lista.hay_mas} onClick={() => void telemetriaPagina(lista.pagina + 1)}>Siguiente</Button>
          </div>
        )}
      </div>

      {abierta && (
        <Drawer etiqueta="Sesión de captura" alCerrar={cerrar}>
          <DetalleSesion id={abierta} alCerrar={cerrar} />
        </Drawer>
      )}
    </>
  );
}
