import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import {
  classificarMencao,
  formatarData,
  nomeSemPreposicoes,
  normalizarTexto,
  type Extracao,
  type NivelConfianca,
} from '@radar/shared';
import type { Job } from 'bullmq';
import { AlertasService } from '../alertas/alertas.service.js';
import { FILAS } from '../config.js';
import { PRISMA, type Prisma } from '../infra/prisma.js';
import { QuadroService } from '../processamento/quadro.service.js';

/** Prazo de posse padrão quando o ato não informa (Lei 8.112/90, art. 13). */
const DIAS_POSSE = 30;
const SEM_CONCURSO = '00000000-0000-0000-0000-000000000000';

/** Trecho do ato em volta do nome, para o usuário conferir. */
function trechoComNome(texto: string, nome: string): string {
  const primeiroNome = nomeSemPreposicoes(nome).split(' ')[0] ?? '';
  const posicao = normalizarTexto(texto).indexOf(primeiroNome);
  const inicio = Math.max(0, posicao - 200);
  return (posicao < 0 ? texto.slice(0, 500) : texto.slice(inicio, inicio + 600)).trim();
}

/** Etapa 6: cruza os atos com os nomes dos usuários (manual, seção 9). */
@Processor(FILAS.matching)
export class MatchingProcessor extends WorkerHost {
  private readonly logger = new Logger(MatchingProcessor.name);

  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    private readonly alertas: AlertasService,
    private readonly quadro: QuadroService,
  ) {
    super();
  }

  async process(job: Job<{ atoId: string; eventoId?: string }>) {
    const { atoId, eventoId } = job.data;
    const ato = await this.prisma.ato.findUniqueOrThrow({
      where: { id: atoId },
      include: { documento: true },
    });
    const evento = eventoId
      ? await this.prisma.evento.findUnique({
          where: { id: eventoId },
          include: { concurso: true },
        })
      : null;
    const extracao = ato.extracaoJson as Extracao | null;
    const tipo = evento?.tipo ?? extracao?.tipo_ato ?? 'nomeacao';
    const pessoas = extracao?.pessoas.map((p) => p.nome) ?? [];

    const usuarios = await this.prisma.usuario.findMany({
      where: { nomeInscricao: { not: null } },
      select: {
        id: true,
        nomeInscricao: true,
        // Sem concurso identificado, nenhum cartão é "do mesmo concurso".
        inscricoes: {
          where: { concursoId: evento?.concursoId ?? SEM_CONCURSO },
          include: { cargo: true },
        },
      },
    });

    const niveis = new Map<string, NivelConfianca>();
    for (const usuario of usuarios) {
      const inscricao = usuario.inscricoes[0];
      const nivel = classificarMencao(
        {
          nome: usuario.nomeInscricao!,
          numeroInscricao: inscricao?.numeroInscricao,
          cargo: inscricao?.cargo?.nome,
          orgao: evento?.concurso.orgao ?? inscricao?.tituloCartao.split(' - ')[0],
        },
        {
          texto: ato.texto,
          orgaoAto: extracao?.orgao ?? ato.orgaoTexto,
          mesmoConcurso: !!inscricao,
          pessoas,
        },
      );
      if (!nivel) continue;

      niveis.set(usuario.id, nivel);
      const trecho = trechoComNome(ato.texto, usuario.nomeInscricao!);
      await this.prisma.mencaoNome.upsert({
        where: { atoId_usuarioId: { atoId, usuarioId: usuario.id } },
        update: { nivel },
        create: { atoId, usuarioId: usuario.id, inscricaoId: inscricao?.id, nivel, trecho },
      });

      if (tipo === 'nomeacao' || tipo === 'convocacao') {
        await this.alertarNomeacao(usuario.id, nivel, {
          ato,
          trecho,
          inscricao,
          eventoId: evento?.id ?? null,
        });
      }
    }

    if (evento) await this.quadro.distribuirEvento(evento.id, niveis);
    this.logger.log(`Ato ${atoId}: ${niveis.size} menções`);
    return { mencoes: niveis.size };
  }

  private async alertarNomeacao(
    usuarioId: string,
    nivel: NivelConfianca,
    contexto: {
      ato: {
        id: string;
        titulo: string;
        url: string | null;
        documento: { dataEdicao: Date; fonteId: string };
      };
      trecho: string;
      inscricao?: { id: string; tituloCartao: string };
      eventoId: string | null;
    },
  ) {
    const { ato, trecho, inscricao } = contexto;
    const fonte = ato.documento.fonteId.toUpperCase();

    if (nivel === 'alta' && inscricao) {
      const prazo = new Date(ato.documento.dataEdicao.getTime() + DIAS_POSSE * 86_400_000);
      await this.prisma.inscricao.update({
        where: { id: inscricao.id },
        data: { prazoPosseAte: prazo },
      });
      await this.alertas.criar({
        usuarioId,
        tipo: 'nomeacao',
        eventoId: contexto.eventoId,
        chave: ato.id,
        titulo: `NOMEAÇÃO ENCONTRADA - ${inscricao.tituloCartao}`,
        mensagem: [
          `Seu nome aparece em "${ato.titulo}", publicado em ${formatarData(ato.documento.dataEdicao)} (${fonte}).`,
          `Prazo de posse: ${DIAS_POSSE} dias (até ${formatarData(prazo)}). Confira o prazo no ato.`,
          `Trecho: ${trecho}`,
        ].join('\n'),
        url: ato.url,
      });
    } else if (nivel === 'media' || (nivel === 'alta' && !inscricao)) {
      await this.alertas.criar({
        usuarioId,
        tipo: 'possivel_nomeacao',
        eventoId: contexto.eventoId,
        chave: ato.id,
        titulo: 'Possível nomeação: confira',
        mensagem: `Encontramos seu nome em "${ato.titulo}" (${fonte}), mas não conseguimos confirmar o concurso.\nTrecho: ${trecho}`,
        url: ato.url,
      });
    }
    // Nível baixo: só aparece no painel como "menção encontrada", sem push.
  }
}
