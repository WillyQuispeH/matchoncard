import { create } from 'zustand';
import { soporteService } from '../services/soporte.service';
import type { IAtencion, IBusqueda, IEnlaceNuevo, INota, IPersona, ISesionRecorrido, RefNota } from '../interfaces/soporte.interface';
import type { IEstadoCarga } from '../interfaces/response.interface';
import { INICIAL, ejecutar } from './estado';

const claveRef = (r: RefNota) => ('validacion_id' in r ? `v:${r.validacion_id}` : `d:${r.documento_id}`);

// Herramientas de soporte: buscador, ficha de la persona, casos por atender, recorrido en el teléfono, links y notas.
interface SoporteState {
  busqueda: IBusqueda | null;
  persona: IPersona | null;
  rutFicha: string | null;        // RUT consultado (solo en memoria: para recargar la ficha al cambiar de cliente)
  atencion: IAtencion | null;
  recorrido: { id: string; sesiones: ISesionRecorrido[] } | null;
  notas: { clave: string; filas: INota[] } | null;
  estadoBusqueda: IEstadoCarga;
  estadoPersona: IEstadoCarga;
  estadoAtencion: IEstadoCarga;
  estadoAccion: IEstadoCarga;     // link nuevo, nota
  soporteBuscar: (q: string) => Promise<IBusqueda | null>;
  soporteLimpiarBusqueda: () => void;
  soportePersona: (rut: string) => Promise<boolean>;
  soporteAtencion: () => Promise<void>;
  soporteRecorrido: (id: string) => Promise<void>;
  soporteEnlace: (id: string) => Promise<IEnlaceNuevo | null>;
  soporteNotas: (ref: RefNota) => Promise<void>;
  soporteAgregarNota: (ref: RefNota, texto: string, ticket: string) => Promise<boolean>;
}

export const useSoporteStore = create<SoporteState>((set, get) => ({
  busqueda: null,
  persona: null,
  rutFicha: null,
  atencion: null,
  recorrido: null,
  notas: null,
  estadoBusqueda: INICIAL,
  estadoPersona: INICIAL,
  estadoAtencion: INICIAL,
  estadoAccion: INICIAL,

  soporteBuscar: async (q) => {
    const r = await ejecutar<SoporteState, IBusqueda>(set, 'estadoBusqueda', async () => (await soporteService.buscar(q)).data);
    set({ busqueda: r });
    return r;
  },
  soporteLimpiarBusqueda: () => set({ busqueda: null, estadoBusqueda: INICIAL }),
  soportePersona: async (rut) => {
    const r = await ejecutar<SoporteState, IPersona>(set, 'estadoPersona', async () => (await soporteService.persona(rut)).data);
    if (r) set({ persona: r, rutFicha: rut });
    return !!r;
  },
  soporteAtencion: async () => {
    const r = await ejecutar<SoporteState, IAtencion>(set, 'estadoAtencion', async () => (await soporteService.atencion()).data);
    if (r) set({ atencion: r });
  },
  soporteRecorrido: async (id) => {
    if (get().recorrido?.id !== id) set({ recorrido: null });
    try { set({ recorrido: { id, sesiones: (await soporteService.recorrido(id)).data.sesiones } }); }
    catch { set({ recorrido: { id, sesiones: [] } }); }   // es un dato de apoyo: si falla, se muestra lo del historial
  },
  soporteEnlace: async (id) => ejecutar<SoporteState, IEnlaceNuevo>(set, 'estadoAccion', async () => (await soporteService.enlace(id)).data),
  soporteNotas: async (ref) => {
    const clave = claveRef(ref);
    if (get().notas?.clave !== clave) set({ notas: null });
    try { set({ notas: { clave, filas: (await soporteService.notas(ref)).data } }); } catch { set({ notas: { clave, filas: [] } }); }
  },
  soporteAgregarNota: async (ref, texto, ticket) => {
    const r = await ejecutar<SoporteState, INota>(set, 'estadoAccion', async () => (await soporteService.agregarNota(ref, texto, ticket)).data);
    if (r) { const n = get().notas; if (n?.clave === claveRef(ref)) set({ notas: { clave: n.clave, filas: [...n.filas, r] } }); }
    return !!r;
  },
}));
