import { describe, expect, it } from 'vitest';
import { concursoCompativel } from './perfil.js';

const perfil = {
  ufs: ['MT'],
  esferas: [],
  escolaridades: ['superior' as const],
  palavrasChave: ['TI', 'sistemas'],
  salarioMinimo: 5000,
  aceitaTemporario: false,
};

const concurso = {
  uf: 'MT',
  esfera: 'estadual' as const,
  orgao: 'SEFAZ-MT',
  cargos: [{ nome: 'Analista de Sistemas', escolaridade: 'superior' as const, salario: 12000 }],
};

describe('compatibilidade com o perfil (F1)', () => {
  it('aceita concurso que bate com UF, escolaridade, salário e palavra-chave', () => {
    expect(concursoCompativel(perfil, concurso)).toBe(true);
  });

  it('recusa outra UF, salário baixo, temporário ou cargo sem a palavra-chave', () => {
    expect(concursoCompativel(perfil, { ...concurso, uf: 'SP' })).toBe(false);
    expect(
      concursoCompativel(perfil, {
        ...concurso,
        cargos: [{ ...concurso.cargos[0]!, salario: 3000 }],
      }),
    ).toBe(false);
    expect(concursoCompativel(perfil, { ...concurso, temporario: true })).toBe(false);
    expect(
      concursoCompativel(perfil, {
        ...concurso,
        cargos: [{ ...concurso.cargos[0]!, nome: 'Auditor Fiscal' }],
      }),
    ).toBe(false);
  });

  it('palavra-chave casa com a sigla do cargo (TI = Tecnologia da Informação)', () => {
    const cargoTi = {
      nome: 'Técnico em Tecnologia da Informação',
      escolaridade: 'superior' as const,
      salario: 6000,
    };
    expect(concursoCompativel(perfil, { ...concurso, cargos: [cargoTi] })).toBe(true);
  });

  it('perfil vazio aceita qualquer concurso', () => {
    const vazio = {
      ufs: [],
      esferas: [],
      escolaridades: [],
      palavrasChave: [],
      salarioMinimo: null,
      aceitaTemporario: true,
    };
    expect(concursoCompativel(vazio, { ...concurso, uf: 'SP' })).toBe(true);
  });
});
