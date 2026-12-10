import { TELEMETRIA_ABANDONO_MIN } from '../data/telemetria';

// ── registro (teléfono) ──
export const UPSERT_SESION = `
insert into telemetria_sesiones (id, visitante, modo, validacion_id, ip_hash, iniciada_en, ultima_en, ultimo_paso, resultado, enviada, errores, eventos)
values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
on conflict (id) do update set
  visitante     = coalesce(telemetria_sesiones.visitante, excluded.visitante),
  validacion_id = coalesce(telemetria_sesiones.validacion_id, excluded.validacion_id),
  ultima_en     = greatest(telemetria_sesiones.ultima_en, excluded.ultima_en),
  ultimo_paso   = coalesce(excluded.ultimo_paso, telemetria_sesiones.ultimo_paso),
  resultado     = coalesce(excluded.resultado, telemetria_sesiones.resultado),
  enviada       = telemetria_sesiones.enviada or excluded.enviada,
  errores       = telemetria_sesiones.errores + excluded.errores,
  eventos       = telemetria_sesiones.eventos + excluded.eventos
returning eventos`;

export const EVENTOS_DE_SESION = 'select eventos from telemetria_sesiones where id = $1';

export const DISPOSITIVO_SESION = `
update telemetria_sesiones set dispositivo = $2, tipo_dispositivo = $3, so = $4, navegador = $5, modelo = $6
where id = $1`;

export const INSERTAR_EVENTOS = `
insert into telemetria_eventos (sesion_id, en, t_ms, tipo, paso, datos)
select $1, x.en, x.t_ms, x.tipo, x.paso, x.datos
from unnest($2::timestamptz[], $3::int[], $4::text[], $5::text[], $6::jsonb[]) as x(en, t_ms, tipo, paso, datos)`;

export const BORRAR_VENCIDAS = `
delete from telemetria_sesiones where id in (
  select id from telemetria_sesiones where iniciada_en < now() - make_interval(days => $1) limit 2000)`;

// ── panel ──
// W: condiciones sobre telemetria_sesiones s (armadas con parámetros en el servicio)
const ABANDONADA = `s.resultado is null and not s.enviada and s.ultima_en < now() - interval '${TELEMETRIA_ABANDONO_MIN} minutes'`;

export const totales = (w: string) => `
select count(*)::int as sesiones,
  count(distinct s.visitante)::int as visitantes,
  count(*) filter (where s.resultado is not null)::int as con_resultado,
  count(*) filter (where s.resultado = 'ok')::int as ok,
  count(*) filter (where s.resultado = 'warn')::int as warn,
  count(*) filter (where s.resultado = 'bad')::int as bad,
  count(*) filter (where s.enviada)::int as enviadas,
  count(*) filter (where s.errores > 0)::int as con_errores,
  count(*) filter (where ${ABANDONADA})::int as abandonadas,
  percentile_cont(0.5) within group (order by extract(epoch from s.ultima_en - s.iniciada_en)) filter (where s.resultado is not null)::int as mediana_s
from telemetria_sesiones s where ${w}`;

// columna: solo de la lista blanca del servicio
export const porGrupo = (col: string, w: string) => `
select coalesce(nullif(s.${col}, ''), '—') as clave, count(*)::int as sesiones,
  count(*) filter (where s.resultado is not null)::int as terminadas,
  count(*) filter (where s.resultado = 'ok')::int as ok,
  count(*) filter (where ${ABANDONADA})::int as abandonadas
from telemetria_sesiones s where ${w}
group by 1 order by 2 desc limit 12`;

export const embudo = (w: string) => `
select e.paso, count(distinct e.sesion_id)::int as sesiones, count(*)::int as entradas
from telemetria_eventos e join telemetria_sesiones s on s.id = e.sesion_id
where ${w} and e.tipo = 'paso' and e.paso is not null
group by 1`;

// tiempo en cada paso: cada evento «paso» trae cuánto se estuvo en el anterior
export const duraciones = (w: string) => `
select e.datos->>'desde' as paso,
  percentile_cont(0.5) within group (order by (e.datos->>'ms_en_anterior')::numeric)::int as mediana_ms,
  percentile_cont(0.9) within group (order by (e.datos->>'ms_en_anterior')::numeric)::int as p90_ms
from telemetria_eventos e join telemetria_sesiones s on s.id = e.sesion_id
where ${w} and e.tipo = 'paso' and jsonb_typeof(e.datos->'ms_en_anterior') = 'number'
group by 1`;

export const abandonos = (w: string) => `
select coalesce(s.ultimo_paso, 'inicio') as paso, count(*)::int as sesiones
from telemetria_sesiones s where ${w} and ${ABANDONADA}
group by 1 order by 2 desc`;

const n = (k: string) => `(case when jsonb_typeof(e.datos->'${k}') = 'number' then (e.datos->>'${k}')::numeric end)`;
const b = (k: string) => `(e.datos->>'${k}') = 'true'`;
export const factores = (w: string) => `
select
  count(*) filter (where e.tipo = 'cedula_huella')::int as cedula_n,
  percentile_cont(0.5) within group (order by ${n('intentos')}) filter (where e.tipo = 'cedula_huella') as cedula_intentos,
  avg(${n('calidad')}) filter (where e.tipo = 'cedula_huella')::float as cedula_calidad,
  count(*) filter (where e.tipo = 'cedula_huella' and ${b('debil')})::int as cedula_debil,
  count(*) filter (where e.tipo = 'lectura_cedula' and ${b('run_leido')})::int as run_leido,
  count(*) filter (where e.tipo = 'lectura_cedula')::int as lecturas,
  count(*) filter (where e.tipo = 'pulgar_resultado')::int as pulgar_n,
  count(*) filter (where e.tipo = 'pulgar_resultado' and ${b('omitido')})::int as pulgar_omitido,
  avg(${n('probabilidad')}) filter (where e.tipo = 'pulgar_resultado')::float as pulgar_prob,
  percentile_cont(0.5) within group (order by ${n('revisados')}) filter (where e.tipo = 'pulgar_resultado') as pulgar_revisados,
  percentile_cont(0.5) within group (order by ${n('ms')}) filter (where e.tipo = 'pulgar_resultado') as pulgar_ms,
  count(*) filter (where e.tipo = 'rostro_resultado')::int as rostro_n,
  count(*) filter (where e.tipo = 'rostro_resultado' and ${b('prueba_de_vida')})::int as rostro_vida,
  avg(${n('probabilidad')}) filter (where e.tipo = 'rostro_resultado')::float as rostro_prob,
  count(*) filter (where e.tipo = 'firma_resultado')::int as firma_n,
  avg(${n('parecido')}) filter (where e.tipo = 'firma_resultado')::float as firma_parecido,
  percentile_cont(0.5) within group (order by ${n('intentos')}) filter (where e.tipo = 'firma_resultado') as firma_intentos,
  count(distinct e.sesion_id) filter (where e.tipo = 'aviso_error')::int as sesiones_con_aviso,
  count(distinct e.sesion_id) filter (where e.tipo = 'camara')::int as sesiones_con_camara
from telemetria_eventos e join telemetria_sesiones s on s.id = e.sesion_id
where ${w} and e.tipo in ('cedula_huella', 'lectura_cedula', 'pulgar_resultado', 'rostro_resultado', 'firma_resultado', 'aviso_error', 'camara')`;

export const errores = (w: string) => `
select e.tipo, coalesce(e.datos->>'texto', e.datos->>'mensaje', '—') as texto, count(*)::int as veces, count(distinct e.sesion_id)::int as sesiones
from telemetria_eventos e join telemetria_sesiones s on s.id = e.sesion_id
where ${w} and e.tipo in ('aviso_error', 'error_js', 'error_promesa')
group by 1, 2 order by 3 desc limit 15`;

export const porDia = (w: string) => `
select to_char(s.iniciada_en at time zone 'America/Santiago', 'YYYY-MM-DD') as dia, count(*)::int as sesiones,
  count(*) filter (where s.resultado is not null)::int as terminadas,
  count(*) filter (where s.resultado = 'ok')::int as ok
from telemetria_sesiones s where ${w}
group by 1 order by 1`;

export const listarSesiones = (w: string, tam: number, offset: number) => `
select s.id, s.modo, s.validacion_id, s.tipo_dispositivo, s.so, s.navegador, s.modelo, s.iniciada_en, s.ultima_en,
  s.ultimo_paso, s.resultado, s.enviada, s.errores, s.eventos,
  (${ABANDONADA}) as abandonada,
  (select count(*)::int from telemetria_sesiones v where v.visitante = s.visitante and v.iniciada_en <= s.iniciada_en) as intento_visitante
from telemetria_sesiones s where ${w}
order by s.iniciada_en desc limit ${tam} offset ${offset}`;

export const SESION = `
select s.*, (${ABANDONADA}) as abandonada,
  (select count(*)::int from telemetria_sesiones v where v.visitante = s.visitante) as sesiones_visitante
from telemetria_sesiones s where s.id = $1`;
export const EVENTOS_SESION = 'select id, en, t_ms, tipo, paso, datos from telemetria_eventos where sesion_id = $1 order by id limit 1500';
