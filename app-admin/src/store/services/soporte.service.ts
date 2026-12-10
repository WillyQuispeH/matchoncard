import { api } from '@/utils/api';
import type { IAtencion, IBusqueda, IEnlaceNuevo, INota, IPersona, ISesionRecorrido, RefNota } from '../interfaces/soporte.interface';

const P = '/soporte';

// buscar y persona van por POST: el RUT o el nombre no quedan en la URL
export const soporteService = {
  buscar: (q: string) => api.post<IBusqueda>(`${P}/buscar`, { q }),
  persona: (rut: string) => api.post<IPersona>(`${P}/persona`, { rut }),
  atencion: () => api.get<IAtencion>(`${P}/atencion`),
  recorrido: (id: string) => api.get<{ sesiones: ISesionRecorrido[] }>(`${P}/validaciones/${encodeURIComponent(id)}/recorrido`),
  enlace: (id: string) => api.post<IEnlaceNuevo>(`${P}/validaciones/${encodeURIComponent(id)}/enlace`),
  notas: (ref: RefNota) => api.get<INota[]>(`${P}/notas`, { params: ref }),
  agregarNota: (ref: RefNota, texto: string, ticket: string) => api.post<INota>(`${P}/notas`, { ...ref, texto, ...(ticket ? { ticket } : {}) }),
};
