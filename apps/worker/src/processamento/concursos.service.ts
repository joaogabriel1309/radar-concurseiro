import { Inject, Injectable } from '@nestjs/common';
import type { StatusConcurso } from '@radar/db';
import {
  concursoCompativel,
  normalizarTexto,
  slugificar,
  tituloCartao,
  type Extracao,
  type TipoEvento,
} from '@radar/shared';
import { AlertasService } from '../alertas/alertas.service.js';
import { PRISMA, type Prisma } from '../infra/prisma.js';

const STATUS_POR_EVENTO: Partial<Record<TipoEvento, StatusConcurso>> = {
  previsao: 'previsto',
  abertura: 'aberto',
  local_prova: 'em_andamento',
  gabarito: 'em_andamento',
  resultado_preliminar: 'em_andamento',
  resultado_final: 'em_andamento',
  homologacao: 'homologado',
  cancelamento: 'cancelado',
};

const data = (iso: string | null) => (iso ? new Date(`${iso}T00:00:00Z`) : undefined);

function somarMeses(base: Date, meses: number) {
  const d = new Date(base);
  d.setUTCMonth(d.getUTCMonth() + meses);
  return d;
}

export type ResultadoRegistro =
  | { situacao: 'registrado'; concursoId: string; eventoId: string; novo: boolean }
  | { situacao: 'duvida' }
  | { situacao: 'ignorado' };

@Injectable()
export class ConcursosService {
  constructor(
    @Inject(PRISMA) private readonly prisma: Prisma,
    private readonly alertas: AlertasService,
  ) {}

  /** Liga o ato a um concurso (existente ou novo) e cria o evento correspondente. */
  async registrar(atoId: string, extracao: Extracao): Promise<ResultadoRegistro> {
    if (extracao.tipo_ato === 'outro') return { situacao: 'ignorado' };

    const ato = await this.prisma.ato.findUniqueOrThrow({
      where: { id: atoId },
      include: { documento: true },
    });
    const ano = extracao.ano ?? ato.documento.dataEdicao.getUTCFullYear();
    const orgaoNormalizado = normalizarTexto(extracao.orgao);

    let concursoId = await this.encontrar(
      orgaoNormalizado,
      extracao.numero_edital,
      ano,
      extracao.uf,
    );
    if (concursoId === 'duvida') return { situacao: 'duvida' };

    const novo = !concursoId;
    const status = STATUS_POR_EVENTO[extracao.tipo_ato];
    const dados = {
      banca: extracao.banca ?? undefined,
      municipio: extracao.municipio ?? undefined,
      inscricaoInicio: data(extracao.inscricao_inicio),
      inscricaoFim: data(extracao.inscricao_fim),
      dataProva: data(extracao.data_prova),
      taxa: extracao.taxa ?? undefined,
      validadeMeses: extracao.validade_meses ?? undefined,
      ...(status ? { status } : {}),
      ...(extracao.tipo_ato === 'abertura' && ato.url ? { urlEdital: ato.url } : {}),
    };

    if (!concursoId) {
      const concurso = await this.prisma.concurso.create({
        data: {
          ...dados,
          orgao: extracao.orgao,
          orgaoNormalizado,
          esfera: extracao.esfera,
          uf: extracao.uf.toUpperCase(),
          numeroEdital: extracao.numero_edital,
          ano,
          status: status ?? 'em_andamento',
          slug: await this.slugUnico(`${extracao.orgao} ${ano} ${extracao.cargos[0]?.nome ?? ''}`),
        },
      });
      concursoId = concurso.id;
    } else {
      await this.prisma.concurso.update({ where: { id: concursoId }, data: dados });
    }

    await this.atualizarValidade(concursoId, extracao, ato.documento.dataEdicao);
    await this.salvarCargos(concursoId, extracao);

    const evento = await this.prisma.evento.upsert({
      where: { concursoId_atoId_tipo: { concursoId, atoId, tipo: extracao.tipo_ato } },
      update: {},
      create: {
        concursoId,
        atoId,
        tipo: extracao.tipo_ato,
        dataPublicacao: ato.documento.dataEdicao,
        dataReferencia: data(extracao.data_prova) ?? null,
        resumo: extracao.resumo,
        trecho: ato.texto.slice(0, 1000),
        url: ato.url ?? ato.documento.urlOrigem,
      },
    });

    if (novo || extracao.tipo_ato === 'abertura' || extracao.tipo_ato === 'previsao')
      await this.avisarInteressados(concursoId);
    return { situacao: 'registrado', concursoId, eventoId: evento.id, novo };
  }

  /** Chave de agrupamento: órgão + número do edital + ano; sem edital, similaridade em 60 dias. */
  private async encontrar(orgao: string, numeroEdital: string | null, ano: number, uf: string) {
    if (numeroEdital) {
      const existente = await this.prisma.concurso.findFirst({
        where: { orgaoNormalizado: orgao, numeroEdital, ano },
        select: { id: true },
      });
      if (existente) return existente.id;
    }
    const parecidos = await this.prisma.$queryRaw<
      { id: string; sim: number; numero_edital: string | null }[]
    >`
      SELECT id, numero_edital, similarity(orgao_normalizado, ${orgao}) AS sim
      FROM concurso
      WHERE uf = ${uf.toUpperCase()} AND ano = ${ano}
        AND created_at > now() - interval '60 days'
        AND similarity(orgao_normalizado, ${orgao}) > 0.5
      ORDER BY sim DESC LIMIT 1`;
    const melhor = parecidos[0];
    if (!melhor) return null;
    // Edital diferente do mesmo órgão é outro concurso.
    if (numeroEdital && melhor.numero_edital && melhor.numero_edital !== numeroEdital) return null;
    if (melhor.sim >= 0.85) return melhor.id;
    return 'duvida' as const;
  }

  private async atualizarValidade(concursoId: string, extracao: Extracao, publicacao: Date) {
    if (!extracao.validade_meses) return;
    if (extracao.tipo_ato === 'homologacao' || extracao.tipo_ato === 'prorrogacao') {
      const concurso = await this.prisma.concurso.findUniqueOrThrow({ where: { id: concursoId } });
      // Prorrogação soma à validade atual; homologação conta a partir da publicação.
      const base =
        extracao.tipo_ato === 'prorrogacao' && concurso.validadeAte
          ? concurso.validadeAte
          : publicacao;
      await this.prisma.concurso.update({
        where: { id: concursoId },
        data: { validadeAte: somarMeses(base, extracao.validade_meses) },
      });
    }
  }

  private async salvarCargos(concursoId: string, extracao: Extracao) {
    const existentes = await this.prisma.cargo.findMany({ where: { concursoId } });
    for (const cargo of extracao.cargos) {
      const atual = existentes.find((c) => normalizarTexto(c.nome) === normalizarTexto(cargo.nome));
      const dados = {
        escolaridade: cargo.escolaridade ?? undefined,
        salario: cargo.salario ?? undefined,
        vagas: cargo.vagas ?? undefined,
        cadastroReserva: cargo.cadastro_reserva,
      };
      if (atual) await this.prisma.cargo.update({ where: { id: atual.id }, data: dados });
      else await this.prisma.cargo.create({ data: { ...dados, concursoId, nome: cargo.nome } });
    }
  }

  private async slugUnico(base: string) {
    const slug = slugificar(base);
    const usados = await this.prisma.concurso.count({ where: { slug: { startsWith: slug } } });
    return usados ? `${slug}-${usados + 1}` : slug;
  }

  /**
   * Concurso novo ou com edital aberto: alerta para perfis compatíveis (resumo diário) e,
   * para quem já acompanha o órgão, cria o cartão em Previsão/Inscrições (seção 5.2).
   */
  private async avisarInteressados(concursoId: string) {
    const concurso = await this.prisma.concurso.findUniqueOrThrow({
      where: { id: concursoId },
      include: { cargos: true },
    });
    const perfis = await this.prisma.perfilInteresse.findMany();
    const alvo = {
      uf: concurso.uf,
      esfera: concurso.esfera,
      orgao: concurso.orgao,
      cargos: concurso.cargos.map((c) => ({
        nome: c.nome,
        escolaridade: c.escolaridade,
        salario: c.salario ? Number(c.salario) : null,
      })),
    };

    for (const perfil of perfis) {
      const compativel = concursoCompativel(
        { ...perfil, salarioMinimo: perfil.salarioMinimo ? Number(perfil.salarioMinimo) : null },
        alvo,
      );
      if (!compativel) continue;
      await this.alertas.criar({
        usuarioId: perfil.usuarioId,
        tipo: 'concurso_novo',
        chave: concurso.id,
        titulo: tituloCartao(concurso.orgao, concurso.cargos[0]?.nome),
        mensagem:
          concurso.status === 'aberto'
            ? 'Edital publicado, inscrições abertas.'
            : 'Concurso previsto.',
        url: `/concursos/${concurso.uf.toLowerCase()}/${concurso.slug}`,
      });
    }

    const seguidores = await this.prisma.inscricao.findMany({
      where: {
        concurso: { orgaoNormalizado: concurso.orgaoNormalizado, id: { not: concurso.id } },
      },
      distinct: ['usuarioId'],
      select: { usuarioId: true },
    });
    for (const { usuarioId } of seguidores) {
      if (await this.prisma.inscricao.findFirst({ where: { usuarioId, concursoId } })) continue;
      const coluna = concurso.status === 'aberto' ? 'inscricoes' : 'previsao';
      await this.prisma.inscricao.create({
        data: {
          usuarioId,
          concursoId,
          tituloCartao: tituloCartao(concurso.orgao),
          coluna,
          historico: {
            create: { para: coluna, origem: 'automatico', observacao: 'Você acompanha este órgão' },
          },
        },
      });
    }
  }
}
