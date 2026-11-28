import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module.js';

/** Worker sem HTTP: só consome as filas e agenda os jobs. */
const app = await NestFactory.createApplicationContext(WorkerModule);
app.enableShutdownHooks();
Logger.log('Worker do Radar do Concurseiro em execução', 'Worker');
