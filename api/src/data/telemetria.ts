export const MODOS_TELEMETRIA = ['demo', 'laboratorio', 'firma'] as const;
export const TIPOS_DISPOSITIVO = ['movil', 'tablet', 'escritorio'] as const;
export const TELEMETRIA_RETENCION_DIAS = 180;
export const TELEMETRIA_MAX_EVENTOS = 1000;         // por sesión
export const TELEMETRIA_MAX_DATOS = 4000;           // caracteres del JSON de cada evento
// una sesión sin actividad por más de esto y sin resultado se cuenta como abandonada
export const TELEMETRIA_ABANDONO_MIN = 45;

// orden del flujo, para el embudo del panel
export const PASOS_TELEMETRIA = [
  'inicio', 'iniciando_camara', 'cedula_frente', 'cedula_firma', 'cedula_reverso', 'cedula_huella', 'cedula_lista',
  'pulgar', 'pulgar_procesando', 'rostro', 'firma', 'resultado', 'final',
] as const;
