export type Nivel = 'ok' | 'warn' | 'bad';

export interface IFiltroTelemetria {
  desde: string;
  hasta: string;
  modo: string;            // '' | demo | laboratorio | firma
  tipo: string;            // '' | movil | tablet | escritorio
  resultado: string;       // '' | ok | warn | bad | sin
  validacion_id: string;
  pagina: number;
}

export interface IGrupo { clave: string; sesiones: number; terminadas: number; ok: number; abandonadas: number }
export interface IPasoEmbudo { paso: string; sesiones: number; entradas: number; mediana_ms: number | null; p90_ms: number | null }

export interface IResumenTelemetria {
  totales: {
    sesiones: number; visitantes: number; con_resultado: number; ok: number; warn: number; bad: number;
    enviadas: number; con_errores: number; abandonadas: number; mediana_s: number | null;
  };
  grupos: { tipo: IGrupo[]; so: IGrupo[]; navegador: IGrupo[]; modelo: IGrupo[]; modo: IGrupo[] };
  embudo: IPasoEmbudo[];
  abandonos: { paso: string; sesiones: number }[];
  factores: Record<string, number | null>;
  errores: { tipo: string; texto: string; veces: number; sesiones: number }[];
  dias: { dia: string; sesiones: number; terminadas: number; ok: number }[];
}

export interface ISesionTelemetria {
  id: string;
  modo: string;
  validacion_id: string | null;
  tipo_dispositivo: string | null;
  so: string | null;
  navegador: string | null;
  modelo: string | null;
  iniciada_en: string;
  ultima_en: string;
  ultimo_paso: string | null;
  resultado: Nivel | null;
  enviada: boolean;
  errores: number;
  eventos: number;
  abandonada: boolean;
  intento_visitante?: number;
  sesiones_visitante?: number;
  dispositivo?: Record<string, unknown> | null;
}

export interface IListaTelemetria { pagina: number; tam: number; hay_mas: boolean; filas: ISesionTelemetria[] }

export interface IEventoTelemetria { id: number; en: string; t_ms: number | null; tipo: string; paso: string | null; datos: Record<string, unknown> | null }
export interface IDetalleTelemetria { sesion: ISesionTelemetria; eventos: IEventoTelemetria[] }
