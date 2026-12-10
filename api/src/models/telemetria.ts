import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { createHmac } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { DbService } from '../utils/database';
import { config } from '../utils/config';
import { TAM_PAGINA } from '../data/panel';
import { PASOS_TELEMETRIA, TELEMETRIA_MAX_DATOS, TELEMETRIA_MAX_EVENTOS, TELEMETRIA_RETENCION_DIAS } from '../data/telemetria';
import { ListaTelemetriaDto, FiltroTelemetriaDto, TelemetriaDto } from '../schemas/telemetria';
import * as Q from '../queries/telemetria';

const ERRORES = new Set(['error_js', 'error_promesa', 'aviso_error']);
const DIA_MS = 86_400_000;

// Sistema operativo, navegador y modelo a partir del user-agent (lo suficiente para agrupar en el panel)
export function leerUa(ua: string, d: Record<string, unknown>) {
  const v = (re: RegExp) => (ua.match(re) || [])[1]?.replace(/_/g, '.') || '';
  let so = 'Otro';
  if (/iPhone|iPod/.test(ua)) so = `iOS ${v(/OS (\d+[_.]\d+)/)}`;
  else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && d.tipo === 'tablet')) so = `iPadOS ${v(/OS (\d+[_.]\d+)/) || v(/Version\/(\d+\.\d+)/)}`;
  else if (/Android/.test(ua)) so = `Android ${typeof d.so_version === 'string' && d.so_version ? d.so_version.split('.')[0] : v(/Android (\d+)/)}`;
  else if (/Windows NT/.test(ua)) so = 'Windows';
  else if (/CrOS/.test(ua)) so = 'ChromeOS';
  else if (/Mac OS X/.test(ua)) so = 'macOS';
  else if (/Linux/.test(ua)) so = 'Linux';
  const nav =
    /EdgA?\/|EdgiOS/.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /FxiOS|Firefox/.test(ua) ? 'Firefox' : /CriOS/.test(ua) ? 'Chrome' : /Chrome\//.test(ua) ? 'Chrome'
    : /Safari\//.test(ua) ? 'Safari' : 'Otro';
  const VER: Record<string, RegExp> = {
    Chrome: /(?:Chrome|CriOS)\/(\d+)/, Safari: /Version\/(\d+(?:\.\d+)?)/, Edge: /Edg\w*\/(\d+)/, Firefox: /(?:Firefox|FxiOS)\/(\d+)/,
    'Samsung Internet': /SamsungBrowser\/(\d+)/, Opera: /OPR\/(\d+)/,
  };
  const ver = VER[nav] ? v(VER[nav]) : '';
  // Android con UA reducido trae "K" como modelo; el real llega en userAgentData
  const uaModelo = v(/Android [\d.]+; (?:[a-z]{2}-[a-z]{2}; )?([^;)]+?)(?: Build|\))/i);
  const modelo = (typeof d.modelo === 'string' && d.modelo) || (uaModelo && uaModelo !== 'K' ? uaModelo : '') || (/iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : '');
  return { so: so.trim().slice(0, 40), navegador: `${nav}${ver ? ' ' + ver : ''}`.slice(0, 40), modelo: modelo.trim().slice(0, 60) || null };
}

@Injectable()
export class TelemetriaService {
  private log = new Logger('Telemetria');
  constructor(private db: DbService) {}

  // ── teléfono ──
  async registrar(dto: TelemetriaDto, ip: string) {
    const ahora = Date.now();
    const previo = await this.db.uno<{ eventos: number }>(Q.EVENTOS_DE_SESION, [dto.sesion_id]);
    if (previo && previo.eventos >= TELEMETRIA_MAX_EVENTOS) return { ok: true, ignorados: dto.eventos.length };

    const eventos = dto.eventos.map((e) => {
      const t = Date.parse(e.en);
      let datos: string | null = e.datos ? JSON.stringify(e.datos) : null;
      if (datos && datos.length > TELEMETRIA_MAX_DATOS) datos = JSON.stringify({ truncado: true, largo: datos.length });
      return {
        // la hora del teléfono puede estar mal: si se aleja más de un día de la del servidor, se usa la del servidor
        en: new Date(Number.isFinite(t) && Math.abs(t - ahora) < DIA_MS ? t : ahora).toISOString(),
        t_ms: e.t_ms, tipo: e.tipo, paso: e.paso ? e.paso.slice(0, 40) : null, datos,
      };
    });
    const ult = eventos[eventos.length - 1];
    const res = [...dto.eventos].reverse().find((e) => e.tipo === 'resultado')?.datos?.nivel;
    const enviada = dto.eventos.some((e) => e.tipo === 'envio_ok');
    const errores = dto.eventos.filter((e) => ERRORES.has(e.tipo)).length;
    const validacionId = dto.modo === 'firma' ? this.validacionDe(dto.sesion_captura) : null;
    const inicio = eventos.reduce((m, e) => (e.en < m ? e.en : m), ult.en);

    await this.db.tx(async (c) => {
      await c.query(Q.UPSERT_SESION, [
        dto.sesion_id, dto.visitante || null, dto.modo, validacionId, ip ? createHmac('sha256', config.secretoSesion).update(ip).digest('hex').slice(0, 24) : null,
        inicio, ult.en, ult.paso, ['ok', 'warn', 'bad'].includes(String(res)) ? res : null, enviada, errores, eventos.length,
      ]);
      const ini = dto.eventos.find((e) => e.tipo === 'sesion_inicio')?.datos;
      if (ini) {
        const tipo = ['movil', 'tablet', 'escritorio'].includes(String(ini.tipo)) ? String(ini.tipo) : null;
        const u = leerUa(String(ini.ua || ''), ini);
        await c.query(Q.DISPOSITIVO_SESION, [dto.sesion_id, JSON.stringify(ini), tipo, u.so, u.navegador, u.modelo]);
      }
      await c.query(Q.INSERTAR_EVENTOS, [dto.sesion_id, eventos.map((e) => e.en), eventos.map((e) => e.t_ms), eventos.map((e) => e.tipo), eventos.map((e) => e.paso), eventos.map((e) => e.datos)]);
    });
    return { ok: true };
  }

  // la sesión de captura (JWT emitido al canjear el link) prueba a qué validación pertenece; no se confía en un id enviado por el teléfono
  private validacionDe(token?: string | null): string | null {
    if (!token) return null;
    try {
      const p = jwt.verify(token, config.secretoSesion, { algorithms: ['HS256'], audience: 'captura', ignoreExpiration: true }) as jwt.JwtPayload;
      // los últimos eventos pueden llegar después de que venza la sesión, pero no días después
      if (!p.iat || Date.now() / 1000 - p.iat > 2 * 86_400) return null;
      return /^[0-9a-f-]{36}$/i.test(String(p.sub)) ? String(p.sub) : null;
    } catch { return null; }
  }

  @Cron('40 3 * * *')
  async purgar() {
    let total = 0;
    for (let i = 0; i < 50; i++) {
      const r = await this.db.pool.query(Q.BORRAR_VENCIDAS, [TELEMETRIA_RETENCION_DIAS]);
      total += r.rowCount || 0;
      if (!r.rowCount) break;
    }
    if (total) this.log.log(`Telemetría vencida, sesiones eliminadas: ${total}`);
  }

  // ── panel ──
  private filtro(f: ListaTelemetriaDto) {
    const params: unknown[] = [], conds: string[] = [];
    const agregar = (sql: string, v: unknown) => { params.push(v); conds.push(sql.replace('?', `$${params.length}`)); };
    if (f.desde) agregar('s.iniciada_en >= ?', f.desde);
    if (f.hasta) agregar('s.iniciada_en <= ?', f.hasta);
    if (f.modo) agregar('s.modo = ?', f.modo);
    if (f.tipo) agregar('s.tipo_dispositivo = ?', f.tipo);
    if (f.validacion_id) agregar('s.validacion_id = ?', f.validacion_id);
    if (f.resultado === 'sin') conds.push('s.resultado is null');
    else if (f.resultado) agregar('s.resultado = ?', f.resultado);
    return { w: conds.join(' and ') || 'true', params };
  }

  async resumen(f: FiltroTelemetriaDto) {
    const { w, params } = this.filtro(f);
    const q = <T extends object = any>(sql: string) => this.db.q<T>(sql, params);
    const [[tot], tipo, so, navegador, modelo, modo, emb, dur, aband, [fac], err, dias] = await Promise.all([
      q(Q.totales(w)), q(Q.porGrupo('tipo_dispositivo', w)), q(Q.porGrupo('so', w)), q(Q.porGrupo('navegador', w)), q(Q.porGrupo('modelo', w)),
      q(Q.porGrupo('modo', w)), q<{ paso: string; sesiones: number; entradas: number }>(Q.embudo(w)),
      q<{ paso: string; mediana_ms: number; p90_ms: number }>(Q.duraciones(w)), q(Q.abandonos(w)), q(Q.factores(w)), q(Q.errores(w)), q(Q.porDia(w)),
    ]);
    // embudo en el orden del flujo; «inicio» son todas las sesiones (no hay evento de paso al abrir)
    const pasos = [...PASOS_TELEMETRIA, ...emb.map((e) => e.paso).filter((p) => !(PASOS_TELEMETRIA as readonly string[]).includes(p))];
    const embudo = pasos.map((p) => {
      const e = emb.find((x) => x.paso === p), d = dur.find((x) => x.paso === p);
      return { paso: p, sesiones: p === 'inicio' ? tot.sesiones : e?.sesiones || 0, entradas: e?.entradas || 0, mediana_ms: d?.mediana_ms ?? null, p90_ms: d?.p90_ms ?? null };
    }).filter((x) => x.sesiones || x.paso === 'inicio');
    return { totales: tot, grupos: { tipo, so, navegador, modelo, modo }, embudo, abandonos: aband, factores: fac, errores: err, dias };
  }

  async listar(f: ListaTelemetriaDto) {
    const { w, params } = this.filtro(f);
    const pagina = Math.max(1, f.pagina || 1);
    const filas = await this.db.q(Q.listarSesiones(w, TAM_PAGINA + 1, (pagina - 1) * TAM_PAGINA), params);
    return { pagina, tam: TAM_PAGINA, hay_mas: filas.length > TAM_PAGINA, filas: filas.slice(0, TAM_PAGINA) };
  }

  async detalle(id: string) {
    const s = await this.db.uno(Q.SESION, [id]);
    if (!s) throw new NotFoundException('No existe esa sesión');
    delete s.ip_hash; delete s.visitante;
    return { sesion: s, eventos: await this.db.q(Q.EVENTOS_SESION, [id]) };
  }
}
