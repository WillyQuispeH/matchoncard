# CHANGELOG

Historial de cambios por aplicación y servicio. Versionado semántico (MAJOR.MINOR.PATCH) independiente por servicio.
Las versiones vigentes están en [VERSION.md](./VERSION.md).

---

## [2026-12-10] Telemetría de la captura (demo, laboratorio y firma) y correo comercial — WillyQuispeH
**Rama:** `feature/telemetria-captura`
**Servicios:** `api` 1.1.0 → 1.2.0 · `app` 1.1.0 → 1.2.0 · `app-admin` 1.1.1 → 1.2.0

### app — v1.2.0 (MINOR)
**Fecha:** 2026-12-10
**Descripción:** La captura registra cada paso que hace la persona (en `/demo`, `/demo?prueba=1` y `/captura/<token>`) para saber si se logran bien las fotos, en qué dispositivos falla y dónde abandonan. Nunca envía imágenes, RUN, nombres ni la URL con el token. El contacto público pasa a `comercial@matchoncard.cl`.

Archivos modificados:
- public
  - `app/public/captura/telemetria.js` [NUEVO]:
    - `window.MOCTelemetria` (congelado): `evento(tipo, datos)` y `conectarLegacy({ estado, api, perfil })`.
    - Sesión anónima por página (`sesion_id`) y `visitante` en `localStorage` (`moc.tel.visitante`) para contar intentos del mismo navegador.
    - Dispositivo al abrir (`sesion_inicio`): tipo móvil/tablet/escritorio, pantalla, DPR, memoria, núcleos, red, idioma, zona horaria y, en Chrome/Android, modelo y versión del sistema (`userAgentData`).
    - Adaptador legacy: cada 300 ms lee el estado `S` de la página y registra `paso` (con el tiempo en el anterior), `camara` (resolución, fps, linterna, enfoque), `cedula_frente`/`cedula_reverso`/`cedula_huella` (nitidez, intentos, calidad, huella débil), `lectura_cedula` (solo si se leyó el RUN, no el valor), `pulgar_resultado`, `rostro_resultado`, `firma_resultado`, `resultado`, `servidor_conectado`, `envio_ok`, `perfil`, `aviso_error`, `pantalla_final` e `indicacion` (textos de guía, máx. 200).
    - Por DOM: consentimiento, botones con id, fotos de respaldo; además `pagina_oculta`/`pagina_visible`, `salida`, `error_js` y `error_promesa`.
    - Envío por lotes a `POST /v1/telemetria` cada 5 s; al salir de la pestaña con `sendBeacon` (respaldo `fetch` con `keepalive`). Tope de 900 eventos por sesión.
    - En los links de firma envía la sesión de captura para que la API asocie la validación.
- legacy
  - `app/legacy/validacion_3_pasos.html` [ACTUALIZADO]:
    - Solo 3 líneas: carga `/captura/telemetria.js` y llama `MOCTelemetria.conectarLegacy(...)` (solo lectura). La lógica queda fuera para no seguir haciendo crecer la página antes de pasarla a componentes.
- components
  - `app/src/components/functional/Integracion/Documentacion.tsx`, `app/src/components/layout/SiteFooter.tsx` [ACTUALIZADO]:
    - Correo de contacto `jgomez@portalfirma.cl` → `comercial@matchoncard.cl`.

### api — v1.2.0 (MINOR)
**Fecha:** 2026-12-10
**Descripción:** Recepción y consulta de la telemetría de la captura, con borrado automático a los 180 días.

Archivos modificados:
- migrations
  - `api/sql/schema.sql` [ACTUALIZADO]:
    - Tablas `telemetria_sesiones` (modo, validación, dispositivo, sistema, navegador, modelo, último paso, resultado, enviada, errores, `ip_hash`) y `telemetria_eventos` (tipo, paso, `t_ms`, `datos` jsonb) con sus índices. Requiere `yarn migrar`.
- controllers
  - `api/src/controllers/telemetria.ts` [NUEVO]:
    - `POST /v1/telemetria` público (202, máx. 90 por minuto por IP).
    - `GET /admin/api/telemetria/resumen`, `/sesiones` y `/sesiones/:id` con `AdminGuard`.
- models
  - `api/src/models/telemetria.ts` [NUEVO]:
    - `TelemetriaService.registrar`: upsert de la sesión + inserción en lote; la hora del teléfono se corrige si se aleja más de un día; `datos` > 4000 caracteres se truncan; tope de 1000 eventos por sesión.
    - La validación se obtiene verificando el JWT de la sesión de captura (no se confía en un id enviado por el teléfono). La IP se guarda como HMAC.
    - `leerUa`: sistema operativo, navegador y modelo desde el user-agent.
    - `resumen`: totales, embudo por paso con tiempo mediano y p90, abandonos por último paso (sin actividad ≥ 45 min), calidad por factor, grupos por tipo/sistema/navegador/modelo/modo, errores frecuentes y sesiones por día.
    - `purgar` (cron diario 03:40): borra sesiones de más de 180 días.
  - `api/src/queries/telemetria.ts` [NUEVO]: consultas SQL de registro y del panel.
- schemas
  - `api/src/schemas/telemetria.ts` [NUEVO]: `TelemetriaDto` (hasta 50 eventos por lote, `tipo` en minúsculas), `FiltroTelemetriaDto`, `ListaTelemetriaDto`.
- config
  - `api/src/data/telemetria.ts` [NUEVO]: modos, tipos de dispositivo, retención, topes y orden de los pasos.
  - `api/src/app.ts` [ACTUALIZADO]: registra `TelemetriaController`, `AdminTelemetriaController` y `TelemetriaService`.

### app-admin — v1.2.0 (MINOR)
**Fecha:** 2026-12-10
**Descripción:** Pantalla Telemetría para ver si las capturas salen bien, por paso y por dispositivo, y la línea de tiempo de cada sesión.

Archivos modificados:
- pages
  - `app-admin/src/app/telemetria/page.tsx` [NUEVO].
- components
  - `app-admin/src/components/functional/Telemetria/Telemetria.tsx` [NUEVO]:
    - Filtros (fechas, modo, dispositivo, resultado, id de validación); cifras (sesiones, llegan al resultado, validadas, abandonan, con errores, tiempo mediano); embudo por paso; dónde abandonan; calidad de las capturas; tabla por tipo/sistema/navegador/modelo/modo; errores frecuentes y lista de sesiones.
    - `?validacion=<id>` filtra y `?sesion=<id>` abre una sesión.
  - `app-admin/src/components/functional/Telemetria/DetalleSesion.tsx` [NUEVO]: datos de la sesión y del dispositivo, y línea de tiempo de eventos (indicaciones ocultas por defecto).
  - `app-admin/src/components/functional/Telemetria/TelemetriaDeValidacion.tsx` [NUEVO]: sesiones del link de una validación, con enlace a cada una.
  - `app-admin/src/components/functional/Telemetria/Barras.tsx` [NUEVO]: barras horizontales de una serie con el número escrito.
  - `app-admin/src/components/functional/Telemetria/textos.ts` [NUEVO]: nombres de pasos y eventos, y formatos.
  - `app-admin/src/components/functional/Validaciones/DetalleValidacion.tsx` [ACTUALIZADO]: sección «Pasos en el teléfono».
  - `app-admin/src/components/functional/Shell/AdminShell.tsx` [ACTUALIZADO]: «Telemetría» en el menú (Operación).
  - `app-admin/src/components/ui/Badge.tsx` [ACTUALIZADO]: tonos `ok`, `warn` y `bad`.
- store
  - `app-admin/src/store/interfaces/telemetria.interface.ts`, `app-admin/src/store/services/telemetria.service.ts`, `app-admin/src/store/zustand/telemetria.store.ts`, `app-admin/src/store/hooks/useTelemetria.hook.ts` [NUEVO].

---

## [2026-12-09] app-admin: fuentes IBM Plex locales (el build de producción fallaba) — WillyQuispeH
**Rama:** `fix/app-admin-fuentes-locales`
**Servicios:** `app-admin` 1.1.0 → 1.1.1

### app-admin — v1.1.1 (PATCH)
**Fecha:** 2026-12-09
**Descripción:** El build de producción fallaba al cargar IBM Plex con `next/font/google` (Google ahora entrega URLs que Turbopack no resuelve: "next/font/google queries have exactly one entry"). Se usan archivos de fuentes del repo, igual que en `app`.

Archivos modificados:
- app
  - `app-admin/src/app/layout.tsx` [ACTUALIZADO]:
    - IBM Plex Sans, Sans Condensed y Mono con `next/font/local` en vez de `next/font/google`; mismas variables CSS (`--font-plex-sans`, `--font-plex-cond`, `--font-plex-mono`) y pesos.
- fonts
  - `app-admin/src/fonts/ibm-plex-sans-latin-var.woff2`, `app-admin/src/fonts/ibm-plex-mono-latin-400.woff2`, `app-admin/src/fonts/ibm-plex-mono-latin-500.woff2` [NUEVO]:
    - Los mismos archivos que usa `app`.
  - `app-admin/src/fonts/ibm-plex-sans-condensed-latin-500.woff2`, `-600.woff2`, `-700.woff2` [NUEVO]:
    - IBM Plex Sans Condensed, subconjunto latino de Google Fonts.

---

## [2026-12-09] Captura más ágil, aprobación manual con firma, webhooks del documento y estampa nueva — WillyQuispeH
**Rama:** `feature/captura-estampa-aprobacion-manual`
**Servicios:** `api` 1.0.0 → 1.1.0 · `app` 1.0.0 → 1.1.0 · `app-admin` 1.0.0 → 1.1.0 · `api-signature` 1.0.0 → 1.0.1 · `api-webhook` 1.0.0 → 1.0.1

### api — v1.1.0 (MINOR)
**Fecha:** 2026-12-09
**Descripción:** Aprobación manual de una validación rechazada que sigue el flujo normal de firma, webhooks en el detalle del documento, URL corta del QR y recuadro de firma por defecto de 150×60.

Archivos modificados:
- controllers
  - `api/src/controllers/adminValidaciones.ts` [ACTUALIZADO]:
    - Nuevo endpoint `POST /admin/api/validaciones/:id/aprobar` (cuerpo `{ motivo }`): aprueba a mano una validación rechazada y sigue el flujo normal (se estampa la firma del documento).
    - `GET /admin/api/validaciones/:id` agrega `aprobacion_manual: { permitida, motivo }` para que app-admin muestre u oculte el botón y diga por qué no se puede.
  - `api/src/controllers/adminDocumentos.ts` [ACTUALIZADO]:
    - `GET /admin/api/documentos/:id` agrega `url_confirmacion`, `url_retorno` y `webhooks` (avisos del documento y de las validaciones de sus firmantes).
- models
  - `api/src/models/documentos.ts` [ACTUALIZADO]:
    - `motivoNoAprobable(v)`: solo permite aprobar si la validación está `rechazada`, es de un firmante, la cédula es del firmante (sin `run_distinto`), la evidencia está íntegra (`integridad = ok`), es la validación vigente del firmante y el firmante y el documento siguen `pendiente`.
    - `aprobarManual(...)`: pasa la validación a `aprobada` (agrega el motivo `aprobacion_manual` y conserva los del rechazo), alarga la retención como una aprobada, audita `validacion.aprobada_manual` (usuario, motivo, estado y motivos anteriores), encola `validacion.finalizada` y llama a `alFinalizarValidacion` (marca al firmante y lanza la firma).
  - `api/src/models/adminWebhooks.ts` [ACTUALIZADO]:
    - `deDocumento(clienteId, documentoId)`: URL de confirmación, URL de retorno y los últimos 100 webhooks del documento con su estado.
  - `api/src/models/firmaPublica.ts` [ACTUALIZADO]:
    - `urlVerificacion` genera la URL corta del QR en mayúsculas: `<PUBLIC_URL>/V/<id en base32, 26 caracteres>`. En modo alfanumérico el QR queda en 29×29 módulos con corrección M (la que permite el ícono al centro).
- queries
  - `api/src/queries/documentos.ts` [ACTUALIZADO]:
    - `APROBAR_MANUAL`: actualiza solo si la validación sigue `rechazada` (evita carreras).
  - `api/src/queries/admin.ts` [ACTUALIZADO]:
    - `WEBHOOKS_DE_DOCUMENTO` y `URLS_DE_DOCUMENTO`, acotadas al cliente.
- schemas
  - `api/src/schemas/validaciones.ts` [ACTUALIZADO]:
    - `AprobarManualDto` (`motivo` de 5 a 300 caracteres, igual que los demás diálogos con motivo).
- data
  - `api/src/data/documentos.ts` [ACTUALIZADO]:
    - Recuadro de firma por defecto: `ANCHO = 150`, `ALTO = 60` (antes 200×70).
- config / scripts (solo desarrollo)
  - `api/src/utils/config.ts` [ACTUALIZADO]:
    - Valores por defecto locales a los puertos 47xx (`PORT` 4760, `PUBLIC_URL` `http://127.0.0.1:4761`). En producción vienen del Dockerfile y `.env.production`.
  - `api/src/scripts/prueba-e2e.ts` [ACTUALIZADO]:
    - Puertos de desarrollo 4761 y receptor 4755.
  - `api/src/scripts/prueba-documentos.ts` [ACTUALIZADO]:
    - Puertos de desarrollo 4761 y receptor 4756.

### app — v1.1.0 (MINOR)
**Fecha:** 2026-12-09
**Descripción:** Captura de la cédula más ágil y confiable, anuncios claros por voz en cada cambio de paso, URL corta del QR y fuentes locales.

Archivos modificados:
- legacy (página de captura)
  - `app/legacy/validacion_3_pasos.html` [ACTUALIZADO]:
    - Frente de la cédula (`FRONT`): 2 chequeos seguidos (antes 4), 60 % de la mejor nitidez (antes 88 %), ráfaga aceptada desde el 60 %, pausa inicial de 1,5 s (antes 2,5 s) y la foto del titular se da por vista 2,5 s (un parpadeo del detector ya no reinicia el conteo).
    - Reverso (`BACK`): 2 chequeos, 60 % de enfoque, 0,8 s tras el giro (antes 1,5 s) y sin tiempo mínimo por fase (antes 2,5 s).
    - Detección de la foto del titular (`cardPresence`): solo la mitad izquierda del marco, al doble de resolución y con más contraste, umbral 0,30. Antes la cara de la cédula quedaba de ~50 px y no se detectaba en fotos claras.
    - Enfoque: se pide enfocar al centro al empezar el frente y el reverso, y `autoRefocus` también actúa cuando no se ven los bordes de la cédula (antes había que apuntar a otro lado y volver). Reenfoque a los 1,5 s y cada 2,5 s.
    - Anuncios de cambio de paso (`anunciar`, `sayPaso`, `uxPaso`): cortan lo que se esté diciendo, suena un acorde de tres notas, vibra dos veces y dicen «Listo, …. Ahora, …: …» en cada transición (frente → firma → reverso → huella de la cédula → pulgar → rostro → firma → resultado). Los mensajes normales esperan a que termine (`UX.holdUntil`).
    - El aviso final «Tu validación fue enviada» ahora se escucha (antes `voice()` lo descartaba fuera de la cámara).
    - Firma con el dedo: 2 firmas en vez de 3 (`SIG_N = 2`, texto del consentimiento actualizado) y área de firma más grande.
    - Firma de la cédula (acercamiento): se toma con el primer cuadro bueno en vez de esperar varios seguidos.
    - Miniaturas de la tira del paso «Tú» con la misma altura.
- routes
  - `app/src/app/v/[c]/route.ts` [NUEVO]:
    - URL corta del QR de la estampa: acepta el id en base32 (26 caracteres) o base64url (22) y redirige (308, relativa) a `/verificar/<id>`.
- config
  - `app/next.config.ts` [ACTUALIZADO]:
    - `rewrites`: `/V/:c` → `/v/:c` (el QR va en mayúsculas).
  - `app/src/app/layout.tsx` [ACTUALIZADO]:
    - IBM Plex Sans y Mono con `next/font/local` en vez de `next/font/google` (en `next dev --turbopack` las URLs de Google no se resolvían).
  - `app/src/fonts/ibm-plex-sans-latin-var.woff2`, `app/src/fonts/ibm-plex-mono-latin-400.woff2`, `app/src/fonts/ibm-plex-mono-latin-500.woff2` [NUEVO]:
    - Subconjunto latino de IBM Plex servido desde el mismo origen.
  - `app/src/utils/config.ts` [ACTUALIZADO]:
    - `API_INTERNAL_URL` por defecto `http://127.0.0.1:4760` (desarrollo).
  - `app/package.json` [ACTUALIZADO]:
    - `dev` y `dev:red` en el puerto 4761.
- components
  - `app/src/components/functional/Integracion/Documentacion.tsx` [ACTUALIZADO]:
    - Recuadro de firma por defecto documentado como 150×60.
- scripts
  - `app/scripts/generar-postman.js` [ACTUALIZADO]:
    - La colección de desarrollo apunta a `localhost:4760` y `localhost:4761`.

### app-admin — v1.1.0 (MINOR)
**Fecha:** 2026-12-09
**Descripción:** Botón «Validar y firmar» para validaciones rechazadas y sección de webhooks en el detalle del documento.

Archivos modificados:
- components
  - `app-admin/src/components/functional/Validaciones/DetalleValidacion.tsx` [ACTUALIZADO]:
    - Botón «Validar y firmar» (solo si `aprobacion_manual.permitida`): diálogo que muestra por qué se rechazó y pide el motivo; si no se puede, se indica el motivo.
  - `app-admin/src/components/functional/Documentos/DetalleDocumento.tsx` [ACTUALIZADO]:
    - Sección «Webhooks»: a qué URL se avisa, la URL de retorno del firmante y cada aviso enviado (evento, URL, estado, intentos, último error).
- store
  - `app-admin/src/store/services/validacion.service.ts` [ACTUALIZADO]:
    - `aprobar(id, motivo)` → `POST /validaciones/:id/aprobar`.
  - `app-admin/src/store/zustand/validacion.store.ts` [ACTUALIZADO]:
    - Acción `validacionAprobar`: aprueba y recarga el detalle y la lista.
  - `app-admin/src/store/hooks/useValidacion.hook.ts` [ACTUALIZADO]:
    - Expone `validacionAprobar`.
  - `app-admin/src/store/interfaces/validacion.interface.ts` [ACTUALIZADO]:
    - `IValidacionDetalle.aprobacion_manual`.
  - `app-admin/src/store/interfaces/documento.interface.ts` [ACTUALIZADO]:
    - `IDocumento.url_confirmacion`, `url_retorno` y `webhooks` (opcionales).
- utils
  - `app-admin/src/utils/textos.ts` [ACTUALIZADO]:
    - Motivo `aprobacion_manual` («Aprobada manualmente por un operador») y recuadro por defecto `CAJA` 150×60.
  - `app-admin/src/utils/config.ts` [ACTUALIZADO]:
    - `API_INTERNAL_URL` por defecto `http://127.0.0.1:4760` (desarrollo).
- config
  - `app-admin/package.json` [ACTUALIZADO]:
    - `dev` y `dev:red` en el puerto 4764.

### api-signature — v1.0.1 (PATCH)
**Fecha:** 2026-12-09
**Descripción:** Estampa rediseñada: 150×60, fondo blanco sin borde, contenido abajo a la izquierda, nombre en mayúsculas en dos líneas y QR más simple con el ícono al centro.

Archivos modificados:
- firmador
  - `api-signature/firmador.py` [ACTUALIZADO]:
    - `PROPORCION_ESTAMPA = 150 / 60` (antes 2,8): el campo de firma se ensancha a esa proporción.
    - Fondo blanco y sin borde; texto y QR apoyados abajo (`_bloque_texto(..., abajo=True)`), margen izquierdo mínimo.
    - Nombre en mayúsculas y en dos líneas (`_lineas_nombre`: nombres arriba, los dos apellidos abajo), del mismo tamaño, en seminegrita (`'semi'` con `_trazo`).
    - Se quita la línea «ID … · /verificar».
    - `_qr`: corrección M y el isotipo de MatchOnCard al centro (`QR_LOGO = 7` módulos, ~6 % del código).
  - `api-signature/nodemon.json` [ACTUALIZADO]:
    - uvicorn de desarrollo en el puerto 4763.

### api-webhook — v1.0.1 (PATCH)
**Fecha:** 2026-12-09
**Descripción:** Puerto de desarrollo por defecto 4762.

Archivos modificados:
- config
  - `api-webhook/src/utils/config.ts` [ACTUALIZADO]:
    - `PORT` por defecto 4762 (en producción lo fija el Dockerfile).

### Repositorio / infraestructura (sin versión)
- `start-dev.ps1` [ACTUALIZADO]: Puertos de desarrollo 4760–4764 y `PUBLIC_URL` `https://<ip>:4761`.
- `DESARROLLO.md` [ACTUALIZADO]: Sección de desarrollo local y red local con los puertos 47xx (incluida la regla del firewall con 4761 y 4764).
- `README.md` [ACTUALIZADO]: Comando de `test:e2e` con `API_URL=http://127.0.0.1:4761`.

---
