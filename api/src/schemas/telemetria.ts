import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsISO8601, IsObject, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateNested } from 'class-validator';
import { MODOS_TELEMETRIA, TIPOS_DISPOSITIVO } from '../data/telemetria';

// ── teléfono (público) ──
class EventoDto {
  @IsString() @Matches(/^[a-z0-9_]{1,40}$/) tipo: string;
  @IsOptional() @IsString() @MaxLength(40) paso?: string | null;
  @IsISO8601() en: string;
  @IsInt() @Min(0) @Max(86_400_000) t_ms: number;
  @IsOptional() @IsObject() datos?: Record<string, unknown> | null;
}

export class TelemetriaDto {
  @IsUUID() sesion_id: string;
  @IsOptional() @IsUUID() visitante?: string | null;
  @IsIn([...MODOS_TELEMETRIA]) modo: string;
  @IsOptional() @IsString() @MaxLength(2000) sesion_captura?: string | null;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => EventoDto) eventos: EventoDto[];
}

// ── panel ──
export class FiltroTelemetriaDto {
  @IsOptional() @IsISO8601() desde?: string;
  @IsOptional() @IsISO8601() hasta?: string;
  @IsOptional() @IsIn([...MODOS_TELEMETRIA]) modo?: string;
  @IsOptional() @IsIn([...TIPOS_DISPOSITIVO]) tipo?: string;
}

export class ListaTelemetriaDto extends FiltroTelemetriaDto {
  @IsOptional() @IsUUID() validacion_id?: string;
  @IsOptional() @IsIn(['ok', 'warn', 'bad', 'sin']) resultado?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10000) pagina?: number;
}
