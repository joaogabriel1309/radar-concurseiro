import type { Escolaridade, Esfera } from './dominio.js';
import { nomeSemPreposicoes, normalizarTexto } from './nomes.js';

/** Siglas das sequências de palavras: "Tecnologia da Informação" gera "TI". */
function siglas(texto: string): Set<string> {
  const palavras = nomeSemPreposicoes(texto).split(' ');
  const resultado = new Set<string>();
  for (let i = 0; i < palavras.length; i++) {
    for (let tamanho = 2; tamanho <= 4 && i + tamanho <= palavras.length; tamanho++) {
      resultado.add(
        palavras
          .slice(i, i + tamanho)
          .map((p) => p[0])
          .join(''),
      );
    }
  }
  return resultado;
}

export interface PerfilCompatibilidade {
  ufs: string[];
  esferas: Esfera[];
  escolaridades: Escolaridade[];
  palavrasChave: string[];
  salarioMinimo: number | null;
  aceitaTemporario: boolean;
}

export interface ConcursoCompatibilidade {
  uf: string;
  esfera: Esfera;
  orgao: string;
  /** Processo seletivo/temporário (não é concurso efetivo). */
  temporario?: boolean;
  cargos: { nome: string; escolaridade: Escolaridade | null; salario: number | null }[];
}

/**
 * Diz se o concurso combina com o perfil de interesse (F1).
 * Listas vazias no perfil significam "qualquer".
 */
export function concursoCompativel(
  perfil: PerfilCompatibilidade,
  concurso: ConcursoCompatibilidade,
): boolean {
  if (perfil.ufs.length && !perfil.ufs.includes(concurso.uf)) return false;
  if (perfil.esferas.length && !perfil.esferas.includes(concurso.esfera)) return false;
  if (!perfil.aceitaTemporario && concurso.temporario) return false;

  const palavras = perfil.palavrasChave.map((p) => normalizarTexto(p));
  return (
    !concurso.cargos.length ||
    concurso.cargos.some((cargo) => {
      if (
        perfil.escolaridades.length &&
        cargo.escolaridade &&
        !perfil.escolaridades.includes(cargo.escolaridade)
      )
        return false;
      if (perfil.salarioMinimo && cargo.salario && cargo.salario < perfil.salarioMinimo)
        return false;
      if (!palavras.length) return true;
      const alvo = ` ${normalizarTexto(`${cargo.nome} ${concurso.orgao}`)} `;
      const siglasCargo = siglas(cargo.nome);
      return palavras.some((p) => alvo.includes(` ${p}`) || siglasCargo.has(p));
    })
  );
}
