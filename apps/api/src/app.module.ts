import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminController } from './admin/admin.controller.js';
import { AlertasController } from './alertas/alertas.controller.js';
import { AuthController } from './auth/auth.controller.js';
import { AuthGuard } from './auth/auth.guard.js';
import { Publico } from './auth/decoradores.js';
import { ConcursosController } from './concursos/concursos.controller.js';
import { FeedController } from './feed/feed.controller.js';
import { ImportacaoController } from './importacao/importacao.controller.js';
import { InfraModule } from './infra/infra.module.js';
import { MencoesController } from './mencoes/mencoes.controller.js';
import { QuadroController } from './quadro/quadro.controller.js';
import { QuadroService } from './quadro/quadro.service.js';
import { SaudeModule } from './saude/saude.module.js';
import { UsuariosController } from './usuarios/usuarios.controller.js';

export const MENSAGEM_BOAS_VINDAS = 'API do Radar Concurseiro no ar!';

@Publico()
@Controller()
class RaizController {
  @Get()
  boasVindas() {
    return MENSAGEM_BOAS_VINDAS;
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Limita cada cliente a 100 requisições por minuto.
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SEGREDO'),
        signOptions: { expiresIn: '30d' },
      }),
    }),
    InfraModule,
    SaudeModule,
  ],
  controllers: [
    RaizController,
    AuthController,
    UsuariosController,
    FeedController,
    ConcursosController,
    QuadroController,
    MencoesController,
    AlertasController,
    ImportacaoController,
    AdminController,
  ],
  providers: [
    QuadroService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
})
export class AppModule {}
