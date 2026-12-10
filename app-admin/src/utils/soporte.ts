// Textos y reglas de las herramientas de soporte: motivos explicados, problemas de captura, recorrido y resumen del caso.
import type { RolAdmin } from '@/store/interfaces/auth.interface';
import type { IDocumento } from '@/store/interfaces/documento.interface';
import type { ISesionRecorrido } from '@/store/interfaces/soporte.interface';
import type { IValidacionDetalle } from '@/store/interfaces/validacion.interface';
import { ESTADOS, MOTIVOS } from './textos';
import { fechaCorta } from './formato';

// ── permisos ──
// el rol soporte busca, ve, genera links y deja notas; no descarga evidencia ni ve las imágenes, no borra, aprueba, crea ni cancela
export const puedeOperar = (rol: RolAdmin | undefined) => !!rol && rol !== 'soporte';

// ── motivos de rechazo en palabras simples, con la respuesta sugerida para el usuario ──
export interface AyudaMotivo { simple: string; respuesta: string }

const REPETIR = 'Te enviamos un link nuevo para repetir la validación.';
export const AYUDA_MOTIVOS: Record<string, AyudaMotivo> = {
  run_distinto: {
    simple: 'La cédula que se fotografió no es de la persona que debe firmar: el RUN impreso no coincide con el RUT del trámite.',
    respuesta: `La cédula que usaste no corresponde al RUT de la persona que debe firmar. Repite la validación con tu propia cédula vigente. ${REPETIR}`,
  },
  run_no_leido: {
    simple: 'No se pudo leer el RUN en la cédula: la foto salió borrosa, con reflejo o cortada.',
    respuesta: `No pudimos leer los datos de tu cédula. Apóyala sobre una mesa, con buena luz y sin reflejos, y que se vea completa en la foto. ${REPETIR}`,
  },
  hash_distinto: {
    simple: 'La evidencia llegó dañada o incompleta. Casi siempre es un corte de conexión justo al enviar.',
    respuesta: `Hubo un problema al enviar tu validación. Repítela con una conexión estable (wifi o buena señal). ${REPETIR}`,
  },
  no_es_zip: {
    simple: 'La evidencia no llegó en el formato esperado (envío incompleto o alterado).',
    respuesta: `Hubo un problema al enviar tu validación. Repítela con una conexión estable. ${REPETIR}`,
  },
  evidencia_ilegible: {
    simple: 'No se pudo abrir la evidencia en el servidor (envío incompleto).',
    respuesta: `Hubo un problema al enviar tu validación. Repítela con una conexión estable. ${REPETIR}`,
  },
  huella_no_coincide: {
    simple: 'El pulgar fotografiado no coincide con la huella impresa en la cédula.',
    respuesta: 'La huella no coincidió con la de tu cédula. Usa el mismo pulgar que aparece en la cédula (normalmente el derecho), limpio y seco, con buena luz y sin moverte.',
  },
  huella_no_confirmada: {
    simple: 'La foto del pulgar no tuvo calidad suficiente para compararla (borrosa, oscura o el dedo muy lejos).',
    respuesta: 'No pudimos leer bien tu huella. Acerca el pulgar a la cámara hasta que llene el recuadro, con buena luz y sin moverte.',
  },
  huella_omitida: {
    simple: 'La persona siguió sin huella porque no se pudo leer. Se validó solo con rostro y firma.',
    respuesta: 'Tu huella no se pudo leer. Si vuelves a intentarlo, limpia el pulgar y la cámara, y busca un lugar con buena luz.',
  },
  rostro_no_coincide: {
    simple: 'La cara de la selfie no coincide con la foto de la cédula.',
    respuesta: 'Tu rostro no coincidió con la foto de tu cédula. Toma la selfie de frente, sin lentes ni mascarilla, con luz de frente (no a contraluz).',
  },
  rostro_no_confirmada: {
    simple: 'No se pudo confirmar el rostro: poca luz, movimiento o no pasó la prueba de vida.',
    respuesta: 'No pudimos confirmar tu rostro. Ubícate con luz de frente, sin lentes ni mascarilla, y sigue las indicaciones de la pantalla sin moverte.',
  },
  firma_no_coincide: {
    simple: 'La firma dibujada no se parece a la firma impresa en la cédula.',
    respuesta: 'Tu firma no se pareció a la de tu cédula. Firma igual que en la cédula, con el dedo y en tamaño grande, ocupando el recuadro.',
  },
  firma_no_confirmada: {
    simple: 'No se pudo comparar la firma (la de la cédula no se marcó bien o el trazo quedó muy corto).',
    respuesta: 'No pudimos comparar tu firma. Fírmala de nuevo igual que en la cédula, en tamaño grande.',
  },
  aprobacion_manual: {
    simple: 'Un operador revisó el caso y la aprobó a mano (queda en el historial con su motivo).',
    respuesta: 'Revisamos tu validación y quedó aprobada.',
  },
};
export const ayudaMotivo = (m: string): AyudaMotivo => AYUDA_MOTIVOS[m] || { simple: MOTIVOS[m] || m, respuesta: '' };

// ── etapas del recorrido ──
export const ETAPAS = [
  ['creada', 'Link creado'], ['abrio', 'Abrió el link'], ['consentimiento', 'Aceptó el consentimiento'], ['cedula', 'Fotos de la cédula'],
  ['huella', 'Huella (pulgar)'], ['rostro', 'Rostro'], ['firma', 'Firma'], ['envio', 'Envió la validación'], ['resultado', 'Resultado'],
] as const;
export type Etapa = (typeof ETAPAS)[number][0];

// paso de la telemetría → etapa
const ETAPA_DE_PASO: Record<string, Etapa> = {
  inicio: 'abrio', iniciando_camara: 'abrio',
  cedula_frente: 'cedula', cedula_firma: 'cedula', cedula_reverso: 'cedula', cedula_huella: 'cedula', cedula_lista: 'cedula',
  pulgar: 'huella', pulgar_procesando: 'huella', rostro: 'rostro', firma: 'firma', resultado: 'firma', final: 'envio',
};
// acción de la auditoría → etapa
const ETAPA_DE_ACCION: Record<string, Etapa> = {
  'validacion.creada': 'creada', 'captura.iniciada': 'abrio', 'captura.reabierta': 'abrio', 'consentimiento.otorgado': 'consentimiento',
  'evidencia.url_emitida': 'envio', 'validacion.finalizada': 'resultado', 'validacion.aprobada_manual': 'resultado',
};
export const nombreEtapa = (e: Etapa) => ETAPAS.find(([k]) => k === e)?.[1] || e;

export interface Recorrido {
  hasta: Etapa;                                  // la etapa más avanzada a la que llegó
  cuando: Partial<Record<Etapa, string>>;        // primera vez que llegó a cada etapa
  aperturas: number;                             // veces que abrió el link
  duracion_ms: number | null;                    // desde que abrió el link hasta terminar (o hasta su última actividad)
  terminada: boolean;
  link_nuevo: string | null;                     // se generó un link nuevo: las etapas cuentan desde ahí (lo anterior fue otro intento)
}

export function armarRecorrido(v: IValidacionDetalle, sesiones: ISesionRecorrido[]): Recorrido {
  const cuando: Partial<Record<Etapa, string>> = {};
  // con un link nuevo (misma validación reabierta) la persona parte de cero: solo cuenta lo posterior
  const link_nuevo = v.historial.filter((h) => h.accion === 'validacion.enlace_reemitido').map((h) => h.en).sort().pop() || null;
  const vigente = (en: string) => !link_nuevo || en >= link_nuevo;
  const marcar = (e: Etapa, en: string) => { if (vigente(en) && (!cuando[e] || en < cuando[e]!)) cuando[e] = en; };
  let aperturas = 0;
  for (const h of v.historial) {
    const e = ETAPA_DE_ACCION[h.accion];
    if (e) marcar(e, h.en);
    if ((h.accion === 'captura.iniciada' || h.accion === 'captura.reabierta') && vigente(h.en)) aperturas++;
  }
  sesiones = sesiones.filter((s) => vigente(s.ultima_en));
  for (const s of sesiones) {
    marcar('abrio', s.iniciada_en);
    for (const ev of s.eventos) {
      if (ev.tipo === 'paso' && ev.paso && ETAPA_DE_PASO[ev.paso]) marcar(ETAPA_DE_PASO[ev.paso], ev.en);
      if (ev.tipo === 'consentimiento') marcar('consentimiento', ev.en);
      if (ev.tipo === 'envio_ok') marcar('envio', ev.en);
    }
  }
  cuando.creada = link_nuevo || cuando.creada || v.creada_en;
  const orden = ETAPAS.map(([k]) => k);
  const hasta = [...orden].reverse().find((k) => cuando[k]) || 'creada';
  const terminada = !!cuando.resultado;
  // hasta el resultado o, si no terminó, hasta su última actividad en el teléfono
  const fin = cuando.resultado || [...sesiones.map((s) => s.ultima_en), ...Object.values(cuando)].filter(Boolean).sort().pop() || null;
  const duracion_ms = cuando.abrio && fin ? Math.max(0, Date.parse(fin) - Date.parse(cuando.abrio)) : null;
  return { hasta, cuando, aperturas: Math.max(aperturas, sesiones.length), duracion_ms, terminada, link_nuevo };
}

// ── problemas de captura que tuvo la persona (de la telemetría) ──
export interface Problema { titulo: string; consejo: string; detalle?: string; en?: string; grave: boolean }

const CONSEJO_NAVEGADOR = 'Pídele que abra el link en Chrome (Android) o Safari (iPhone), no dentro de WhatsApp, Instagram ni Facebook.';
export function problemasDeCaptura(sesiones: ISesionRecorrido[]): Problema[] {
  const lista: Problema[] = [];
  const vistos = new Set<string>();
  const agregar = (p: Problema) => { if (vistos.has(p.titulo)) return; vistos.add(p.titulo); lista.push(p); };
  for (const s of sesiones) {
    if (s.camara_api === false) agregar({ titulo: 'Su navegador no permite usar la cámara', consejo: CONSEJO_NAVEGADOR, en: s.iniciada_en, grave: true });
    if (s.https === false) agregar({ titulo: 'La página se abrió sin conexión segura (HTTPS)', consejo: 'Pídele que abra el link tal como se lo enviamos, sin copiarlo a otro sitio.', en: s.iniciada_en, grave: true });
    if (s.tipo_dispositivo === 'escritorio' || s.escritorio_qr) agregar({ titulo: 'Abrió el link en un computador', consejo: 'La validación se hace con el teléfono: que escanee el código QR de la pantalla o abra el link en su celular.', en: s.iniciada_en, grave: false });
    for (const e of s.eventos) {
      const texto = String((e.datos?.texto ?? e.datos?.mensaje ?? '') || '');
      if (e.tipo === 'aviso_error') {
        if (/permiso para usar la c[aá]mara/i.test(texto)) agregar({ titulo: 'Bloqueó el permiso de la cámara', consejo: 'En el navegador: ajustes del sitio → Cámara → Permitir. Luego que vuelva a abrir el link.', detalle: texto, en: e.en, grave: true });
        else if (/venci|ya se complet|fue cerrada|no es v[aá]lido|enlace nuevo/i.test(texto)) agregar({ titulo: 'El link estaba vencido o ya se había usado', consejo: 'Genera un link nuevo desde esta validación (botón «Link nuevo»).', detalle: texto, en: e.en, grave: true });
        else if (/conect|conexi[oó]n|no se pudo enviar/i.test(texto)) agregar({ titulo: 'Problema de conexión con el servidor', consejo: 'Que use wifi o un lugar con mejor señal y lo vuelva a intentar.', detalle: texto, en: e.en, grave: true });
        else if (/could not start|notreadable|in use|ocupad|no se encontr[oó] ninguna c[aá]mara|requested device not found/i.test(texto)) agregar({ titulo: 'No se pudo abrir la cámara (ocupada o no disponible)', consejo: 'Que cierre otras apps que usen la cámara (videollamadas, cámara) y vuelva a abrir el link.', detalle: texto, en: e.en, grave: true });
        else agregar({ titulo: 'Vio un mensaje de error en pantalla', consejo: 'Revisa el texto: suele indicar qué faltó. Si no es claro, pídele que repita el paso.', detalle: texto, en: e.en, grave: false });
      }
      if (e.tipo === 'error_js' || e.tipo === 'error_promesa') agregar({ titulo: 'Error de la página en su teléfono', consejo: 'Que actualice el navegador y vuelva a abrir el link. Si se repite, avisa a desarrollo con el id de la sesión.', detalle: texto, en: e.en, grave: false });
      if (e.tipo === 'pulgar_resultado' && e.datos?.omitido) agregar({ titulo: 'No se pudo leer su huella con la cámara', consejo: 'Que limpie el pulgar y el lente, y busque buena luz. Puede seguir sin huella, pero queda con observaciones.', en: e.en, grave: false });
      if (e.tipo === 'respaldo_foto') agregar({ titulo: 'Usó fotos guardadas en vez de la cámara en vivo', consejo: 'Normalmente es porque la cámara en vivo no funcionó. Revisa los demás avisos.', en: e.en, grave: false });
    }
  }
  return lista;
}

export const dispositivoDe = (s: ISesionRecorrido | undefined) =>
  s ? [s.modelo, s.so, s.navegador].filter(Boolean).join(' · ') || ({ movil: 'Móvil', tablet: 'Tablet', escritorio: 'Computador' } as Record<string, string>)[s.tipo_dispositivo || ''] || 'Dispositivo desconocido' : null;

export const duracionTexto = (ms: number | null) => {
  if (ms == null) return '—';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${Math.floor(m / 60)} h ${m % 60} min`;
};

// ── resumen del caso para pegar en la respuesta al cliente ──
const QUE_FALTA: Record<string, string> = {
  creada: 'La persona aún no abre el link.',
  en_captura: 'La persona abrió el link y no ha terminado.',
  consentida: 'La persona aceptó el consentimiento y no ha terminado.',
  aprobada: 'Nada: la validación quedó aprobada.',
  revision: 'Nada: quedó aprobada con observaciones (2 de 3 factores).',
  rechazada: 'Repetir la validación con un link nuevo.',
  expirada: 'Venció sin terminar: hay que generar un link nuevo.',
  borrada: 'Los datos de esta validación fueron borrados.',
};

// sin las notas internas: es para el cliente
export function resumenValidacion(v: IValidacionDetalle, r: Recorrido | null): string {
  const lineas = [
    `Validación ${v.validacion_id}`,
    `Persona: ${v.nombre || '—'} · RUT ${v.rut || '—'}`,
    `Estado: ${ESTADOS[v.estado] || v.estado} (actualizado ${fechaCorta(v.actualizada_en)})`,
    `Creada: ${fechaCorta(v.creada_en)}`,
    ...(v.referencia ? [`Referencia: ${v.referencia}`] : []),
    ...(v.documento_id ? [`Documento: ${v.documento_id}`] : []),
  ];
  if (r && !r.terminada) lineas.push(`Dónde quedó: ${nombreEtapa(r.hasta)}${r.cuando[r.hasta] ? ` (${fechaCorta(r.cuando[r.hasta]!)})` : ''}`);
  if (r?.duracion_ms) lineas.push(`Tiempo en el teléfono: ${duracionTexto(r.duracion_ms)}`);
  const motivos = v.motivos.filter((m) => m !== 'aprobacion_manual');
  if (motivos.length) lineas.push('Motivos:', ...motivos.map((m) => `- ${ayudaMotivo(m).simple}`));
  lineas.push(`Qué falta: ${QUE_FALTA[v.estado] || '—'}`);
  return lineas.join('\n');
}

export function resumenDocumento(d: IDocumento): string {
  const faltan = d.firmantes.filter((f) => f.estado !== 'firmado');
  const lineas = [
    `Documento «${d.nombre}» (${d.documento_id})`,
    `Estado: ${ESTADOS[d.estado] || d.estado} · ${d.firmantes.length - faltan.length} de ${d.firmantes.length} firmas`,
    `Registrado: ${fechaCorta(d.creado_en)}${d.completado_en ? ` · completado ${fechaCorta(d.completado_en)}` : ''}`,
    ...(d.referencia ? [`Referencia: ${d.referencia}`] : []),
    'Firmantes:',
    ...d.firmantes.map((f) => `- ${f.orden}. ${f.nombre} (${f.rut}): ${ESTADOS[f.estado] || f.estado}${f.validacion_estado ? `, validación ${ESTADOS[f.validacion_estado] || f.validacion_estado}` : ''}${f.firmado_en ? `, firmó ${fechaCorta(f.firmado_en)}` : ''}`),
    `Qué falta: ${d.estado === 'completado' ? 'Nada: el documento está firmado por todos.' : d.estado === 'cancelado' ? `Cancelado${d.motivo_cancelacion ? ` (${d.motivo_cancelacion})` : ''}.` : `Firma de ${faltan.map((f) => f.nombre).join(', ')}.`}`,
  ];
  return lineas.join('\n');
}
