// Consultas de las herramientas de soporte de app-admin. Todas filtran por el cliente elegido en el panel ($1).

// ── buscador ──
const COLS_VALIDACION = 'v.id, v.estado, v.nombre, v.rut_mascara, v.referencia, v.documento_id, v.firmante_id, v.creado_en';
const COLS_DOCUMENTO = 'd.id, d.nombre, d.referencia, d.estado, d.creado_en';
export const VALIDACION_POR_ID = `select ${COLS_VALIDACION} from validaciones v where v.cliente_id = $1 and v.id = $2`;
export const DOCUMENTO_POR_ID = `select ${COLS_DOCUMENTO} from documentos d where d.cliente_id = $1 and d.id = $2`;
// el id de un firmante lleva a su documento
export const DOCUMENTO_POR_FIRMANTE = `select ${COLS_DOCUMENTO} from documentos d join firmantes f on f.documento_id = d.id where d.cliente_id = $1 and f.id = $2`;
// $2 = patrón ILIKE ya escapado · $3 = texto exacto (documento_id que mandó el cliente)
export const VALIDACIONES_POR_TEXTO = `select ${COLS_VALIDACION} from validaciones v
  where v.cliente_id = $1 and (v.nombre ilike $2 or v.referencia ilike $2 or v.documento_id = $3)
  order by v.creado_en desc limit $4`;
export const DOCUMENTOS_POR_TEXTO = `select ${COLS_DOCUMENTO} from documentos d
  where d.cliente_id = $1 and (d.nombre ilike $2 or d.referencia ilike $2
    or exists (select 1 from firmantes f where f.documento_id = d.id and f.nombre ilike $2))
  order by d.creado_en desc limit $3`;

// ── ficha de la persona (por el hash del RUT) ──
export const VALIDACIONES_DE_PERSONA = `select v.id, v.estado, v.motivos, v.nombre, v.rut_mascara, v.referencia, v.documento_id, v.firmante_id,
    v.creado_en, v.actualizado_en, v.link_expira, v.sesion_iniciada_en
  from validaciones v where v.cliente_id = $1 and v.rut_hash = $2 order by v.creado_en desc limit $3`;
export const FIRMAS_DE_PERSONA = `select f.id as firmante_id, f.orden, f.nombre, f.rut_mascara, f.estado, f.validacion_id, f.firmado_en, f.ultimo_error,
    d.id as documento_id, d.nombre as documento, d.estado as documento_estado, d.creado_en
  from firmantes f join documentos d on d.id = f.documento_id
  where d.cliente_id = $1 and f.rut_hash = $2 order by d.creado_en desc limit $3`;

// ── casos por atender ──
// el último paso al que llegó en el teléfono (telemetría), si abrió el link
const ULTIMO_PASO = `(select t.ultimo_paso from telemetria_sesiones t where t.validacion_id = v.id order by t.ultima_en desc limit 1) as ultimo_paso`;
export const SIN_TERMINAR = `select ${COLS_VALIDACION}, v.sesion_iniciada_en, v.link_expira, ${ULTIMO_PASO}
  from validaciones v
  where v.cliente_id = $1 and v.estado in ('creada', 'en_captura', 'consentida') and v.creado_en < now() - make_interval(hours => $2)
  order by v.creado_en desc limit $3`;
export const RECHAZOS_RECIENTES = `select ${COLS_VALIDACION}, v.motivos, v.actualizado_en
  from validaciones v
  where v.cliente_id = $1 and v.estado = 'rechazada' and v.actualizado_en > now() - make_interval(days => $2)
  order by v.actualizado_en desc limit $3`;
// firmantes de documentos en curso que aún no firman (o cuya firma falló al estamparse)
export const FIRMANTES_PENDIENTES = `select f.id as firmante_id, f.orden, f.nombre, f.rut_mascara, f.estado, f.validacion_id, f.ultimo_error, f.intentos_firma,
    v.estado as validacion_estado, d.id as documento_id, d.nombre as documento, d.creado_en
  from firmantes f join documentos d on d.id = f.documento_id left join validaciones v on v.id = f.validacion_id
  where d.cliente_id = $1 and d.estado = 'pendiente' and f.estado in ('pendiente', 'validado')
    and d.creado_en > now() - make_interval(days => $2)
  order by (f.ultimo_error is null), d.creado_en limit $3`;

// ── recorrido de una validación en el teléfono (telemetría) ──
export const SESIONES_DE_VALIDACION = `select s.id, s.iniciada_en, s.ultima_en, s.ultimo_paso, s.resultado, s.enviada, s.errores,
    s.tipo_dispositivo, s.so, s.navegador, s.modelo,
    s.dispositivo->'https' as https, s.dispositivo->'camara_api' as camara_api, s.dispositivo->'escritorio_qr' as escritorio_qr
  from telemetria_sesiones s where s.validacion_id = $1 order by s.iniciada_en limit 20`;
export const EVENTOS_DE_SESIONES = `select e.sesion_id, e.en, e.t_ms, e.tipo, e.paso, e.datos
  from telemetria_eventos e where e.sesion_id = any($1::uuid[]) and e.tipo = any($2::text[]) order by e.sesion_id, e.id limit $3`;

// ── link nuevo de una validación que no terminó ──
// mismo id: token, vencimiento y clave de la evidencia nuevos; se olvida lo que haya quedado a medias
export const REABRIR_VALIDACION = `update validaciones set estado = 'creada', token_hash = $2, link_expira = $3, dek_envuelta = $4,
    sesion_iniciada_en = null, sesion_expira = null, consentimiento = null, objeto_clave = null, evidencia_bytes = null, actualizado_en = now()
  where id = $1 and estado = $5 and resultado is null and evidencia_subida_en is null returning id`;
export const FIRMANTE_DE_VALIDACION = 'select id, documento_id, validacion_id from firmantes where id = $1';

// ── notas internas ──
export const NOTAS_DE_VALIDACION = 'select id, ticket, texto, autor, creada_en from notas_soporte where cliente_id = $1 and validacion_id = $2 order by creada_en';
export const NOTAS_DE_DOCUMENTO = 'select id, ticket, texto, autor, creada_en from notas_soporte where cliente_id = $1 and documento_id = $2 order by creada_en';
export const INSERTAR_NOTA = `insert into notas_soporte (cliente_id, validacion_id, documento_id, ticket, texto, autor) values ($1,$2,$3,$4,$5,$6)
  returning id, ticket, texto, autor, creada_en`;
export const BORRAR_NOTAS_DE_VALIDACION = 'delete from notas_soporte where validacion_id = $1';
