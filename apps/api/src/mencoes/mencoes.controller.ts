import { Body, Controller, Get, Inject, NotFoundException, Param, Post } from '@nestjs/common';
import { esquemaConfirmarMencao } from '@radar/shared';
import { z } from 'zod';
import { Usuario, type UsuarioToken } from '../auth/decoradores.js';
import { PRISMA, type Prisma } from '../infra/infra.module.js';

/** Menções do nome do usuário encontradas nos diários (F5). */
@Controller('mencoes')
export class MencoesController {
  constructor(@Inject(PRISMA) private readonly prisma: Prisma) {}

  @Get()
  listar(@Usuario() { id }: UsuarioToken) {
    return this.prisma.mencaoNome.findMany({
      where: { usuarioId: id },
      include: {
        ato: {
          select: {
            titulo: true,
            url: true,
            documento: { select: { fonteId: true, dataEdicao: true } },
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
      take: 100,
    });
  }

  /** O usuário confirma ("sou eu") ou descarta a menção. */
  @Post(':id/confirmar')
  async confirmar(
    @Usuario() u: UsuarioToken,
    @Param('id', { schema: z.uuid() }) id: string,
    @Body({ schema: esquemaConfirmarMencao })
    { confirmado }: z.infer<typeof esquemaConfirmarMencao>,
  ) {
    const { count } = await this.prisma.mencaoNome.updateMany({
      where: { id, usuarioId: u.id },
      data: { confirmadoUsuario: confirmado },
    });
    if (!count) throw new NotFoundException('Menção não encontrada');
    return { confirmado };
  }
}
