import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AdminGuard } from '../middlewares/adminAuth';
import { Ip } from '../middlewares/decorators';
import { FiltroTelemetriaDto, ListaTelemetriaDto, TelemetriaDto } from '../schemas/telemetria';
import { TelemetriaService } from '../models/telemetria';

// Pasos de la captura que envía el teléfono (public/captura/telemetria.js en "app"). Público: también lo usa /demo, sin sesión.
@Controller('v1/telemetria')
export class TelemetriaController {
  constructor(private svc: TelemetriaService) {}

  @Post()
  @HttpCode(202)
  @Throttle({ default: { limit: 90, ttl: 60_000 } })
  registrar(@Body() dto: TelemetriaDto, @Ip() ip: string) {
    return this.svc.registrar(dto, ip);
  }
}

// Panel (app-admin): solo lectura
@Controller('admin/api/telemetria')
@UseGuards(AdminGuard)
export class AdminTelemetriaController {
  constructor(private svc: TelemetriaService) {}

  @Get('resumen')
  resumen(@Query() q: FiltroTelemetriaDto) { return this.svc.resumen(q); }

  @Get('sesiones')
  listar(@Query() q: ListaTelemetriaDto) { return this.svc.listar(q); }

  @Get('sesiones/:id')
  detalle(@Param('id', new ParseUUIDPipe()) id: string) { return this.svc.detalle(id); }
}
