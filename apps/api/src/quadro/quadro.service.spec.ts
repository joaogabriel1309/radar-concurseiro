import { QuadroService } from './quadro.service.js';

function criarServico(cartao: Record<string, unknown>) {
  const update = vi.fn(async ({ data }) => ({ ...cartao, ...data }));
  const prisma = { inscricao: { findFirst: vi.fn(async () => cartao), update } };
  return { servico: new QuadroService(prisma as never), update };
}

describe('QuadroService.atualizar', () => {
  const sugestao = {
    para: 'arquivo',
    motivo: 'reprovado',
    texto: 'Arquivar?',
    eventoId: 'evento-1',
  };

  it('aceitar a sugestão arquiva com o motivo e registra o histórico ligado ao evento', async () => {
    const { servico, update } = criarServico({ id: 'c1', coluna: 'resultado', sugestao });
    await servico.atualizar('u1', 'c1', { aceitarSugestao: true });

    const { data } = update.mock.calls[0]![0];
    expect(data.coluna).toBe('arquivo');
    expect(data.motivoArquivo).toBe('reprovado');
    expect(data.historico.create).toMatchObject({
      de: 'resultado',
      para: 'arquivo',
      origem: 'manual',
      eventoId: 'evento-1',
    });
  });

  it('recusar a sugestão só limpa a sugestão, sem mover', async () => {
    const { servico, update } = criarServico({ id: 'c1', coluna: 'resultado', sugestao });
    await servico.atualizar('u1', 'c1', { aceitarSugestao: false });

    const { data } = update.mock.calls[0]![0];
    expect(data.coluna).toBeUndefined();
    expect(data.historico).toBeUndefined();
  });

  it('recusa responder quando não há sugestão pendente', async () => {
    const { servico } = criarServico({ id: 'c1', coluna: 'resultado', sugestao: null });
    await expect(servico.atualizar('u1', 'c1', { aceitarSugestao: true })).rejects.toThrow(
      'Não há sugestão pendente',
    );
  });

  it('movimento manual registra de/para no histórico', async () => {
    const { servico, update } = criarServico({ id: 'c1', coluna: 'inscricoes', sugestao: null });
    await servico.atualizar('u1', 'c1', { coluna: 'inscrito', numeroInscricao: '123' });

    const { data } = update.mock.calls[0]![0];
    expect(data).toMatchObject({ coluna: 'inscrito', numeroInscricao: '123' });
    expect(data.historico.create).toMatchObject({
      de: 'inscricoes',
      para: 'inscrito',
      origem: 'manual',
    });
  });
});
