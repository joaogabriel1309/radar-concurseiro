import { describe, expect, it } from 'vitest';
import { diasAte, tituloCartao, transicaoPorEvento, transicaoPorPrazo } from './quadro.js';

describe('regras de transição por evento (seção 5.2)', () => {
  it('edital de abertura move de Previsão para Inscrições', () => {
    expect(transicaoPorEvento({ coluna: 'previsao', tipo: 'abertura' })).toEqual({
      acao: 'mover',
      para: 'inscricoes',
    });
  });

  it('gabarito move de Inscrito para Resultado', () => {
    expect(transicaoPorEvento({ coluna: 'inscrito', tipo: 'gabarito' })).toEqual({
      acao: 'mover',
      para: 'resultado',
    });
  });

  it('resultado final com nome (confiança alta) move para Aprovado', () => {
    expect(
      transicaoPorEvento({ coluna: 'resultado', tipo: 'resultado_final', nome: 'alta' }),
    ).toEqual({
      acao: 'mover',
      para: 'aprovado',
    });
  });

  it('nunca arquiva como reprovado sozinho: só sugere', () => {
    const t = transicaoPorEvento({ coluna: 'resultado', tipo: 'resultado_final', nome: null });
    expect(t).toMatchObject({ acao: 'sugerir', para: 'arquivo', motivo: 'reprovado' });
  });

  it('nomeação só move com confiança alta', () => {
    expect(transicaoPorEvento({ coluna: 'aprovado', tipo: 'nomeacao', nome: 'alta' })).toEqual({
      acao: 'mover',
      para: 'nomeado',
    });
    expect(transicaoPorEvento({ coluna: 'aprovado', tipo: 'nomeacao', nome: 'media' })).toBeNull();
    expect(transicaoPorEvento({ coluna: 'inscrito', tipo: 'nomeacao', nome: 'alta' })).toEqual({
      acao: 'mover',
      para: 'nomeado',
    });
    expect(transicaoPorEvento({ coluna: 'previsao', tipo: 'nomeacao', nome: 'alta' })).toBeNull();
  });

  it('cancelamento só sinaliza, não move', () => {
    expect(transicaoPorEvento({ coluna: 'inscrito', tipo: 'cancelamento' })).toMatchObject({
      acao: 'sinalizar',
    });
  });

  it('cartão arquivado não se move', () => {
    expect(transicaoPorEvento({ coluna: 'arquivo', tipo: 'abertura' })).toBeNull();
  });
});

describe('regras de transição por prazo', () => {
  const hoje = new Date('2027-03-10');

  it('fim das inscrições sem confirmação pergunta ao usuário', () => {
    expect(
      transicaoPorPrazo({ coluna: 'inscricoes', hoje, inscricaoFim: new Date('2027-03-01') }),
    ).toMatchObject({
      acao: 'sugerir',
      motivo: 'nao_inscrito',
    });
  });

  it('data da prova passou move para Resultado', () => {
    expect(
      transicaoPorPrazo({ coluna: 'inscrito', hoje, dataProva: new Date('2027-03-05') }),
    ).toEqual({
      acao: 'mover',
      para: 'resultado',
    });
  });

  it('validade expirada só sugere arquivar', () => {
    expect(
      transicaoPorPrazo({ coluna: 'aprovado', hoje, validadeAte: new Date('2027-03-01') }),
    ).toMatchObject({
      acao: 'sugerir',
      motivo: 'expirado',
    });
  });
});

describe('utilitários do quadro', () => {
  it('monta o título Órgão - Cargo - Salário', () => {
    expect(tituloCartao('SEFAZ-MT', 'Analista de TI', 12000)).toBe(
      'SEFAZ-MT - Analista de TI - R$ 12.000,00',
    );
  });

  it('conta dias até uma data', () => {
    expect(diasAte(new Date('2027-03-13'), new Date(2027, 2, 10))).toBe(3);
  });
});
