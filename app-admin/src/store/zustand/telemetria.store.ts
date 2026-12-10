import { create } from 'zustand';
import { telemetriaService } from '../services/telemetria.service';
import type { IDetalleTelemetria, IFiltroTelemetria, IListaTelemetria, IResumenTelemetria, ISesionTelemetria } from '../interfaces/telemetria.interface';
import type { IEstadoCarga } from '../interfaces/response.interface';
import { INICIAL, ejecutar } from './estado';

// por defecto, los últimos 30 días
const hace = (dias: number) => { const d = new Date(Date.now() - dias * 86_400_000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const SIN_FILTRO = (): IFiltroTelemetria => ({ desde: hace(30), hasta: '', modo: '', tipo: '', resultado: '', validacion_id: '', pagina: 1 });

interface TelemetriaState {
  filtro: IFiltroTelemetria;
  resumen: IResumenTelemetria | null;
  lista: IListaTelemetria | null;
  detalle: IDetalleTelemetria | null;
  deValidacion: { id: string; filas: ISesionTelemetria[] } | null;
  estadoResumen: IEstadoCarga;
  estadoLista: IEstadoCarga;
  estadoDetalle: IEstadoCarga;
  telemetriaCargar: () => Promise<void>;
  telemetriaFiltrar: (f: Partial<IFiltroTelemetria>) => Promise<void>;
  telemetriaPagina: (pagina: number) => Promise<void>;
  telemetriaLimpiar: () => Promise<void>;
  telemetriaDetalle: (id: string) => Promise<void>;
  telemetriaDeValidacion: (validacionId: string) => Promise<void>;
}

export const useTelemetriaStore = create<TelemetriaState>((set, get) => ({
  filtro: SIN_FILTRO(),
  resumen: null,
  lista: null,
  detalle: null,
  deValidacion: null,
  estadoResumen: INICIAL,
  estadoLista: INICIAL,
  estadoDetalle: INICIAL,

  telemetriaCargar: async () => {
    const f = get().filtro;
    await Promise.all([
      ejecutar<TelemetriaState, IResumenTelemetria>(set, 'estadoResumen', async () => (await telemetriaService.resumen(f)).data).then((r) => { if (r) set({ resumen: r }); }),
      ejecutar<TelemetriaState, IListaTelemetria>(set, 'estadoLista', async () => (await telemetriaService.listar(f)).data).then((r) => { if (r) set({ lista: r }); }),
    ]);
  },
  telemetriaFiltrar: async (f) => { set({ filtro: { ...get().filtro, ...f, pagina: 1 } }); await get().telemetriaCargar(); },
  telemetriaPagina: async (pagina) => {
    set({ filtro: { ...get().filtro, pagina } });
    const r = await ejecutar<TelemetriaState, IListaTelemetria>(set, 'estadoLista', async () => (await telemetriaService.listar(get().filtro)).data);
    if (r) set({ lista: r });
  },
  telemetriaLimpiar: async () => { set({ filtro: SIN_FILTRO() }); await get().telemetriaCargar(); },
  telemetriaDetalle: async (id) => {
    set({ detalle: null });
    const r = await ejecutar<TelemetriaState, IDetalleTelemetria>(set, 'estadoDetalle', async () => (await telemetriaService.detalle(id)).data);
    if (r) set({ detalle: r });
  },
  telemetriaDeValidacion: async (validacionId) => {
    try {
      const r = (await telemetriaService.listar({ validacion_id: validacionId, pagina: 1 })).data;
      set({ deValidacion: { id: validacionId, filas: r.filas } });
    } catch { set({ deValidacion: { id: validacionId, filas: [] } }); }   // es un dato de apoyo: si falla, no se muestra
  },
}));
