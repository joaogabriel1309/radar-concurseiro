import { BadGatewayException, Body, Controller, Inject, Post } from '@nestjs/common';
import { esquemaConexaoTrello, esquemaImportarTrello, normalizarTexto } from '@radar/shared';
import type { z } from 'zod';
import { Usuario, type UsuarioToken } from '../auth/decoradores.js';
import { PRISMA, type Prisma } from '../infra/infra.module.js';

/** Importa o quadro que o usuário já mantém no Trello (F7). */
@Controller('importacao/trello')
export class ImportacaoController {
  constructor(@Inject(PRISMA) private readonly prisma: Prisma) {}

  /** Busca listas e cartões pela API do Trello, para a tela de mapeamento. */
  @Post('quadro')
  async buscarQuadro(
    @Body({ schema: esquemaConexaoTrello })
    { chave, token, quadroId }: z.infer<typeof esquemaConexaoTrello>,
  ) {
    const parametros = new URLSearchParams({
      key: chave,
      token,
      lists: 'open',
      cards: 'open',
      fields: 'name',
    });
    const resposta = await fetch(
      `https://api.trello.com/1/boards/${encodeURIComponent(quadroId)}?${parametros}`,
    );
    if (!resposta.ok)
      throw new BadGatewayException(
        `Trello respondeu ${resposta.status}: confira a chave, o token e o id do quadro`,
      );
    return resposta.json();
  }

  /** Cria os cartões, ligando ao concurso da base quando o órgão bate (por similaridade). */
  @Post()
  async importar(
    @Usuario() { id }: UsuarioToken,
    @Body({ schema: esquemaImportarTrello })
    { quadro, mapeamento }: z.infer<typeof esquemaImportarTrello>,
  ) {
    const listasAbertas = new Set(quadro.lists.filter((l) => !l.closed).map((l) => l.id));
    const cartoes = quadro.cards.filter(
      (c) => !c.closed && listasAbertas.has(c.idList) && mapeamento[c.idList],
    );
    let vinculados = 0;

    for (const cartao of cartoes) {
      const coluna = mapeamento[cartao.idList]!;
      // Títulos no padrão "Órgão - Cargo - Salário": o órgão é a primeira parte.
      const orgao = normalizarTexto(cartao.name.split(' - ')[0] ?? cartao.name);
      const [concurso] = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM concurso
        WHERE similarity(orgao_normalizado, ${orgao}) > 0.6
        ORDER BY similarity(orgao_normalizado, ${orgao}) DESC, created_at DESC LIMIT 1`;
      if (concurso) vinculados++;

      await this.prisma.inscricao.create({
        data: {
          usuarioId: id,
          concursoId: concurso?.id,
          tituloCartao: cartao.name.slice(0, 300),
          coluna,
          observacoes: cartao.desc || null,
          historico: {
            create: { para: coluna, origem: 'manual', observacao: 'Importado do Trello' },
          },
        },
      });
    }
    return { importados: cartoes.length, vinculados, manuais: cartoes.length - vinculados };
  }
}
