import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma as Db, type Coluna, type StatusConcurso } from '@radar/db';
import {
  COLUNAS,
  diasAte,
  esquemaAtualizarCartao,
  esquemaCriarCartao,
  tituloCartao,
} from '@radar/shared';
import type { z } from 'zod';
import { PRISMA, type Prisma } from '../infra/infra.module.js';

type Selo = { cor: 'azul' | 'amarelo' | 'vermelho' | 'verde'; texto: string };

/** Coluna inicial ao acompanhar um concurso, conforme a fase em que ele está. */
const COLUNA_INICIAL: Record<StatusConcurso, Coluna> = {
  previsto: 'previsao',
  aberto: 'inscricoes',
  em_andamento: 'inscrito',
  homologado: 'aprovado',
  expirado: 'arquivo',
  cancelado: 'arquivo',
};

const incluirConcurso = {
  concurso: {
    select: {
      id: true,
      slug: true,
      uf: true,
      orgao: true,
      status: true,
      banca: true,
      inscricaoInicio: true,
      inscricaoFim: true,
      dataProva: true,
      validadeAte: true,
      urlEdital: true,
      eventos: { select: { criadoEm: true }, orderBy: { criadoEm: 'desc' as const }, take: 1 },
    },
  },
  cargo: true,
} as const;

@Injectable()
export class QuadroService {
  constructor(@Inject(PRISMA) private readonly prisma: Prisma) {}

  /** Cartões agrupados por coluna, com selos e conflitos de data (F3, F10). */
  async quadro(usuarioId: string) {
    const cartoes = await this.prisma.inscricao.findMany({
      where: { usuarioId },
      include: incluirConcurso,
      orderBy: { atualizadoEm: 'desc' },
    });
    const ativos = cartoes.filter((c) => c.coluna === 'inscricoes' || c.coluna === 'inscrito');
    const conflito = (id: string, data?: Date | null) =>
      !!data &&
      ativos.some((o) => o.id !== id && o.concurso?.dataProva?.getTime() === data.getTime());

    const comSelos = cartoes.map((cartao) => {
      const selos: Selo[] = [];
      const c = cartao.concurso;
      const ultimoEvento = c?.eventos[0]?.criadoEm;
      if (ultimoEvento && Date.now() - ultimoEvento.getTime() < 3 * 86_400_000)
        selos.push({ cor: 'azul', texto: 'Novidade' });
      if (cartao.coluna === 'inscricoes' && c?.inscricaoFim) {
        const dias = diasAte(c.inscricaoFim);
        if (dias >= 0 && dias <= 7)
          selos.push({ cor: 'amarelo', texto: `Inscrições fecham em ${dias} dia(s)` });
      }
      if (cartao.coluna === 'nomeado' && cartao.prazoPosseAte) {
        selos.push({
          cor: 'verde',
          texto: `Posse até ${cartao.prazoPosseAte.toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`,
        });
      }
      if (c?.status === 'cancelado')
        selos.push({ cor: 'vermelho', texto: 'Concurso cancelado/suspenso' });
      if (conflito(cartao.id, c?.dataProva))
        selos.push({ cor: 'vermelho', texto: 'Conflito de data de prova' });
      return { ...cartao, selos };
    });

    return Object.fromEntries(
      COLUNAS.map((coluna) => [coluna, comSelos.filter((c) => c.coluna === coluna)]),
    );
  }

  async criar(usuarioId: string, dados: z.infer<typeof esquemaCriarCartao>) {
    if ('titulo' in dados) {
      return this.prisma.inscricao.create({
        data: {
          usuarioId,
          tituloCartao: dados.titulo,
          coluna: dados.coluna,
          historico: {
            create: { para: dados.coluna, origem: 'manual', observacao: 'Cartão manual' },
          },
        },
      });
    }

    const concurso = await this.prisma.concurso.findUnique({
      where: { id: dados.concursoId },
      include: { cargos: true },
    });
    if (!concurso) throw new NotFoundException('Concurso não encontrado');
    const cargo = dados.cargoId ? concurso.cargos.find((c) => c.id === dados.cargoId) : undefined;
    if (dados.cargoId && !cargo) throw new BadRequestException('Cargo não pertence ao concurso');

    const existente = await this.prisma.inscricao.findFirst({
      where: { usuarioId, concursoId: concurso.id, cargoId: cargo?.id ?? null },
    });
    if (existente) return existente;

    const coluna = COLUNA_INICIAL[concurso.status];
    return this.prisma.inscricao.create({
      data: {
        usuarioId,
        concursoId: concurso.id,
        cargoId: cargo?.id,
        tituloCartao: tituloCartao(
          concurso.orgao,
          cargo?.nome,
          cargo?.salario ? Number(cargo.salario) : null,
        ),
        coluna,
        historico: {
          create: { para: coluna, origem: 'manual', observacao: 'Começou a acompanhar' },
        },
      },
    });
  }

  private async doUsuario(usuarioId: string, id: string) {
    const cartao = await this.prisma.inscricao.findFirst({ where: { id, usuarioId } });
    if (!cartao) throw new NotFoundException('Cartão não encontrado');
    return cartao;
  }

  /** Movimentos manuais são sempre permitidos; aceitar/recusar resolve a sugestão do sistema. */
  async atualizar(usuarioId: string, id: string, dados: z.infer<typeof esquemaAtualizarCartao>) {
    const cartao = await this.doUsuario(usuarioId, id);
    const { aceitarSugestao, prazoPosseAte, ...campos } = dados;
    let coluna = campos.coluna;
    let motivoArquivo = campos.motivoArquivo;
    let observacao: string | undefined;

    const sugestao = cartao.sugestao as {
      para: Coluna;
      motivo: string | null;
      eventoId: string | null;
    } | null;
    if (aceitarSugestao !== undefined) {
      if (!sugestao) throw new BadRequestException('Não há sugestão pendente');
      if (aceitarSugestao) {
        coluna = sugestao.para;
        motivoArquivo = (sugestao.motivo as never) ?? motivoArquivo;
        observacao = 'Sugestão do sistema confirmada';
      }
    }

    const novaColuna = coluna && coluna !== cartao.coluna ? coluna : null;
    return this.prisma.inscricao.update({
      where: { id },
      data: {
        ...campos,
        coluna,
        motivoArquivo: coluna === 'arquivo' ? motivoArquivo : coluna ? null : motivoArquivo,
        prazoPosseAte:
          prazoPosseAte === undefined ? undefined : prazoPosseAte && new Date(prazoPosseAte),
        sugestao: aceitarSugestao !== undefined || novaColuna ? Db.DbNull : undefined,
        historico: novaColuna
          ? {
              create: {
                de: cartao.coluna,
                para: novaColuna,
                origem: 'manual',
                eventoId: aceitarSugestao ? sugestao?.eventoId : null,
                observacao,
              },
            }
          : undefined,
      },
    });
  }

  async remover(usuarioId: string, id: string) {
    await this.doUsuario(usuarioId, id);
    await this.prisma.inscricao.delete({ where: { id } });
    return { removido: true };
  }

  /** Linha do tempo: eventos oficiais do concurso + mudanças de coluna (F3, F4). */
  async historico(usuarioId: string, id: string) {
    const cartao = await this.prisma.inscricao.findFirst({
      where: { id, usuarioId },
      include: {
        ...incluirConcurso,
        historico: { include: { evento: { select: { tipo: true } } } },
      },
    });
    if (!cartao) throw new NotFoundException('Cartão não encontrado');

    const eventos = cartao.concursoId
      ? await this.prisma.evento.findMany({ where: { concursoId: cartao.concursoId } })
      : [];
    const mencoes = await this.prisma.mencaoNome.findMany({
      where: { usuarioId, inscricaoId: id },
      include: { ato: { select: { titulo: true, url: true } } },
    });

    const linha = [
      ...eventos.map((e) => ({ tipo: 'evento' as const, data: e.dataPublicacao, evento: e })),
      ...cartao.historico.map((h) => ({ tipo: 'mudanca' as const, data: h.criadoEm, mudanca: h })),
      ...mencoes.map((m) => ({ tipo: 'mencao' as const, data: m.criadoEm, mencao: m })),
    ].sort((a, b) => b.data.getTime() - a.data.getTime());

    return { cartao, linha };
  }

  /** F10: gasto com inscrições, taxa de aprovação e classificações. */
  async estatisticas(usuarioId: string) {
    const ano = new Date().getFullYear();
    const cartoes = await this.prisma.inscricao.findMany({ where: { usuarioId } });
    const doAno = cartoes.filter((c) => c.criadoEm.getFullYear() === ano);
    const fezProva = cartoes.filter(
      (c) =>
        ['resultado', 'aprovado', 'nomeado'].includes(c.coluna) ||
        ['reprovado', 'concluido'].includes(c.motivoArquivo ?? ''),
    );
    const aprovados = fezProva.filter(
      (c) => c.coluna === 'aprovado' || c.coluna === 'nomeado' || c.motivoArquivo === 'concluido',
    );
    const finalizados = fezProva.filter((c) => c.coluna !== 'resultado');

    return {
      gastoInscricoesAno: doAno.reduce((soma, c) => soma + Number(c.taxaPaga ?? 0), 0),
      inscricoesAno: doAno.filter((c) => c.taxaPaga !== null || c.numeroInscricao).length,
      taxaAprovacao: finalizados.length ? aprovados.length / finalizados.length : null,
      classificacoes: cartoes
        .filter((c) => c.classificacao)
        .map((c) => ({
          titulo: c.tituloCartao,
          classificacao: c.classificacao,
          nota: c.nota && Number(c.nota),
        })),
    };
  }
}
