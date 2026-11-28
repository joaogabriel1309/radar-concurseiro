import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filtrarAto } from './filtro.js';
import { parsearXmlDou } from './dou.js';
import { segmentarAmm, segmentarIomat } from './segmentar.js';

const fixture = (nome: string) =>
  readFileSync(new URL(`../fixtures/${nome}`, import.meta.url), 'utf8');

describe('IOMAT (edição real de 27/11/2026)', () => {
  const atos = segmentarIomat(JSON.parse(fixture('iomat-2026-11-27-suplemento.json')));

  it('separa os atos pelos marcadores E.G.B', () => {
    expect(atos.length).toBeGreaterThan(5);
    expect(atos[0]).toMatchObject({
      titulo: 'LEI Nº 13.629, DE 27 DE NOVEMBRO DE 2026.',
      pagina: 1,
    });
  });

  it('não deixa marcadores nem número de protocolo no texto', () => {
    for (const ato of atos) expect(ato.texto).not.toMatch(/<#E\.G\.B|^Protocolo/m);
  });
});

describe('AMM (edição real de 27/11/2026)', () => {
  const atos = segmentarAmm(JSON.parse(fixture('amm-2026-11-27-extra.json')));

  it('identifica órgão e título de cada ato', () => {
    expect(atos).toContainEqual(
      expect.objectContaining({
        orgao: 'PREFEITURA MUNICIPAL DE PEDRA PRETA',
        titulo: expect.stringMatching(/^EDITAL COMPLEMENTAR/),
      }),
    );
  });

  it('remove cabeçalhos e rodapés das páginas', () => {
    for (const ato of atos)
      expect(ato.texto).not.toMatch(/Assinado Digitalmente|Jornal Oficial Eletrônico/);
  });
});

describe('DOU (formato INLABS)', () => {
  const atos = parsearXmlDou(fixture('dou-exemplo-formato-inlabs.xml'));

  it('transforma cada article em um ato com órgão, página e link', () => {
    expect(atos).toHaveLength(2);
    expect(atos[0]).toMatchObject({
      titulo: 'EDITAL Nº 1, DE 25 DE NOVEMBRO DE 2026',
      orgao: 'Ministério da Educação / Instituto Federal de Mato Grosso / Reitoria',
      pagina: 80,
    });
    expect(atos[0]!.texto).toContain('abertura de inscrições');
    expect(atos[0]!.url).toContain('pagina=80');
  });
});

describe('filtro barato (seção 8.3)', () => {
  it('passa editais de abertura e atos de pessoal de concurso', () => {
    expect(filtrarAto('Torna pública a abertura de inscrições do Concurso Público')).toContain(
      'abertura',
    );
    expect(filtrarAto('Nomear, em virtude de habilitação em concurso público, FULANO')).toEqual(
      expect.arrayContaining(['abertura', 'pessoal']),
    );
  });

  it('descarta nomeação para cargo em comissão (sem contexto de concurso)', () => {
    expect(filtrarAto('Nomear FULANO para exercer o cargo em comissão de assessor')).toEqual([]);
  });

  it('descarta resultado de licitação', () => {
    expect(
      filtrarAto(
        'RESULTADO DE LICITAÇÃO. Pregão eletrônico. Empresa classificada em primeiro lugar.',
      ),
    ).toEqual([]);
  });

  it('descarta atos sem relação com concursos', () => {
    expect(filtrarAto('LEI Nº 13.629. Acrescenta dispositivo à Lei nº 10.349')).toEqual([]);
  });
});
