-- Esquema de la API Validación en 3 Pasos. Idempotente: se puede ejecutar varias veces.
-- Regla: la base guarda resultados, hashes y metadatos. Nunca imágenes ni plantillas biométricas.

create table if not exists clientes (
  id                     text primary key,              -- valor de la cabecera "id"
  nombre                 text not null,
  secreto_cifrado        text not null,                 -- secreto HS256 del JWT, envuelto con la KEK
  webhook_secreto_cifrado text not null,                -- secreto HMAC de los webhooks, envuelto con la KEK
  roles                  text[] not null default '{integracion}',
  activo                 boolean not null default true,
  creado_en              timestamptz not null default now()
);

create table if not exists validaciones (
  id                     uuid primary key,
  cliente_id             text not null references clientes(id),
  rut_hash               text not null,                 -- HMAC(pimienta, RUT normalizado)
  rut_mascara            text,                          -- ej. ****678-9 (para mostrar)
  nombre                 text,
  documento_id           text,
  referencia             text,
  url_confirmacion       text,                          -- webhook entre servidores (POST firmado con HMAC)
  url_retorno            text,                          -- a dónde vuelve el firmante al terminar
  estado                 text not null,                 -- creada | en_captura | consentida | evidencia_subida | aprobada | rechazada | revision | expirada | borrada
  token_hash             text unique,                   -- sha256 del token del link (el token no se guarda)
  link_expira            timestamptz not null,
  sesion_iniciada_en     timestamptz,
  sesion_expira          timestamptz,
  dek_envuelta           text,                          -- clave AES-256 de la evidencia, envuelta con la KEK; null = destruida
  objeto_clave           text,                          -- ruta del objeto en el bucket
  evidencia_bytes        bigint,
  evidencia_sha256       text,                          -- sha256 del ZIP original (antes de cifrar)
  evidencia_subida_en    timestamptz,
  integridad             text not null default 'pendiente', -- pendiente | ok | distinta | sin_evidencia
  consentimiento         jsonb,
  resultado              jsonb,                         -- resumen enviado por el teléfono (puntajes, veredictos, motor)
  veredicto_cliente      text,
  motivos                text[] not null default '{}',
  verificacion_servidor  text not null default 'pendiente', -- fase 2: re-cálculo de puntajes en servidor
  retener_hasta          timestamptz,
  creado_en              timestamptz not null default now(),
  actualizado_en         timestamptz not null default now()
);
create index if not exists validaciones_rut_idx on validaciones (rut_hash);
create index if not exists validaciones_retencion_idx on validaciones (retener_hasta) where estado <> 'borrada';
create index if not exists validaciones_cliente_idx on validaciones (cliente_id, creado_en desc);

-- Registro de auditoría: solo inserción. En producción el usuario de la app no debe tener UPDATE/DELETE sobre esta tabla.
create table if not exists auditoria (
  id             bigserial primary key,
  en             timestamptz not null default now(),
  validacion_id  uuid,
  actor          text not null,        -- cliente:<id> | telefono | sistema
  accion         text not null,
  ip             text,
  detalle        jsonb
);
create index if not exists auditoria_validacion_idx on auditoria (validacion_id, en);

create table if not exists webhooks (
  id             bigserial primary key,
  validacion_id  uuid not null,
  cliente_id     text not null,
  url            text not null,
  cuerpo         jsonb not null,
  intentos       int not null default 0,
  proximo_en     timestamptz not null default now(),
  entregado_en   timestamptz,
  ultimo_error   text
);
create index if not exists webhooks_pendientes_idx on webhooks (proximo_en) where entregado_en is null;

-- Panel de administración
create table if not exists admins (
  usuario            text primary key,
  clave_hash         text not null,                 -- scrypt$N$r$p$salt$hash
  activo             boolean not null default true,
  intentos_fallidos  int not null default 0,
  bloqueado_hasta    timestamptz,
  ultimo_ingreso     timestamptz,
  creado_en          timestamptz not null default now()
);
create table if not exists admin_sesiones (
  token_hash   text primary key,                    -- sha256 del token de la cookie
  usuario      text not null references admins(usuario) on delete cascade,
  ip           text,
  creada_en    timestamptz not null default now(),
  expira_en    timestamptz not null
);
create index if not exists admin_sesiones_expira_idx on admin_sesiones (expira_en);

-- Informes emitidos (folio correlativo + hash del PDF)
create sequence if not exists informes_folio_seq;
create table if not exists informes (
  folio          bigint primary key default nextval('informes_folio_seq'),
  validacion_id  uuid not null,
  sha256         text not null,
  bytes          int not null,
  emitido_por    text not null,
  emitido_en     timestamptz not null default now()
);
create index if not exists informes_validacion_idx on informes (validacion_id);

-- ===================== Firma electrónica de documentos =====================
-- El PDF se guarda CIFRADO en el bucket (AES-256-GCM con una DEK por documento, envuelta con la KEK).
-- Cada firma genera una versión nueva (incremental); se guarda el hash de todas para poder verificarlas.
create table if not exists documentos (
  id               uuid primary key,
  cliente_id       text not null references clientes(id),
  nombre           text not null,
  referencia       text,
  url_confirmacion text,                             -- webhook entre servidores (POST firmado con HMAC)
  url_retorno      text,                             -- a dónde vuelve cada firmante al terminar
  orden            text not null default 'libre',    -- libre | secuencial
  estado           text not null,                    -- pendiente | completado | cancelado
  dek_envuelta     text,
  objeto_clave     text,                             -- versión vigente en el bucket
  version          int not null default 0,
  paginas          int not null,
  sha256_original  text not null,                    -- PDF que entregó el cliente
  sha256_actual    text not null,                    -- versión vigente (con sello y firmas)
  motivo_cancelacion text,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  completado_en    timestamptz
);
create index if not exists documentos_cliente_idx on documentos (cliente_id, creado_en desc);

create table if not exists documento_versiones (
  documento_id  uuid not null references documentos(id),
  version       int not null,
  sha256        text not null,
  evento        text not null,                       -- registrado | firmado:<firmante>
  creado_en     timestamptz not null default now(),
  primary key (documento_id, version)
);
create index if not exists documento_versiones_sha_idx on documento_versiones (sha256);

create table if not exists firmantes (
  id             uuid primary key,
  documento_id   uuid not null references documentos(id),
  orden          int not null,
  nombre         text not null,
  rut_hash       text not null,
  rut_mascara    text not null,
  rut_cifrado    text not null,                      -- para la estampa visible; envuelto con la KEK
  ubicaciones    jsonb not null,
  campos         text[] not null,
  estado         text not null,                      -- en_espera | pendiente | validado | firmado | cancelado
  validacion_id  uuid,
  intentos_firma int not null default 0,
  ultimo_error   text,
  firmado_en     timestamptz,
  unique (documento_id, orden)
);
create index if not exists firmantes_validacion_idx on firmantes (validacion_id);
create index if not exists firmantes_por_firmar_idx on firmantes (estado) where estado = 'validado';

alter table validaciones add column if not exists firmante_id uuid;
alter table webhooks alter column validacion_id drop not null;
alter table webhooks add column if not exists documento_id uuid;

-- callback_url pasó a llamarse url_confirmacion (webhook) y se sumó url_retorno (redirección del firmante)
do $$ begin
  if exists (select 1 from information_schema.columns where table_name = 'validaciones' and column_name = 'callback_url') then
    alter table validaciones rename column callback_url to url_confirmacion;
  end if;
  if exists (select 1 from information_schema.columns where table_name = 'documentos' and column_name = 'callback_url') then
    alter table documentos rename column callback_url to url_confirmacion;
  end if;
end $$;
alter table validaciones add column if not exists url_retorno text;
alter table documentos add column if not exists url_retorno text;

-- ===================== app-admin =====================
-- Rol del usuario del panel: superadmin gestiona clientes y usuarios; operador opera validaciones, documentos y webhooks.
-- Los usuarios que ya existían quedan como superadmin (tenían acceso total).
alter table admins add column if not exists rol text not null default 'superadmin';
-- Webhook descartado a mano desde app-admin: la API deja de reintentarlo.
alter table webhooks add column if not exists descartado_en timestamptz;
alter table webhooks add column if not exists descartado_por text;
create index if not exists auditoria_en_idx on auditoria (en desc);

-- ===================== Telemetría de la captura =====================
-- Pasos que hace cada persona en /demo, el laboratorio y los links de firma (public/captura/telemetria.js en "app").
-- Sin imágenes, RUN ni nombres: solo pasos, tiempos, intentos, resultados y dispositivo. Se borra a los 180 días.
create table if not exists telemetria_sesiones (
  id                uuid primary key,                  -- lo genera el teléfono al abrir la página
  visitante         uuid,                              -- mismo navegador en varias sesiones (localStorage)
  modo              text not null,                     -- demo | laboratorio | firma
  validacion_id     uuid,                              -- solo firma: sale de la sesión de captura verificada
  ip_hash           text,                              -- HMAC de la IP (no se guarda la IP)
  dispositivo       jsonb,
  tipo_dispositivo  text,                              -- movil | tablet | escritorio
  so                text,
  navegador         text,
  modelo            text,
  iniciada_en       timestamptz not null default now(),
  ultima_en         timestamptz not null default now(),
  ultimo_paso       text,
  resultado         text,                              -- ok | warn | bad (resultado global en el teléfono)
  enviada           boolean not null default false,    -- firma: la evidencia llegó al servidor
  errores           int not null default 0,
  eventos           int not null default 0
);
create index if not exists telemetria_sesiones_inicio_idx on telemetria_sesiones (iniciada_en desc);
create index if not exists telemetria_sesiones_validacion_idx on telemetria_sesiones (validacion_id) where validacion_id is not null;

create table if not exists telemetria_eventos (
  id         bigserial primary key,
  sesion_id  uuid not null references telemetria_sesiones(id) on delete cascade,
  en         timestamptz not null,
  t_ms       int,                                      -- ms desde que se abrió la página
  tipo       text not null,
  paso       text,
  datos      jsonb
);
create index if not exists telemetria_eventos_sesion_idx on telemetria_eventos (sesion_id, id);
create index if not exists telemetria_eventos_tipo_idx on telemetria_eventos (tipo, en desc);

-- ===================== Soporte (app-admin) =====================
-- Rol "soporte": busca, ve, genera links y deja notas; no descarga evidencia, no ve las imágenes ni borra datos.
-- Notas internas del equipo de soporte sobre una validación o un documento, con el número de ticket si lo hay.
-- Se borran junto con los datos de la validación (supresión) y no viajan nunca al cliente.
create table if not exists notas_soporte (
  id             bigserial primary key,
  cliente_id     text not null,
  validacion_id  uuid,
  documento_id   uuid,
  ticket         text,
  texto          text not null,
  autor          text not null,
  creada_en      timestamptz not null default now(),
  check (validacion_id is not null or documento_id is not null)
);
create index if not exists notas_soporte_validacion_idx on notas_soporte (validacion_id, creada_en) where validacion_id is not null;
create index if not exists notas_soporte_documento_idx on notas_soporte (documento_id, creada_en) where documento_id is not null;
-- ficha de la persona: sus firmas en documentos se buscan por el hash del RUT
create index if not exists firmantes_rut_idx on firmantes (rut_hash);
