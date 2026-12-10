import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { config } from '../utils/config';
import { DbService } from '../utils/database';
import { CriptoService } from '../utils/cripto';
import { AlmacenService } from '../utils/almacen';
import { ClienteAuth } from '../interfaces/auth';
import {
  ATENCION_DIAS, ATENCION_HORAS_SIN_TERMINAR, ATENCION_LIMITE, BUSQUEDA_LIMITE, EVENTOS_RECORRIDO, FICHA_LIMITE, RECORRIDO_MAX_EVENTOS,
} from '../data/soporte';
import * as Q from '../queries/soporte';
import { AuditoriaService } from './auditoria';
import { ValidacionesService } from './validaciones';
import { DocumentosService } from './documentos';
import { AdminWebhooksService } from './adminWebhooks';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// texto para ILIKE: los comodines que escriba el operador se buscan literalmente
const patron = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

// Herramientas de soporte de app-admin (todas sobre el cliente elegido en el panel).
// La ficha de la persona y el buscador por RUT trabajan con el hash del RUT: el RUT no se guarda en claro.
@Injectable()
export class SoporteService {
  constructor(
    private db: DbService,
    private cripto: CriptoService,
    private almacen: AlmacenService,
    private audit: AuditoriaService,
    private validaciones: ValidacionesService,
    private docs: DocumentosService,
    private webhooks: AdminWebhooksService,
  ) {}

  // ── buscador único: RUT, nombre, id de validación, documento o firmante, o referencia del cliente ──
  async buscar(c: ClienteAuth, texto: string, actor: string, ip: string) {
    const q = texto.trim();
    if (q.length < 2) throw new BadRequestException('Escribe al menos 2 caracteres');
    // un RUT válido abre la ficha de la persona (el front la pide aparte; aquí no se toca el RUT)
    const rut = /^[\d.\s-]+[\dkK]$/.test(q) ? CriptoService.normalizarRut(q) : null;
    if (rut) return { tipo: 'rut' as const, rut: CriptoService.mascaraRut(rut), validaciones: [], documentos: [] };

    if (UUID.test(q)) {
      const [v, d, f] = await Promise.all([
        this.db.q(Q.VALIDACION_POR_ID, [c.id, q]), this.db.q(Q.DOCUMENTO_POR_ID, [c.id, q]), this.db.q(Q.DOCUMENTO_POR_FIRMANTE, [c.id, q]),
      ]);
      return { tipo: 'id' as const, rut: null, validaciones: v, documentos: [...d, ...f] };
    }
    const [validaciones, documentos] = await Promise.all([
      this.db.q(Q.VALIDACIONES_POR_TEXTO, [c.id, patron(q), q, BUSQUEDA_LIMITE]),
      this.db.q(Q.DOCUMENTOS_POR_TEXTO, [c.id, patron(q), BUSQUEDA_LIMITE]),
    ]);
    await this.audit.registrar('soporte.busqueda', actor, null, ip, { cliente_id: c.id, largo: q.length, validaciones: validaciones.length, documentos: documentos.length });
    return { tipo: 'texto' as const, rut: null, validaciones, documentos };
  }

  // ── ficha de la persona: todas sus validaciones y firmas de documentos ──
  async persona(c: ClienteAuth, rut: string, actor: string, ip: string) {
    const n = CriptoService.normalizarRut(rut);
    if (!n) throw new BadRequestException('RUT inválido (revisa el dígito verificador)');
    const h = this.cripto.hashRut(n);
    const [validaciones, firmas] = await Promise.all([
      this.db.q(Q.VALIDACIONES_DE_PERSONA, [c.id, h, FICHA_LIMITE]),
      this.db.q(Q.FIRMAS_DE_PERSONA, [c.id, h, FICHA_LIMITE]),
    ]);
    await this.audit.registrar('titular.consultado', actor, null, ip, { rut: CriptoService.mascaraRut(n), cliente_id: c.id, validaciones: validaciones.length, firmas: firmas.length });
    const nombre = validaciones.find((v) => v.nombre)?.nombre || firmas.find((f) => f.nombre)?.nombre || null;
    return { rut: CriptoService.mascaraRut(n), nombre, validaciones, firmas };
  }

  // ── casos que necesitan atención ──
  async atencion(c: ClienteAuth) {
    const [sin_terminar, rechazos, firmantes, webhooks] = await Promise.all([
      this.db.q(Q.SIN_TERMINAR, [c.id, ATENCION_HORAS_SIN_TERMINAR, ATENCION_LIMITE]),
      this.db.q(Q.RECHAZOS_RECIENTES, [c.id, ATENCION_DIAS, ATENCION_LIMITE]),
      this.db.q(Q.FIRMANTES_PENDIENTES, [c.id, ATENCION_DIAS, ATENCION_LIMITE]),
      this.webhooks.fallidosDeCliente(c.id, ATENCION_LIMITE),
    ]);
    return { horas_sin_terminar: ATENCION_HORAS_SIN_TERMINAR, dias: ATENCION_DIAS, sin_terminar, rechazos, firmantes, webhooks };
  }

  // ── en qué paso quedó la persona: sesiones de su link en el teléfono, con los eventos que importan a soporte ──
  async recorrido(c: ClienteAuth, id: string) {
    await this.validaciones.fila(c, id);
    const sesiones = await this.db.q(Q.SESIONES_DE_VALIDACION, [id]);
    const eventos = sesiones.length
      ? await this.db.q(Q.EVENTOS_DE_SESIONES, [sesiones.map((s) => s.id), [...EVENTOS_RECORRIDO], RECORRIDO_MAX_EVENTOS])
      : [];
    return { sesiones: sesiones.map((s) => ({ ...s, eventos: eventos.filter((e) => e.sesion_id === s.id).map(({ sesion_id, ...e }) => e) })) };
  }

  // ── link nuevo cuando venció o la persona no terminó ──
  // De un firmante: se reemite por el documento (validación nueva, igual que «Nuevo link» del documento).
  // Suelta: se reabre la misma validación con token, vencimiento y clave nuevos.
  async nuevoEnlace(c: ClienteAuth, id: string, actor: string, ip: string) {
    const v = await this.validaciones.fila(c, id);
    if (v.firmante_id) {
      const f = await this.db.uno(Q.FIRMANTE_DE_VALIDACION, [v.firmante_id]);
      if (!f) throw new NotFoundException('Firmante no encontrado');
      if (f.validacion_id !== v.id) throw new ConflictException('Esta ya no es la validación vigente del firmante: genera el link desde el documento');
      const r = await this.docs.reenviar(c, f.documento_id, f.id, ip, actor);
      return { validacion_id: r.validacion_id, estado: 'creada', url_captura: r.url_captura, expira_en: r.expira_en, nueva: true, documento_id: f.documento_id as string };
    }
    if (!['creada', 'en_captura', 'consentida', 'expirada'].includes(v.estado) || v.resultado || v.evidencia_subida_en)
      throw new ConflictException('Solo se puede generar un link nuevo si la persona no terminó la validación');
    if (['en_captura', 'consentida'].includes(v.estado) && v.sesion_expira && new Date(v.sesion_expira) > new Date())
      throw new ConflictException('La persona está completando la validación en este momento (su sesión sigue abierta)');
    // una subida a medias ya no sirve: se cifró con la clave anterior
    if (v.objeto_clave) await this.almacen.borrar(v.objeto_clave).catch(() => undefined);
    const token = this.cripto.token(32);
    const expira = new Date(Date.now() + config.captura.linkMinutos * 60_000);
    const dek = v.dek_envuelta || this.cripto.envolver(this.cripto.nuevaDek());   // una expirada perdió su clave al vencer
    const ok = await this.db.uno(Q.REABRIR_VALIDACION, [v.id, this.cripto.sha256(token), expira, dek, v.estado]);
    if (!ok) throw new ConflictException('La validación cambió mientras tanto; recarga la página');
    await this.audit.registrar('validacion.enlace_reemitido', actor, v.id, ip, { estado_anterior: v.estado });
    return { validacion_id: v.id, estado: 'creada', url_captura: `${config.urlPublica}/captura/${token}`, expira_en: expira.toISOString(), nueva: false, documento_id: null };
  }

  // ── notas internas de soporte ──
  async notas(c: ClienteAuth, ref: { validacion_id?: string; documento_id?: string }) {
    if (ref.validacion_id) { await this.validaciones.fila(c, ref.validacion_id); return this.db.q(Q.NOTAS_DE_VALIDACION, [c.id, ref.validacion_id]); }
    if (ref.documento_id) { await this.docs.fila(c, ref.documento_id); return this.db.q(Q.NOTAS_DE_DOCUMENTO, [c.id, ref.documento_id]); }
    throw new BadRequestException('Indica la validación o el documento');
  }

  async agregarNota(c: ClienteAuth, d: { validacion_id?: string; documento_id?: string; ticket?: string; texto: string }, autor: string, ip: string) {
    if (!!d.validacion_id === !!d.documento_id) throw new BadRequestException('La nota va en una validación o en un documento');
    if (d.validacion_id) await this.validaciones.fila(c, d.validacion_id);
    else await this.docs.fila(c, d.documento_id!);
    const ticket = d.ticket?.trim() || null;
    const nota = await this.db.uno(Q.INSERTAR_NOTA, [c.id, d.validacion_id ?? null, d.documento_id ?? null, ticket, d.texto.trim(), autor]);
    // en la auditoría queda que se agregó una nota y su ticket, no el texto
    await this.audit.registrar('soporte.nota_agregada', autor, d.validacion_id ?? null, ip, { nota_id: nota!.id, ticket, documento_id: d.documento_id });
    return nota;
  }
}
