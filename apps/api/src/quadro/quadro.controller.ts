import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { esquemaAtualizarCartao, esquemaCriarCartao } from '@radar/shared';
import { z } from 'zod';
import { Usuario, type UsuarioToken } from '../auth/decoradores.js';
import { QuadroService } from './quadro.service.js';

const id = { schema: z.uuid() };

@Controller('quadro')
export class QuadroController {
  constructor(private readonly quadro: QuadroService) {}

  @Get()
  listar(@Usuario() u: UsuarioToken) {
    return this.quadro.quadro(u.id);
  }

  @Get('estatisticas')
  estatisticas(@Usuario() u: UsuarioToken) {
    return this.quadro.estatisticas(u.id);
  }

  /** Acompanhar concurso ou criar cartão manual. */
  @Post('cartoes')
  criar(
    @Usuario() u: UsuarioToken,
    @Body({ schema: esquemaCriarCartao }) dados: z.infer<typeof esquemaCriarCartao>,
  ) {
    return this.quadro.criar(u.id, dados);
  }

  /** Mover coluna, informar número de inscrição, nota, taxa ou responder a uma sugestão. */
  @Patch('cartoes/:id')
  atualizar(
    @Usuario() u: UsuarioToken,
    @Param('id', id) cartaoId: string,
    @Body({ schema: esquemaAtualizarCartao }) dados: z.infer<typeof esquemaAtualizarCartao>,
  ) {
    return this.quadro.atualizar(u.id, cartaoId, dados);
  }

  @Delete('cartoes/:id')
  remover(@Usuario() u: UsuarioToken, @Param('id', id) cartaoId: string) {
    return this.quadro.remover(u.id, cartaoId);
  }

  @Get('cartoes/:id/historico')
  historico(@Usuario() u: UsuarioToken, @Param('id', id) cartaoId: string) {
    return this.quadro.historico(u.id, cartaoId);
  }
}
