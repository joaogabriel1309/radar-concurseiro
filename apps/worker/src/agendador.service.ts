import { InjectQueue } from '@nestjs/bullmq';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { FILAS, FUSO } from './config.js';

/** Jobs agendados no horário de Cuiabá (manual, seção 6.4). Ajuste após observar as fontes. */
const AGENDA = [
  {
    fila: FILAS.coleta,
    nome: 'coletar',
    id: 'coletar-dou',
    cron: '30 6 * * 1-5',
    dados: { fonte: 'dou' },
  },
  {
    fila: FILAS.coleta,
    nome: 'coletar',
    id: 'coletar-dou-extra',
    cron: '0 12 * * 1-5',
    dados: { fonte: 'dou' },
  },
  {
    fila: FILAS.coleta,
    nome: 'coletar',
    id: 'coletar-iomat',
    cron: '0 7,14 * * 1-5',
    dados: { fonte: 'iomat' },
  },
  {
    fila: FILAS.coleta,
    nome: 'coletar',
    id: 'coletar-amm',
    cron: '30 7 * * 1-5',
    dados: { fonte: 'amm' },
  },
  {
    fila: FILAS.coleta,
    nome: 'coletar',
    id: 'coletar-amm-tarde',
    cron: '0 15 * * 1-5',
    dados: { fonte: 'amm' },
  },
  {
    fila: FILAS.alertas,
    nome: 'enviar-pendentes',
    id: 'enviar-alertas',
    cron: '*/5 * * * *',
    dados: {},
  },
  {
    fila: FILAS.alertas,
    nome: 'resumo-diario',
    id: 'resumo-diario',
    cron: '0 19 * * *',
    dados: {},
  },
  {
    fila: FILAS.manutencao,
    nome: 'vigiar-prazos',
    id: 'vigiar-prazos',
    cron: '0 8 * * *',
    dados: {},
  },
  {
    fila: FILAS.manutencao,
    nome: 'saude-fontes',
    id: 'saude-fontes',
    cron: '0 18 * * 1-5',
    dados: {},
  },
] as const;

@Injectable()
export class AgendadorService implements OnModuleInit {
  private readonly logger = new Logger(AgendadorService.name);
  private readonly filas: Record<string, Queue>;

  constructor(
    @InjectQueue(FILAS.coleta) coleta: Queue,
    @InjectQueue(FILAS.alertas) alertas: Queue,
    @InjectQueue(FILAS.manutencao) manutencao: Queue,
  ) {
    this.filas = {
      [FILAS.coleta]: coleta,
      [FILAS.alertas]: alertas,
      [FILAS.manutencao]: manutencao,
    };
  }

  async onModuleInit() {
    for (const tarefa of AGENDA) {
      await this.filas[tarefa.fila]!.upsertJobScheduler(
        tarefa.id,
        { pattern: tarefa.cron, tz: FUSO },
        { name: tarefa.nome, data: tarefa.dados },
      );
    }
    this.logger.log(`${AGENDA.length} jobs agendados (${FUSO})`);
  }
}
