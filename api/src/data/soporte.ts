// Herramientas de soporte de app-admin: buscador, ficha de la persona, casos por atender y notas internas.

// casos por atender
export const ATENCION_HORAS_SIN_TERMINAR = 2;   // validación abierta (sin terminar) creada hace más de esto
export const ATENCION_DIAS = 7;                 // rechazos recientes y firmantes pendientes de los últimos N días
export const ATENCION_LIMITE = 50;              // filas por grupo

export const BUSQUEDA_LIMITE = 20;              // resultados por tipo en el buscador
export const FICHA_LIMITE = 100;                // validaciones y firmas en la ficha de la persona

export const NOTA_MAX = 1000;                   // caracteres de una nota interna
export const TICKET_MAX = 40;

// eventos de la telemetría que sirven para ver dónde quedó la persona y qué errores tuvo
export const EVENTOS_RECORRIDO = [
  'sesion_inicio', 'paso', 'camara', 'consentimiento', 'aviso_error', 'error_js', 'error_promesa', 'respaldo_foto',
  'lectura_cedula', 'pulgar_resultado', 'rostro_resultado', 'firma_resultado', 'resultado', 'envio_ok', 'pantalla_final', 'salida',
] as const;
export const RECORRIDO_MAX_EVENTOS = 400;
