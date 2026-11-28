import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';

export interface UsuarioToken {
  id: string;
  papel: 'usuario' | 'admin';
}

/** Rota aberta, sem login. */
export const Publico = () => SetMetadata('publico', true);

/** Rota só para administradores (painel de revisão). */
export const SomenteAdmin = () => SetMetadata('admin', true);

/** Usuário logado, extraído do token. */
export const Usuario = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): UsuarioToken => ctx.switchToHttp().getRequest().usuario,
);
