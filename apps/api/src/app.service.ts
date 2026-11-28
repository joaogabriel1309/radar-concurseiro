import { Injectable } from '@nestjs/common';

export const MENSAGEM_BOAS_VINDAS = 'API do Radar Concurseiro no ar!';

@Injectable()
export class AppService {
  obterBoasVindas(): string {
    return MENSAGEM_BOAS_VINDAS;
  }
}
