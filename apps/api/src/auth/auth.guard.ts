import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { UsuarioToken } from './decoradores.js';

/** Exige token em todas as rotas, exceto as marcadas com @Publico(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const alvos = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>('publico', alvos)) return true;

    const requisicao = ctx.switchToHttp().getRequest();
    const [tipo, token] = (requisicao.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) throw new UnauthorizedException('Faça login para continuar');

    try {
      const dados = await this.jwt.verifyAsync<{ sub: string; papel: UsuarioToken['papel'] }>(
        token,
      );
      requisicao.usuario = { id: dados.sub, papel: dados.papel } satisfies UsuarioToken;
    } catch {
      throw new UnauthorizedException('Sessão expirada, entre novamente');
    }

    if (
      this.reflector.getAllAndOverride<boolean>('admin', alvos) &&
      requisicao.usuario.papel !== 'admin'
    ) {
      throw new ForbiddenException('Acesso restrito ao administrador');
    }
    return true;
  }
}
