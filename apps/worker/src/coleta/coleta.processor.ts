import { createHash } from 'node:crypto';
import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  baixarArquivo,
  entrarInlabs,
  listarEdicoesAmm,
  listarEdicoesDou,
  listarEdicoesIomat,
  type EdicaoDisponivel,
  type IdFonte,
} from '@radar/parsers';
import type { Job, Queue } from 'bullmq';
import { FILAS, hojeEmCuiaba } from '../config.js';
import { ArmazenamentoService } from '../infra/armazenamento.service.js';
import { PRISMA, type Prisma } from '../infra/prisma.js';

interface DadosColeta {
  fonte: IdFonte;
  /** AAAA-MM-DD; padrão: hoje em Cuiabá. */
  data?: string;
}

/** Etapa 1 do pipeline: baixa as edições novas e grava em `documento` (manual, seção 8.1). */
@Processor(FILAS.coleta)
export class ColetaProcessor extends WorkerHost {
  private readonly logger = new Logger(ColetaProcessor.name);

  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    private readonly armazenamento: ArmazenamentoService,
    private readonly config: ConfigService,
    @InjectQueue(FILAS.processamento) private readonly processamento: Queue,
  ) {
    super();
  }

  async process(job: Job<DadosColeta>) {
    const { fonte } = job.data;
    const data = job.data.data ?? hojeEmCuiaba();
    const fonteAtiva = await this.prisma.fonte.findUnique({ where: { id: fonte } });
    if (!fonteAtiva?.ativa) return { ignorada: true };

    const { edicoes, cabecalhos } = await this.listar(fonte, data);
    let novos = 0;
    for (const edicao of edicoes) {
      if (await this.baixar(edicao, data, cabecalhos)) novos++;
    }
    await this.prisma.fonte.update({ where: { id: fonte }, data: { ultimaColeta: new Date() } });
    this.logger.log(`${fonte} ${data}: ${edicoes.length} arquivos, ${novos} novos`);
    return { arquivos: edicoes.length, novos };
  }

  private async listar(fonte: IdFonte, data: string) {
    if (fonte === 'iomat') return { edicoes: await listarEdicoesIomat(data), cabecalhos: {} };
    if (fonte === 'amm') return { edicoes: await listarEdicoesAmm(data), cabecalhos: {} };

    const email = this.config.get<string>('INLABS_EMAIL');
    const senha = this.config.get<string>('INLABS_SENHA');
    if (!email || !senha) {
      this.logger.warn('INLABS_EMAIL/INLABS_SENHA não configurados: coleta do DOU ignorada');
      return { edicoes: [], cabecalhos: {} };
    }
    return { edicoes: listarEdicoesDou(data), cabecalhos: await entrarInlabs(email, senha) };
  }

  /** Retorna true se o arquivo é novo. Mesmo hash = nada a reprocessar (idempotência). */
  private async baixar(edicao: EdicaoDisponivel, data: string, cabecalhos: Record<string, string>) {
    let conteudo: Uint8Array;
    try {
      conteudo = await baixarArquivo(edicao.url, cabecalhos);
    } catch (erro) {
      // No DOU, seções extras sem edição no dia respondem 404.
      if (edicao.fonte === 'dou' && String(erro).startsWith('Error: 404')) return false;
      throw erro;
    }
    if (edicao.formato === 'zip' && conteudo.length < 100) return false;

    const hash = createHash('sha256').update(conteudo).digest('hex');
    const existente = await this.prisma.documento.findUnique({ where: { hashSha256: hash } });
    if (existente) return false;

    const caminho = `${edicao.fonte}/${data}/${edicao.edicao}.${edicao.formato}`;
    await this.armazenamento.salvar(
      caminho,
      conteudo,
      edicao.formato === 'pdf' ? 'application/pdf' : 'application/zip',
    );
    const documento = await this.prisma.documento.create({
      data: {
        fonteId: edicao.fonte,
        dataEdicao: new Date(`${data}T00:00:00Z`),
        edicao: edicao.edicao,
        hashSha256: hash,
        urlOrigem: edicao.url,
        caminhoArquivo: caminho,
      },
    });
    await this.processamento.add(
      'processar-documento',
      { documentoId: documento.id },
      { jobId: `doc-${documento.id}` },
    );
    return true;
  }
}
