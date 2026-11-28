import { createHash, randomBytes } from 'node:crypto';
import { Body, Controller, Inject, Post, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { esquemaLogin, esquemaVerificarLogin } from '@radar/shared';
import type { z } from 'zod';
import { EmailService, PRISMA, type Prisma } from '../infra/infra.module.js';
import { Publico } from './decoradores.js';

const VALIDADE_LINK_MINUTOS = 15;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/** Login por e-mail com link mágico (F1). */
@Publico()
@Controller('auth')
export class AuthController {
  private readonly admins: string[];

  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    private readonly jwt: JwtService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {
    this.admins = (config.get<string>('ADMIN_EMAILS') ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  }

  /** Envia o link de acesso; cria a conta no primeiro login. */
  @Post('login')
  async login(@Body({ schema: esquemaLogin }) { email }: z.infer<typeof esquemaLogin>) {
    const endereco = email.toLowerCase();
    const usuario = await this.prisma.usuario.upsert({
      where: { email: endereco },
      update: {},
      create: { email: endereco, papel: this.admins.includes(endereco) ? 'admin' : 'usuario' },
    });

    const token = randomBytes(32).toString('base64url');
    await this.prisma.linkMagico.create({
      data: {
        usuarioId: usuario.id,
        tokenHash: hash(token),
        expiraEm: new Date(Date.now() + VALIDADE_LINK_MINUTOS * 60_000),
      },
    });

    const link = `${this.config.get('WEB_URL', 'http://localhost:3000')}/entrar/verificar?token=${token}`;
    await this.email.enviar(
      endereco,
      'Seu link de acesso ao Radar do Concurseiro',
      `Clique para entrar (vale por ${VALIDADE_LINK_MINUTOS} minutos):\n${link}\n\nSe não foi você, ignore este e-mail.`,
    );
    return { enviado: true };
  }

  /** Troca o link mágico por um token de sessão. */
  @Post('verify')
  async verificar(
    @Body({ schema: esquemaVerificarLogin }) { token }: z.infer<typeof esquemaVerificarLogin>,
  ) {
    const link = await this.prisma.linkMagico.findUnique({
      where: { tokenHash: hash(token) },
      include: { usuario: true },
    });
    if (!link || link.usadoEm || link.expiraEm < new Date())
      throw new UnauthorizedException('Link inválido ou expirado');

    await this.prisma.linkMagico.update({ where: { id: link.id }, data: { usadoEm: new Date() } });
    const { usuario } = link;
    const papel = this.admins.includes(usuario.email) ? 'admin' : usuario.papel;
    if (papel !== usuario.papel)
      await this.prisma.usuario.update({ where: { id: usuario.id }, data: { papel } });

    return {
      token: await this.jwt.signAsync({ sub: usuario.id, papel }),
      usuario: {
        id: usuario.id,
        email: usuario.email,
        papel,
        nomeInscricao: usuario.nomeInscricao,
      },
    };
  }
}
