import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { esquemaExtracao, type Extracao } from '@radar/shared';

/** Atos maiores que isso (listas com milhares de nomes) só têm o cabeçalho lido pela IA. */
const LIMITE_CARACTERES = 15_000;

const INSTRUCOES = `Você extrai dados estruturados de atos publicados em diários oficiais brasileiros, para um sistema que acompanha concursos públicos e processos seletivos.

Regras:
- tipo_ato: classifique o ato. Use "previsao" para autorização de concurso, comissão organizadora ou contratação de banca; "abertura" para edital de abertura de inscrições; "outro" se não for sobre concurso ou processo seletivo.
- orgao: nome do órgão que realiza o concurso (ex.: "Prefeitura Municipal de Sinop", "SEFAZ-MT", "IFMT").
- esfera e uf: esfera do órgão e sigla do estado. Atos federais usam a UF do órgão quando houver; senão "DF".
- Datas no formato AAAA-MM-DD. Valores em reais como número (12000.5). Use null quando a informação não estiver no texto; nunca invente.
- ano: ano do concurso (o do edital); null se não houver.
- pessoas: só para nomeação, convocação, posse e resultados; liste nome completo como escrito, cargo, classificação e número de inscrição quando houver. Deixe vazio nos demais atos.
- resumo: uma frase curta, em português, dizendo o que o ato faz.
- confianca: de 0 a 1, o quanto você tem certeza da classificação e dos campos principais. Use menos de 0.8 quando o texto estiver truncado, ambíguo ou não tratar de concurso.`;

export interface ResultadoIa {
  extracao: Extracao | null;
  auditoria: Record<string, unknown>;
}

@Injectable()
export class IaService {
  private readonly logger = new Logger(IaService.name);
  private readonly cliente = new Anthropic();
  private readonly modelo: string;
  private readonly esforco: 'low' | 'medium' | 'high';

  constructor(config: ConfigService) {
    this.modelo = config.get('IA_MODELO', 'claude-opus-5-5');
    this.esforco = config.get('IA_ESFORCO', 'medium');
  }

  async extrair(ato: {
    titulo: string;
    orgaoTexto: string | null;
    texto: string;
    fonte: string;
  }): Promise<ResultadoIa> {
    const truncado = ato.texto.length > LIMITE_CARACTERES;
    const prompt = [
      `Fonte: ${ato.fonte}`,
      `Órgão no diário: ${ato.orgaoTexto ?? 'não informado'}`,
      `Título: ${ato.titulo}`,
      truncado
        ? `(Texto longo: abaixo estão só os primeiros ${LIMITE_CARACTERES} caracteres.)`
        : '',
      '',
      ato.texto.slice(0, LIMITE_CARACTERES),
    ].join('\n');

    const resposta = await this.cliente.beta.messages.parse({
      model: this.modelo,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [{ type: 'text', text: INSTRUCOES, cache_control: { type: 'ephemeral' } }],
      output_config: { effort: this.esforco, format: betaZodOutputFormat(esquemaExtracao) },
      messages: [{ role: 'user', content: prompt }],
    });

    const auditoria = {
      modelo: resposta.model,
      esforco: this.esforco,
      truncado,
      prompt,
      stopReason: resposta.stop_reason,
      resposta: resposta.content,
      uso: resposta.usage,
    };

    if (resposta.stop_reason === 'refusal' || !resposta.parsed_output) {
      this.logger.warn(`Extração sem resultado (${resposta.stop_reason}) para "${ato.titulo}"`);
      return { extracao: null, auditoria };
    }
    return { extracao: resposta.parsed_output, auditoria };
  }
}
