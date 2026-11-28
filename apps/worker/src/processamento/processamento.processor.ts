import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  completarComOcr,
  extrairTextoPdf,
  filtrarAto,
  ocrDisponivel,
  parsearZipDou,
  segmentarAmm,
  segmentarIomat,
  type AtoSegmentado,
} from '@radar/parsers';
import { esquemaExtracao, precisaRevisao, type Extracao } from '@radar/shared';
import type { Job, Queue } from 'bullmq';
import { FILAS } from '../config.js';
import { ArmazenamentoService } from '../infra/armazenamento.service.js';
import { PRISMA, type Prisma } from '../infra/prisma.js';
import { ConcursosService } from './concursos.service.js';
import { IaService } from './ia.service.js';
import { QuadroService } from './quadro.service.js';

/** Eventos cujo efeito depende de encontrar o nome do usuário no ato. */
const EVENTOS_COM_NOMES = new Set(['resultado_final', 'homologacao', 'nomeacao', 'convocacao']);

/** Etapas 2 a 5 do pipeline (manual, seção 8). */
@Processor(FILAS.processamento, { concurrency: 4 })
export class ProcessamentoProcessor extends WorkerHost {
  private readonly logger = new Logger(ProcessamentoProcessor.name);
  private comOcr?: boolean;

  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    private readonly armazenamento: ArmazenamentoService,
    private readonly ia: IaService,
    private readonly concursos: ConcursosService,
    private readonly quadro: QuadroService,
    @InjectQueue(FILAS.processamento) private readonly fila: Queue,
    @InjectQueue(FILAS.matching) private readonly matching: Queue,
  ) {
    super();
  }

  async process(job: Job) {
    switch (job.name) {
      case 'processar-documento':
        return this.processarDocumento(job.data.documentoId);
      case 'analisar-ato':
        return this.analisarAto(job.data.atoId);
      case 'registrar-ato':
        return this.registrarAto(job.data.atoId);
    }
  }

  /** Extrai texto, segmenta em atos e aplica o filtro barato. */
  private async processarDocumento(documentoId: string) {
    const documento = await this.prisma.documento.findUniqueOrThrow({ where: { id: documentoId } });
    try {
      const arquivo = await this.armazenamento.ler(documento.caminhoArquivo);
      const atos = await this.segmentar(documento.fonteId, arquivo);

      const criados = await this.prisma.ato.createManyAndReturn({
        data: atos.map((ato) => {
          const categorias = filtrarAto(ato.texto);
          return {
            documentoId,
            titulo: ato.titulo.slice(0, 500),
            orgaoTexto: ato.orgao,
            texto: ato.texto,
            pagina: ato.pagina,
            url: ato.url ?? documento.urlOrigem,
            passouFiltro: categorias.length > 0,
            categorias,
          };
        }),
        select: { id: true, passouFiltro: true },
      });
      const filtrados = criados.filter((a) => a.passouFiltro);
      await this.fila.addBulk(
        filtrados.map((a) => ({
          name: 'analisar-ato',
          data: { atoId: a.id },
          opts: { jobId: `ato-${a.id}` },
        })),
      );
      await this.prisma.documento.update({
        where: { id: documentoId },
        data: { status: 'processado', erro: null },
      });
      this.logger.log(
        `${documento.fonteId} ${documento.edicao}: ${criados.length} atos, ${filtrados.length} no filtro`,
      );
    } catch (erro) {
      await this.prisma.documento.update({
        where: { id: documentoId },
        data: { status: 'erro', erro: String(erro) },
      });
      throw erro;
    }
  }

  private async segmentar(fonte: string, arquivo: Uint8Array): Promise<AtoSegmentado[]> {
    if (fonte === 'dou') return parsearZipDou(arquivo);
    let paginas = await extrairTextoPdf(arquivo.slice());
    this.comOcr ??= await ocrDisponivel();
    if (this.comOcr) ({ paginas } = await completarComOcr(arquivo, paginas));
    else
      this.logger.warn(
        'OCR indisponível (instale poppler e tesseract-ocr-por): páginas escaneadas ficam sem texto',
      );
    return fonte === 'iomat' ? segmentarIomat(paginas) : segmentarAmm(paginas);
  }

  /** Etapa 4: IA extrai o JSON; confiança baixa vai para a fila de revisão (F9). */
  private async analisarAto(atoId: string) {
    const ato = await this.prisma.ato.findUniqueOrThrow({
      where: { id: atoId },
      include: { documento: true },
    });
    let extracao: Extracao | null = null;
    try {
      const resultado = await this.ia.extrair({ ...ato, fonte: ato.documento.fonteId });
      extracao = resultado.extracao;
      await this.prisma.ato.update({
        where: { id: atoId },
        data: {
          extracaoJson: extracao ?? undefined,
          auditoriaIa: JSON.parse(JSON.stringify(resultado.auditoria)),
          confianca: extracao?.confianca ?? 0,
          revisao: !extracao || precisaRevisao(extracao) ? 'pendente' : 'aprovado',
        },
      });
    } catch (erro) {
      this.logger.error(`IA falhou no ato ${atoId}: ${String(erro)}`);
      await this.prisma.ato.update({ where: { id: atoId }, data: { revisao: 'pendente' } });
    }

    if (extracao && !precisaRevisao(extracao)) return this.registrarAto(atoId);

    // Atos de pessoal passam pelo cruzamento de nomes mesmo sem a IA (seção 8.3).
    if (ato.categorias.includes('pessoal'))
      await this.matching.add('cruzar', { atoId }, { jobId: `match-${atoId}` });
  }

  /** Etapa 5: deduplica e liga ao concurso. Também chamado pela API ao aprovar uma revisão. */
  private async registrarAto(atoId: string) {
    const ato = await this.prisma.ato.findUniqueOrThrow({ where: { id: atoId } });
    const extracao = esquemaExtracao.parse(ato.extracaoJson);
    const resultado = await this.concursos.registrar(atoId, extracao);

    if (resultado.situacao === 'duvida') {
      await this.prisma.ato.update({ where: { id: atoId }, data: { revisao: 'pendente' } });
      return resultado;
    }
    if (resultado.situacao !== 'registrado') return resultado;

    // Resultado e nomeação dependem do cruzamento de nomes antes de mover cartões.
    // Sem jobId fixo: uma revisão aprovada de novo precisa recruzar (alertas já têm dedupe).
    if (EVENTOS_COM_NOMES.has(extracao.tipo_ato) || ato.categorias.includes('pessoal')) {
      await this.matching.add('cruzar', { atoId, eventoId: resultado.eventoId });
    } else {
      await this.quadro.distribuirEvento(resultado.eventoId);
    }
    return resultado;
  }
}
