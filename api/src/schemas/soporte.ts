import { IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { NOTA_MAX, TICKET_MAX } from '../data/soporte';

// El buscador y la ficha van por POST: el RUT o el nombre no quedan en la URL (ni en los logs del proxy).
export class BuscarDto {
  @IsString() @Length(2, 120) q: string;
}

export class PersonaDto {
  @IsString() @Length(3, 14) rut: string;
}

export class NotasDto {
  @IsOptional() @IsUUID() validacion_id?: string;
  @IsOptional() @IsUUID() documento_id?: string;
}

export class NuevaNotaDto extends NotasDto {
  @IsOptional() @IsString() @MaxLength(TICKET_MAX) ticket?: string;
  @IsString() @Length(1, NOTA_MAX) texto: string;
}
