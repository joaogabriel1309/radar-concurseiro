import { Body, Controller, Delete, Get, Inject, Put } from '@nestjs/common';
import {
  esquemaAtualizarUsuario,
  esquemaPerfil,
  nomeSemPreposicoes,
  type Perfil,
} from '@radar/shared';
import type { z } from 'zod';
import { Usuario, type UsuarioToken } from '../auth/decoradores.js';
import { PRISMA, type Prisma } from '../infra/infra.module.js';

const PERFIL_VAZIO: Perfil = {
  ufs: ['MT'],
  esferas: [],
  escolaridades: [],
  palavrasChave: [],
  salarioMinimo: null,
  aceitaTemporario: true,
  cidadeProva: null,
};

@Controller('me')
export class UsuariosController {
  constructor(@Inject(PRISMA) private readonly prisma: Prisma) {}

  @Get()
  dados(@Usuario() { id }: UsuarioToken) {
    return this.prisma.usuario.findUniqueOrThrow({
      where: { id },
      select: { id: true, email: true, nomeInscricao: true, fuso: true, plano: true, papel: true },
    });
  }

  /** Nome como aparece nas inscrições: usado no alerta de nomeação (F5). */
  @Put()
  atualizar(
    @Usuario() { id }: UsuarioToken,
    @Body({ schema: esquemaAtualizarUsuario }) dados: z.infer<typeof esquemaAtualizarUsuario>,
  ) {
    return this.prisma.usuario.update({
      where: { id },
      data: {
        ...dados,
        nomeNormalizado: dados.nomeInscricao ? nomeSemPreposicoes(dados.nomeInscricao) : null,
      },
      select: { id: true, email: true, nomeInscricao: true, fuso: true },
    });
  }

  @Get('perfil')
  async perfil(@Usuario() { id }: UsuarioToken) {
    const perfil = await this.prisma.perfilInteresse.findUnique({ where: { usuarioId: id } });
    return perfil
      ? { ...perfil, salarioMinimo: perfil.salarioMinimo && Number(perfil.salarioMinimo) }
      : PERFIL_VAZIO;
  }

  @Put('perfil')
  salvarPerfil(@Usuario() { id }: UsuarioToken, @Body({ schema: esquemaPerfil }) perfil: Perfil) {
    return this.prisma.perfilInteresse.upsert({
      where: { usuarioId: id },
      update: perfil,
      create: { ...perfil, usuarioId: id },
    });
  }

  /** LGPD: exportação de todos os dados do usuário em JSON. */
  @Get('exportar')
  exportar(@Usuario() { id }: UsuarioToken) {
    return this.prisma.usuario.findUniqueOrThrow({
      where: { id },
      include: {
        perfil: true,
        inscricoes: { include: { historico: true } },
        mencoes: true,
        canais: { select: { tipo: true, ativo: true, criadoEm: true } },
        alertas: true,
      },
    });
  }

  /** LGPD: exclusão da conta apaga dados pessoais e cartões. */
  @Delete()
  async excluir(@Usuario() { id }: UsuarioToken) {
    await this.prisma.usuario.delete({ where: { id } });
    return { excluido: true };
  }
}
