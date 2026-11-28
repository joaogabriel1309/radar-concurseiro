import { Controller, Get, Inject, NotFoundException, Param } from '@nestjs/common';
import { Publico } from '../auth/decoradores.js';
import { PRISMA, type Prisma } from '../infra/infra.module.js';

/** Páginas públicas de concurso, sem login (F8). */
@Publico()
@Controller('concursos')
export class ConcursosController {
  constructor(@Inject(PRISMA) private readonly prisma: Prisma) {}

  /** Lista enxuta para o sitemap. */
  @Get()
  listar() {
    return this.prisma.concurso.findMany({
      where: { status: { not: 'cancelado' } },
      select: { slug: true, uf: true, atualizadoEm: true },
      orderBy: { atualizadoEm: 'desc' },
      take: 5000,
    });
  }

  @Get(':slug')
  async detalhe(@Param('slug') slug: string) {
    const concurso = await this.prisma.concurso.findUnique({
      where: { slug },
      include: {
        cargos: { orderBy: { salario: 'desc' } },
        // Só dados do concurso: trechos de atos com nomes de terceiros ficam de fora (LGPD).
        eventos: {
          where: { tipo: { notIn: ['nomeacao', 'convocacao'] } },
          select: {
            id: true,
            tipo: true,
            dataPublicacao: true,
            dataReferencia: true,
            resumo: true,
            url: true,
          },
          orderBy: { dataPublicacao: 'desc' },
        },
      },
    });
    if (!concurso) throw new NotFoundException('Concurso não encontrado');
    return concurso;
  }
}
