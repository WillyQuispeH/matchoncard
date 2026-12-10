import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { AdminGuard } from '../middlewares/adminAuth';
import { Admin, ClienteId, Ip } from '../middlewares/decorators';
import { AdminSesion } from '../interfaces/auth';
import { BuscarDto, NotasDto, NuevaNotaDto, PersonaDto } from '../schemas/soporte';
import { PanelService } from '../models/panel';
import { SoporteService } from '../models/soporte';

// Herramientas de soporte de app-admin sobre el cliente elegido (cabecera X-Cliente). Las usan todos los roles, también soporte.
@Controller('admin/api/soporte')
@UseGuards(AdminGuard)
export class AdminSoporteController {
  constructor(private panel: PanelService, private svc: SoporteService) {}

  @Post('buscar')
  @HttpCode(200)
  async buscar(@ClienteId() cid: string, @Admin() a: AdminSesion, @Body() dto: BuscarDto, @Ip() ip: string) {
    return this.svc.buscar(await this.panel.cliente(cid), dto.q, `admin:${a.usuario}`, ip);
  }

  @Post('persona')
  @HttpCode(200)
  async persona(@ClienteId() cid: string, @Admin() a: AdminSesion, @Body() dto: PersonaDto, @Ip() ip: string) {
    return this.svc.persona(await this.panel.cliente(cid), dto.rut, `admin:${a.usuario}`, ip);
  }

  @Get('atencion')
  async atencion(@ClienteId() cid: string) { return this.svc.atencion(await this.panel.cliente(cid)); }

  @Get('validaciones/:id/recorrido')
  async recorrido(@ClienteId() cid: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.svc.recorrido(await this.panel.cliente(cid), id);
  }

  // link nuevo cuando venció o la persona no terminó (también lo puede hacer el rol soporte)
  @Post('validaciones/:id/enlace')
  @HttpCode(200)
  async enlace(@ClienteId() cid: string, @Admin() a: AdminSesion, @Param('id', new ParseUUIDPipe()) id: string, @Ip() ip: string) {
    return this.svc.nuevoEnlace(await this.panel.cliente(cid), id, `admin:${a.usuario}`, ip);
  }

  @Get('notas')
  async notas(@ClienteId() cid: string, @Query() q: NotasDto) { return this.svc.notas(await this.panel.cliente(cid), q); }

  @Post('notas')
  async agregarNota(@ClienteId() cid: string, @Admin() a: AdminSesion, @Body() dto: NuevaNotaDto, @Ip() ip: string) {
    return this.svc.agregarNota(await this.panel.cliente(cid), dto, `admin:${a.usuario}`, ip);
  }
}
