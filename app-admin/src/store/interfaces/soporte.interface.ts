import type { IWebhook } from './webhook.interface';
import type { IValidacionCreada } from './validacion.interface';

// buscador único
export interface IValidacionBreve {
  id: string;
  estado: string;
  nombre: string | null;
  rut_mascara: string | null;
  referencia: string | null;
  documento_id: string | null;
  firmante_id: string | null;
  creado_en: string;
}
export interface IDocumentoBreve {
  id: string;
  nombre: string;
  referencia: string | null;
  estado: string;
  creado_en: string;
}
export interface IBusqueda {
  tipo: 'rut' | 'id' | 'texto';
  rut: string | null;          // con tipo rut: la máscara (la ficha se pide con el RUT que escribió el operador)
  validaciones: IValidacionBreve[];
  documentos: IDocumentoBreve[];
}

// ficha de la persona
export interface IValidacionPersona extends IValidacionBreve {
  motivos: string[];
  actualizado_en: string;
  link_expira: string;
  sesion_iniciada_en: string | null;
}
export interface IFirmaPersona {
  firmante_id: string;
  orden: number;
  nombre: string;
  rut_mascara: string;
  estado: string;
  validacion_id: string | null;
  firmado_en: string | null;
  ultimo_error: string | null;
  documento_id: string;
  documento: string;
  documento_estado: string;
  creado_en: string;
}
export interface IPersona {
  rut: string;
  nombre: string | null;
  validaciones: IValidacionPersona[];
  firmas: IFirmaPersona[];
}

// casos por atender
export interface ISinTerminar extends IValidacionBreve { sesion_iniciada_en: string | null; link_expira: string; ultimo_paso: string | null }
export interface IRechazo extends IValidacionBreve { motivos: string[]; actualizado_en: string }
export interface IFirmantePendiente {
  firmante_id: string;
  orden: number;
  nombre: string;
  rut_mascara: string;
  estado: string;
  validacion_id: string | null;
  validacion_estado: string | null;
  ultimo_error: string | null;
  intentos_firma: number;
  documento_id: string;
  documento: string;
  creado_en: string;
}
export interface IAtencion {
  horas_sin_terminar: number;
  dias: number;
  sin_terminar: ISinTerminar[];
  rechazos: IRechazo[];
  firmantes: IFirmantePendiente[];
  webhooks: IWebhook[];
}

// recorrido en el teléfono
export interface IEventoRecorrido {
  en: string;
  t_ms: number | null;
  tipo: string;
  paso: string | null;
  datos: Record<string, unknown> | null;
}
export interface ISesionRecorrido {
  id: string;
  iniciada_en: string;
  ultima_en: string;
  ultimo_paso: string | null;
  resultado: 'ok' | 'warn' | 'bad' | null;
  enviada: boolean;
  errores: number;
  tipo_dispositivo: string | null;
  so: string | null;
  navegador: string | null;
  modelo: string | null;
  https: boolean | null;
  camara_api: boolean | null;
  escritorio_qr: boolean | null;
  eventos: IEventoRecorrido[];
}

export interface INota {
  id: number;
  ticket: string | null;
  texto: string;
  autor: string;
  creada_en: string;
}
export type RefNota = { validacion_id: string } | { documento_id: string };

export interface IEnlaceNuevo extends IValidacionCreada { nueva: boolean; documento_id: string | null }
