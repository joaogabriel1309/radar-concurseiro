import { BullModule } from '@nestjs/bullmq';
import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { criarPrisma } from '@radar/db';
import { Redis } from 'ioredis';
import nodemailer, { type Transporter } from 'nodemailer';

export const PRISMA = Symbol('PRISMA');
export type Prisma = ReturnType<typeof criarPrisma>;
export const REDIS = Symbol('REDIS');

/** Fila do worker usada pela API (aprovação de revisões). */
export const FILA_PROCESSAMENTO = 'processamento';
export const FILAS_MONITORADAS = ['coleta', 'processamento', 'matching', 'alertas', 'manutencao'];

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporte?: Transporter;
  private readonly remetente: string;

  constructor(config: ConfigService) {
    const smtp = config.get<string>('SMTP_URL');
    if (smtp) this.transporte = nodemailer.createTransport(smtp);
    this.remetente = config.get(
      'EMAIL_REMETENTE',
      'Radar do Concurseiro <alertas@radarconcurseiro.com.br>',
    );
  }

  async enviar(para: string, assunto: string, texto: string) {
    if (!this.transporte) {
      // Sem SMTP (desenvolvimento): mostra o e-mail no log, com os links em linhas próprias
      // para o terminal não quebrar nem cortar a URL.
      this.logger.warn(`SMTP_URL não configurado. E-mail para ${para}: ${assunto}`);
      console.log(`\n${texto}\n`);
      return;
    }
    await this.transporte.sendMail({
      from: this.remetente,
      to: para,
      subject: assunto,
      text: texto,
    });
  }
}

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: new Redis(config.get('REDIS_URL', 'redis://localhost:6379'), {
          maxRetriesPerRequest: null,
        }),
      }),
    }),
    ...FILAS_MONITORADAS.map((name) => BullModule.registerQueue({ name })),
  ],
  providers: [
    {
      provide: PRISMA,
      inject: [ConfigService],
      useFactory: (c: ConfigService) => criarPrisma(c.get('DATABASE_URL')),
    },
    {
      provide: REDIS,
      inject: [ConfigService],
      useFactory: (c: ConfigService) =>
        new Redis(c.get<string>('REDIS_URL', 'redis://localhost:6379')),
    },
    EmailService,
  ],
  exports: [PRISMA, REDIS, EmailService, BullModule],
})
export class InfraModule {}
