import type { Coluna, MotivoArquivo, NivelConfianca, TipoEvento } from './dominio.js';

/**
 * O que fazer com um cartão quando algo acontece (manual, seção 5.2).
 * Regra de ouro: só movimentos "para frente" com confiança alta são automáticos;
 * arquivar sempre vira sugestão para o usuário confirmar.
 */
export type Transicao =
  | { acao: 'mover'; para: Coluna }
  | { acao: 'sugerir'; para: Coluna; motivo?: MotivoArquivo; texto: string }
  | { acao: 'sinalizar'; texto: string };

export interface ContextoEvento {
  coluna: Coluna;
  tipo: TipoEvento;
  /** Nível com que o nome do usuário foi encontrado no ato (resultado/nomeação). */
  nome?: NivelConfianca | null;
}

export function transicaoPorEvento({ coluna, tipo, nome }: ContextoEvento): Transicao | null {
  if (coluna === 'arquivo') return null;

  switch (tipo) {
    case 'cancelamento':
      return { acao: 'sinalizar', texto: 'Concurso cancelado ou suspenso' };

    case 'abertura':
      return coluna === 'previsao' ? { acao: 'mover', para: 'inscricoes' } : null;

    case 'gabarito':
      return coluna === 'inscrito' ? { acao: 'mover', para: 'resultado' } : null;

    case 'resultado_final':
    case 'homologacao':
      if (coluna !== 'resultado' && coluna !== 'inscrito') return null;
      if (nome === 'alta') return { acao: 'mover', para: 'aprovado' };
      if (nome === 'media' || nome === 'baixa')
        return {
          acao: 'sugerir',
          para: 'aprovado',
          texto: 'Seu nome pode estar no resultado. Confira.',
        };
      return {
        acao: 'sugerir',
        para: 'arquivo',
        motivo: 'reprovado',
        texto: 'Não encontramos seu nome no resultado final. Arquivar como reprovado?',
      };

    case 'nomeacao':
    case 'convocacao':
      // Movimento para frente: vale mesmo se o usuário não atualizou o quadro após a prova.
      if (coluna !== 'aprovado' && coluna !== 'resultado' && coluna !== 'inscrito') return null;
      return nome === 'alta' ? { acao: 'mover', para: 'nomeado' } : null;

    default:
      return null;
  }
}

export interface ContextoPrazo {
  coluna: Coluna;
  hoje: Date;
  inscricaoFim?: Date | null;
  dataProva?: Date | null;
  validadeAte?: Date | null;
}

/** Transições disparadas pelo calendário (job vigiar-prazos). */
export function transicaoPorPrazo({
  coluna,
  hoje,
  inscricaoFim,
  dataProva,
  validadeAte,
}: ContextoPrazo): Transicao | null {
  if (coluna === 'inscricoes' && inscricaoFim && inscricaoFim < hoje)
    return {
      acao: 'sugerir',
      para: 'arquivo',
      motivo: 'nao_inscrito',
      texto: 'As inscrições terminaram. Você se inscreveu?',
    };
  if (coluna === 'inscrito' && dataProva && dataProva < hoje)
    return { acao: 'mover', para: 'resultado' };
  if (coluna === 'aprovado' && validadeAte && validadeAte < hoje)
    return {
      acao: 'sugerir',
      para: 'arquivo',
      motivo: 'expirado',
      texto: 'A validade do concurso terminou. Arquivar como expirado?',
    };
  return null;
}

/** Título padronizado do cartão: "Órgão - Cargo - Salário". */
export function tituloCartao(
  orgao: string,
  cargo?: string | null,
  salario?: number | null,
): string {
  const partes = [orgao, cargo];
  if (salario) partes.push(salario.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
  return partes.filter(Boolean).join(' - ');
}

/** Dias inteiros entre hoje e a data (negativo se já passou). */
export function diasAte(data: Date, hoje = new Date()): number {
  const UM_DIA = 86_400_000;
  const inicio = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const fim = Date.UTC(data.getUTCFullYear(), data.getUTCMonth(), data.getUTCDate());
  return Math.round((fim - inicio) / UM_DIA);
}
