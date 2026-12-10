export type RolAdmin = 'superadmin' | 'operador' | 'soporte';

export interface IAdmin {
  usuario: string;
  rol: RolAdmin;
}

export interface ILogin {
  usuario: string;
  clave: string;
}
