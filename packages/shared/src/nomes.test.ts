import { describe, expect, it } from 'vitest';
import { abreviacaoCompativel, classificarMencao, nomeAparece, normalizarTexto } from './nomes.js';

const CANDIDATO = {
  nome: 'João Gabriel da Silva',
  numeroInscricao: '12345',
  cargo: 'Técnico em TI',
  orgao: 'IFMT',
};

describe('normalização de nomes', () => {
  it('remove acentos, pontuação e espaços duplicados', () => {
    expect(normalizarTexto('  José   Ávila-Conceição. ')).toBe('JOSE AVILA CONCEICAO');
  });

  it('encontra o nome com acentuação e preposições diferentes', () => {
    expect(nomeAparece('João Gabriel da Silva', 'NOMEAR JOAO GABRIEL SILVA, inscrição 12345')).toBe(
      true,
    );
  });

  it('aceita abreviações de nomes', () => {
    expect(abreviacaoCompativel('Maria da Silva', 'M. DA SILVA')).toBe(true);
    expect(abreviacaoCompativel('Maria da Silva', 'J. DA SILVA')).toBe(false);
  });
});

describe('níveis de confiança da menção (seção 9.2)', () => {
  it('alta: nome exato + mesmo concurso + inscrição igual', () => {
    const texto = 'NOMEAR JOÃO GABRIEL DA SILVA, inscrição nº 12345, para o cargo de Técnico em TI';
    expect(classificarMencao(CANDIDATO, { texto, mesmoConcurso: true })).toBe('alta');
  });

  it('média: nome exato + mesmo órgão, sem cargo nem inscrição no ato', () => {
    const texto = 'NOMEAR JOAO GABRIEL DA SILVA';
    expect(classificarMencao(CANDIDATO, { texto, orgaoAto: 'IFMT', mesmoConcurso: false })).toBe(
      'media',
    );
  });

  it('baixa: homônimo em outro órgão não gera alerta crítico', () => {
    const texto = 'NOMEAR JOAO GABRIEL DA SILVA para o cargo de Técnico em TI';
    expect(
      classificarMencao(CANDIDATO, {
        texto,
        orgaoAto: 'PREFEITURA DE SINOP',
        mesmoConcurso: false,
      }),
    ).toBe('baixa');
  });

  it('baixa: erro de digitação ou abreviação no ato', () => {
    const ato = {
      texto: 'NOMEAR J. GABRIEL DA SILVA',
      mesmoConcurso: true,
      pessoas: ['J. GABRIEL DA SILVA'],
    };
    expect(classificarMencao(CANDIDATO, ato)).toBe('baixa');
    const digitado = {
      texto: 'NOMEAR JOAO GABRIELL DA SILVA',
      mesmoConcurso: true,
      pessoas: ['JOAO GABRIELL DA SILVA'],
    };
    expect(classificarMencao(CANDIDATO, digitado)).toBe('baixa');
  });

  it('nulo quando o nome não aparece', () => {
    expect(
      classificarMencao(CANDIDATO, {
        texto: 'NOMEAR MARIA SOUZA',
        mesmoConcurso: true,
        pessoas: ['MARIA SOUZA'],
      }),
    ).toBeNull();
  });
});
