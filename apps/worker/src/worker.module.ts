import { BullModule } from '@nestjs/bullmq';
import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { criarPrisma } from '@radar/db';
import { Redis } from 'ioredis';
import { AgendadorService } from './agendador.service.js';
import { AlertasProcessor } from './alertas/alertas.processor.js';
import { AlertasService } from './alertas/alertas.service.js';
import { CanaisService } from './alertas/canais.service.js';
import { ColetaProcessor } from './coleta/coleta.processor.js';
import { FILAS } from './config.js';
import { ArmazenamentoService } from './infra/armazenamento.service.js';
import { PRISMA } from './infra/prisma.js';
import { ManutencaoProcessor } from './manutencao/manutencao.processor.js';
import { MatchingProcessor } from './matching/matching.processor.js';
import { ConcursosService } from './processamento/concursos.service.js';
import { IaService } from './processamento/ia.service.js';
import { ProcessamentoProcessor } from './processamento/processamento.processor.js';
import { QuadroService } from './processamento/quadro.service.js';

@Global()
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: new Redis(config.get('REDIS_URL', 'redis://localhost:6379'), {
          maxRetriesPerRequest: null,
        }),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 60_000 },
          removeOnComplete: { age: 7 * 86_400 },
          removeOnFail: { age: 30 * 86_400 },
        },
      }),
    }),
    ...Object.values(FILAS).map((name) => BullModule.registerQueue({ name })),
  ],
  providers: [
    {
      provide: PRISMA,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => criarPrisma(config.get('DATABASE_URL')),
    },
    ArmazenamentoService,
    AgendadorService,
    IaService,
    QuadroService,
    ConcursosService,
    AlertasService,
    CanaisService,
    ColetaProcessor,
    ProcessamentoProcessor,
    MatchingProcessor,
    AlertasProcessor,
    ManutencaoProcessor,
  ],
})
export class WorkerModule {}
