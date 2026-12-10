import { api } from '@/utils/api';
import type { IDetalleTelemetria, IFiltroTelemetria, IListaTelemetria, IResumenTelemetria } from '../interfaces/telemetria.interface';

// solo se envían los filtros con valor; las fechas del formulario (día) se pasan a ISO
function params(f: Partial<IFiltroTelemetria>, conPagina: boolean) {
  const p: Record<string, string | number> = {};
  if (f.desde) p.desde = new Date(`${f.desde}T00:00:00`).toISOString();
  if (f.hasta) p.hasta = new Date(`${f.hasta}T23:59:59`).toISOString();
  if (f.modo) p.modo = f.modo;
  if (f.tipo) p.tipo = f.tipo;
  if (conPagina) {
    if (f.resultado) p.resultado = f.resultado;
    if (f.validacion_id?.trim()) p.validacion_id = f.validacion_id.trim();
    p.pagina = f.pagina || 1;
  }
  return p;
}

export const telemetriaService = {
  resumen: (f: IFiltroTelemetria) => api.get<IResumenTelemetria>('/telemetria/resumen', { params: params(f, false) }),
  listar: (f: Partial<IFiltroTelemetria>) => api.get<IListaTelemetria>('/telemetria/sesiones', { params: params(f, true) }),
  detalle: (id: string) => api.get<IDetalleTelemetria>(`/telemetria/sesiones/${id}`),
};
