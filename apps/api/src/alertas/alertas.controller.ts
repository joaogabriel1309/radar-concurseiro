import { randomInt } from 'node:crypto';
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Inject,
  Logger,
  Param,
  Post,
  Put,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { esquemaCanalPush, esquemaPreferenciasAlerta, TIPOS_ALERTA } from '@radar/shared';
import type { Redis } from 'ioredis';
import { z } from 'zod';
import { Publico, Usuario, type UsuarioToken } from '../auth/decoradores.js';
import { PRISMA, REDIS, type Prisma } from '../infra/infra.module.js';

const VALIDADE_CODIGO_TELEGRAM = 15 * 60;

/** Preferências de alerta e canais de envio (F6). */
@Controller()
export class AlertasController {
  private readonly logger = new Logger(AlertasController.name);

  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly config: ConfigService,
  ) {}

  @Get('alertas')
  recentes(@Usuario() { id }: UsuarioToken) {
    return this.prisma.alerta.findMany({
      where: { usuarioId: id, tipo: { not: 'concurso_novo' } },
      orderBy: { criadoEm: 'desc' },
      take: 50,
    });
  }

  /** Canais por tipo de alerta, já com os padrões da seção 12 aplicados. */
  @Get('alertas/preferencias')
  async preferencias(@Usuario() { id }: UsuarioToken) {
    const { preferenciasAlerta } = await this.prisma.usuario.findUniqueOrThrow({ where: { id } });
    const salvas = preferenciasAlerta as Record<string, string[]>;
    return Object.fromEntries(
      Object.entries(TIPOS_ALERTA).map(([tipo, info]) => [
        tipo,
        { nome: info.nome, prioridade: info.prioridade, canais: salvas[tipo] ?? info.canais },
      ]),
    );
  }

  @Put('alertas/preferencias')
  async salvarPreferencias(
    @Usuario() { id }: UsuarioToken,
    @Body({ schema: esquemaPreferenciasAlerta })
    preferencias: z.infer<typeof esquemaPreferenciasAlerta>,
  ) {
    await this.prisma.usuario.update({ where: { id }, data: { preferenciasAlerta: preferencias } });
    return preferencias;
  }

  @Get('canais')
  canais(@Usuario() { id }: UsuarioToken) {
    return this.prisma.canalUsuario.findMany({
      where: { usuarioId: id, ativo: true },
      select: { id: true, tipo: true, criadoEm: true },
    });
  }

  /** Chave pública VAPID para o navegador assinar o push. */
  @Publico()
  @Get('canais/push/chave')
  chavePush() {
    return { chave: this.config.get<string>('VAPID_PUBLICA') ?? null };
  }

  @Post('canais/push')
  async registrarPush(
    @Usuario() { id }: UsuarioToken,
    @Body({ schema: esquemaCanalPush }) inscricao: z.infer<typeof esquemaCanalPush>,
  ) {
    const destino = JSON.stringify(inscricao);
    await this.prisma.canalUsuario.upsert({
      where: { usuarioId_tipo_destino: { usuarioId: id, tipo: 'push', destino } },
      update: { ativo: true },
      create: { usuarioId: id, tipo: 'push', destino },
    });
    return { registrado: true };
  }

  /** Gera o link para vincular o chat do Telegram: t.me/<bot>?start=<código>. */
  @Post('canais/telegram')
  async vincularTelegram(@Usuario() { id }: UsuarioToken) {
    const bot = this.config.get<string>('TELEGRAM_BOT_USUARIO');
    const codigo = `${randomInt(10 ** 9, 10 ** 10)}`;
    await this.redis.set(`telegram:${codigo}`, id, 'EX', VALIDADE_CODIGO_TELEGRAM);
    return { codigo, link: bot ? `https://t.me/${bot}?start=${codigo}` : null };
  }

  @Delete('canais/:id')
  async remover(@Usuario() u: UsuarioToken, @Param('id', { schema: z.uuid() }) id: string) {
    // LGPD: dados do canal são apagados ao desativar.
    await this.prisma.canalUsuario.deleteMany({ where: { id, usuarioId: u.id } });
    return { removido: true };
  }

  /** Webhook do bot: recebe "/start <código>" e grava o chat_id do usuário. */
  @Publico()
  @Post('webhooks/telegram')
  async webhookTelegram(
    @Headers('x-telegram-bot-api-secret-token') segredo: string | undefined,
    @Body() atualizacao: { message?: { text?: string; chat?: { id: number } } },
  ) {
    if (!segredo || segredo !== this.config.get('TELEGRAM_WEBHOOK_SEGREDO'))
      throw new UnauthorizedException();
    const texto = atualizacao.message?.text ?? '';
    const chat = atualizacao.message?.chat?.id;
    const codigo = /^\/start\s+(\d{10})$/.exec(texto.trim())?.[1];
    if (!chat || !codigo) return { ok: true };

    const usuarioId = await this.redis.getdel(`telegram:${codigo}`);
    const resposta = usuarioId
      ? 'Pronto! Você vai receber os alertas do Radar do Concurseiro por aqui.'
      : 'Código inválido ou expirado. Gere um novo link no Radar do Concurseiro.';
    if (usuarioId) {
      await this.prisma.canalUsuario.upsert({
        where: { usuarioId_tipo_destino: { usuarioId, tipo: 'telegram', destino: String(chat) } },
        update: { ativo: true },
        create: { usuarioId, tipo: 'telegram', destino: String(chat) },
      });
    }
    await fetch(
      `https://api.telegram.org/bot${this.config.get('TELEGRAM_BOT_TOKEN')}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chat, text: resposta }),
      },
    ).catch((erro) => this.logger.error(`Resposta ao Telegram falhou: ${String(erro)}`));
    return { ok: true };
  }
}
