import { ConsoleLogger, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module.js';

/** Worker sem HTTP: só consome as filas e agenda os jobs. */
// Em produção, logs em JSON com o id do documento/ato em cada etapa (manual, seção 15).
const app = await NestFactory.createApplicationContext(WorkerModule, {
  logger: new ConsoleLogger({ json: process.env.NODE_ENV === 'production' }),
});
app.enableShutdownHooks();
Logger.log('Worker do Radar do Concurseiro em execução', 'Worker');
