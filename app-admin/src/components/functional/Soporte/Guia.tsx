'use client';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/PageHeader';

interface Caso { titulo: string; senal: React.ReactNode; pasos: React.ReactNode[] }

const CASOS: Caso[] = [
  {
    titulo: 'No le llegó el link o lo perdió',
    senal: 'La validación está «Creada» y en «Dónde quedó» dice que aún no abre el link.',
    pasos: [
      'El link solo se ve al crearlo: no se puede volver a mostrar.',
      <>Abre la validación y usa <b>Link nuevo</b>. Si es de un documento, también sirve <b>Nuevo link</b> en el firmante. El link anterior deja de servir.</>,
      'Envíalo por WhatsApp o correo desde el mismo diálogo.',
    ],
  },
  {
    titulo: 'El link venció',
    senal: 'La persona ve «El enlace venció» o la validación está «Expirada».',
    pasos: [
      <>Abre la validación y usa <b>Link nuevo</b>. Si no era de un documento, se reabre la misma validación con otro link; si era de un firmante, se crea una validación nueva para ese firmante.</>,
      'Si la persona ya había empezado, empieza de nuevo desde el principio.',
    ],
  },
  {
    titulo: 'No le abre la cámara',
    senal: 'En «Problemas que tuvo» aparece «Bloqueó el permiso de la cámara» o «Su navegador no permite usar la cámara».',
    pasos: [
      'Permiso bloqueado: en el navegador, ajustes del sitio → Cámara → Permitir. Después, que vuelva a abrir el link.',
      'Navegador sin cámara: casi siempre abrió el link dentro de WhatsApp, Instagram o Facebook. Que lo abra en Chrome (Android) o Safari (iPhone).',
      'Cámara ocupada: que cierre las videollamadas u otras apps que usen la cámara.',
    ],
  },
  {
    titulo: 'Abrió el link en el computador',
    senal: 'En el recorrido, el dispositivo es «Computador».',
    pasos: ['La validación se hace con el teléfono: que escanee el código QR de la pantalla o abra el link en el celular.'],
  },
  {
    titulo: 'Quedó rechazada',
    senal: 'Estado «Rechazada». En «Por qué quedó así» está cada motivo en palabras simples.',
    pasos: [
      <>Copia la <b>respuesta sugerida</b> de cada motivo y envíasela a la persona.</>,
      <>Genera un <b>Link nuevo</b> para que lo repita.</>,
      <>Si un operador revisa la evidencia y corresponde, puede usar <b>Validar y firmar</b> (no se permite si el RUN de la cédula es distinto).</>,
    ],
  },
  {
    titulo: 'La cédula no es de la persona (RUN distinto)',
    senal: 'Motivo «La cédula que se fotografió no es de la persona que debe firmar».',
    pasos: [
      'No se puede aprobar a mano: es una medida contra suplantación.',
      'La persona tiene que repetir con su propia cédula vigente. Si insiste en que es la suya, revisa que el RUT del trámite esté bien escrito.',
    ],
  },
  {
    titulo: 'Validó pero el documento no avanza',
    senal: <>El firmante queda en «Firmando…» o en <Link href="/atencion">Por atender</Link> aparece «La firma falló».</>,
    pasos: [
      'La firma se reintenta sola cada 20 segundos, hasta 6 veces.',
      'Si sigue con error, avisa a desarrollo con el id del documento y el texto del error.',
    ],
  },
  {
    titulo: 'El cliente dice que no le llegó el aviso (webhook)',
    senal: 'En la sección «Webhooks» de la validación o del documento, el aviso está pendiente o fallido.',
    pasos: [
      <>Usa <b>Reintentar</b> en ese aviso y espera unos segundos.</>,
      'HTTP 401 o 403: el cliente tiene otro secreto configurado. HTTP 404 o 500: el problema está en su servidor. «api-webhook no disponible»: es nuestro, avisa a desarrollo.',
    ],
  },
  {
    titulo: 'Encontrar un caso rápido',
    senal: 'Te escriben con un RUT, un nombre, un id o la referencia del cliente.',
    pasos: [
      'Escríbelo en el buscador de arriba. Un RUT abre la ficha de la persona con todas sus validaciones y documentos.',
      'Revisa que el cliente elegido en el selector sea el correcto: cada cliente tiene sus propios casos.',
    ],
  },
  {
    titulo: 'Dejar registro de lo conversado',
    senal: 'Atendiste un ticket o hablaste con la persona.',
    pasos: [
      <>Agrega una <b>nota de soporte</b> en la validación o el documento, con el número de ticket. El cliente no la ve.</>,
      <>Para responderle al cliente, usa <b>Copiar resumen</b>: trae el estado, las fechas, el motivo y qué falta, sin las notas internas.</>,
    ],
  },
];

const ROLES: [string, string][] = [
  ['Soporte', 'Busca, ve los casos, genera links nuevos, reintenta webhooks y deja notas. No ve las imágenes ni descarga la evidencia, y no aprueba, borra, crea ni cancela.'],
  ['Operador', 'Todo lo de soporte, más: ver los 3 factores, descargar evidencia, emitir informes, aprobar a mano, crear validaciones y documentos, cancelar y borrar.'],
  ['Superadmin', 'Todo lo anterior, más la gestión de clientes y usuarios.'],
];

// Guía de problemas frecuentes y cómo resolverlos dentro del admin
export function Guia() {
  return (
    <>
      <PageHeader sobretitulo="SOPORTE" titulo="Guía de problemas frecuentes" />
      <p className="max-w-[760px] text-ink-2">
        Para cada problema: cómo reconocerlo en el admin y qué hacer. Empieza por <Link href="/atencion">Por atender</Link>, que junta los casos que necesitan a alguien.
      </p>
      <div className="grid grid-cols-2 gap-4 max-[1100px]:grid-cols-1">
        {CASOS.map((c) => (
          <section key={c.titulo} className="grid content-start gap-2 rounded-2xl border border-line bg-surface px-5 py-4">
            <h2 className="text-[18px]">{c.titulo}</h2>
            <p className="m-0 text-[13px] text-ink-3"><span className="font-semibold text-ink-2">Cómo se ve: </span>{c.senal}</p>
            <ol className="m-0 grid gap-1 pl-5 text-[14px] text-ink">
              {c.pasos.map((p, i) => <li key={i}>{p}</li>)}
            </ol>
          </section>
        ))}
      </div>
      <section className="grid gap-2 rounded-2xl border border-line bg-surface px-5 py-4">
        <h2 className="text-[18px]">Qué puede hacer cada rol</h2>
        <dl className="m-0 grid grid-cols-[120px_1fr] gap-x-4 gap-y-2 text-[14px] max-[560px]:grid-cols-1">
          {ROLES.map(([r, t]) => <div key={r} className="contents"><dt className="font-semibold">{r}</dt><dd className="m-0 text-ink-2">{t}</dd></div>)}
        </dl>
      </section>
    </>
  );
}
