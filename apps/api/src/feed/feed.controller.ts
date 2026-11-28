import { Controller, Get, Inject, Param, Post, Query } from '@nestjs/common';
import { concursoCompativel, esquemaFiltroFeed } from '@radar/shared';
import { z } from 'zod';
import { Usuario, type UsuarioToken } from '../auth/decoradores.js';
import { PRISMA, type Prisma } from '../infra/infra.module.js';

const POR_PAGINA = 20;

/** Feed de concursos com edital aberto ou previsto, filtrado pelo perfil (F2). */
@Controller('feed')
export class FeedController {
  constructor(@Inject(PRISMA) private readonly prisma: Prisma) {}

  @Get()
  async listar(
    @Usuario() { id }: UsuarioToken,
    @Query({ schema: esquemaFiltroFeed }) filtro: z.infer<typeof esquemaFiltroFeed>,
  ) {
    const perfil = await this.prisma.perfilInteresse.findUnique({ where: { usuarioId: id } });
    const candidatos = await this.prisma.concurso.findMany({
      where: {
        status: filtro.status ? filtro.status : { in: ['previsto', 'aberto'] },
        uf: filtro.uf ?? (perfil?.ufs.length ? { in: perfil.ufs } : undefined),
        esfera: filtro.esfera,
        ignorados: { none: { usuarioId: id } },
        inscricoes: { none: { usuarioId: id } },
        OR: [{ inscricaoFim: null }, { inscricaoFim: { gte: new Date() } }],
      },
      include: { cargos: true },
      orderBy: [{ inscricaoFim: { sort: 'asc', nulls: 'last' } }, { criadoEm: 'desc' }],
      take: 500,
    });

    const compativeis = candidatos.filter((c) => {
      const cargos = c.cargos.map((g) => ({
        nome: g.nome,
        escolaridade: g.escolaridade,
        salario: g.salario ? Number(g.salario) : null,
      }));
      if (filtro.escolaridade && !cargos.some((g) => g.escolaridade === filtro.escolaridade))
        return false;
      if (filtro.salarioMin && !cargos.some((g) => (g.salario ?? 0) >= filtro.salarioMin!))
        return false;
      if (!perfil) return true;
      return concursoCompativel(
        { ...perfil, salarioMinimo: perfil.salarioMinimo ? Number(perfil.salarioMinimo) : null },
        { uf: c.uf, esfera: c.esfera, orgao: c.orgao, cargos },
      );
    });

    const inicio = (filtro.pagina - 1) * POR_PAGINA;
    return { total: compativeis.length, itens: compativeis.slice(inicio, inicio + POR_PAGINA) };
  }

  /** "Ignorar": o concurso não volta a aparecer no feed. */
  @Post(':concursoId/ignorar')
  async ignorar(
    @Usuario() { id }: UsuarioToken,
    @Param('concursoId', { schema: z.uuid() }) concursoId: string,
  ) {
    await this.prisma.concursoIgnorado.upsert({
      where: { usuarioId_concursoId: { usuarioId: id, concursoId } },
      update: {},
      create: { usuarioId: id, concursoId },
    });
    return { ignorado: true };
  }
}
