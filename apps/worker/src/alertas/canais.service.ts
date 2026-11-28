import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { TipoCanal } from '@radar/shared';
import nodemailer, { type Transporter } from 'nodemailer';
import * as webpush from 'web-push';

export interface Mensagem {
  titulo: string;
  texto: string;
  url?: string | null;
}

/** Canal desativado pelo destino (push expirado, chat bloqueado): não adianta tentar de novo. */
export class DestinoInvalido extends Error {}

@Injectable()
export class CanaisService {
  private readonly logger = new Logger(CanaisService.name);
  private readonly urlWeb: string;
  private readonly email?: Transporter;
  private readonly remetente: string;
  private readonly tokenTelegram?: string;
  private readonly pushConfigurado: boolean;

  constructor(config: ConfigService) {
    this.urlWeb = config.get('WEB_URL', 'http://localhost:3000');
    const smtp = config.get<string>('SMTP_URL');
    if (smtp) this.email = nodemailer.createTransport(smtp);
    this.remetente = config.get(
      'EMAIL_REMETENTE',
      'Radar do Concurseiro <alertas@radarconcurseiro.com.br>',
    );
    this.tokenTelegram = config.get('TELEGRAM_BOT_TOKEN');

    const publica = config.get<string>('VAPID_PUBLICA');
    const privada = config.get<string>('VAPID_PRIVADA');
    this.pushConfigurado = !!publica && !!privada;
    if (publica && privada)
      webpush.setVapidDetails(
        config.get('VAPID_ASSUNTO', 'mailto:alertas@radarconcurseiro.com.br'),
        publica,
        privada,
      );
  }

  disponivel(tipo: TipoCanal): boolean {
    return tipo === 'email'
      ? !!this.email
      : tipo === 'telegram'
        ? !!this.tokenTelegram
        : this.pushConfigurado;
  }

  private link(url?: string | null) {
    if (!url) return null;
    return url.startsWith('http') ? url : `${this.urlWeb}${url}`;
  }

  async enviar(tipo: TipoCanal, destino: string, mensagem: Mensagem) {
    if (!this.disponivel(tipo)) throw new Error(`Canal ${tipo} não configurado`);
    const link = this.link(mensagem.url);

    if (tipo === 'email') {
      await this.email!.sendMail({
        from: this.remetente,
        to: destino,
        subject: mensagem.titulo,
        text: [mensagem.texto, link && `\nConfira na fonte oficial: ${link}`]
          .filter(Boolean)
          .join('\n'),
      });
      return;
    }

    if (tipo === 'telegram') {
      const texto = [mensagem.titulo, mensagem.texto, link && `Confira na fonte oficial: ${link}`]
        .filter(Boolean)
        .join('\n\n');
      const resposta = await fetch(
        `https://api.telegram.org/bot${this.tokenTelegram}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: destino, text: texto.slice(0, 4000) }),
        },
      );
      if (resposta.status === 403) throw new DestinoInvalido('Usuário bloqueou o bot');
      if (!resposta.ok) throw new Error(`Telegram ${resposta.status}: ${await resposta.text()}`);
      return;
    }

    try {
      await webpush.sendNotification(
        JSON.parse(destino),
        JSON.stringify({
          titulo: mensagem.titulo,
          texto: mensagem.texto.slice(0, 300),
          url: link ?? this.urlWeb,
        }),
      );
    } catch (erro) {
      const status = (erro as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) throw new DestinoInvalido('Inscrição de push expirada');
      throw erro;
    }
  }
}
