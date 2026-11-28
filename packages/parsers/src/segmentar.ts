import type { AtoSegmentado } from './tipos.js';

const TITULO_ATO =
  /^(EDITAL|PORTARIA|DECRETO|AVISO|EXTRATO|LEI|RESOLU[CÇ][AÃ]O|ATO|TERMO|HOMOLOGA[CÇ][AÃ]O|RESULTADO|CONVOCA[CÇ][AÃ]O|ERRATA|RETIFICA[CÇ][AÃ]O|INSTRU[CÇ][AÃ]O NORMATIVA)\b/;
const ORGAO_AMM =
  /^(PREFEITURA|C[AÂ]MARA|CONS[OÓ]RCIO|FUNDO|INSTITUTO|SERVI[CÇ]O AUT[OÔ]NOMO|SECRETARIA|AG[EÊ]NCIA|EMPRESA|ASSOCIA[CÇ][AÃ]O)\b.*[A-Z]$/;
const RODAPE_AMM = [
  /Jornal Oficial Eletrônico dos Municípios/,
  /^AMM-MT • /,
  /^\d+$/,
  /^Extra Oficial$/,
  /^Edição (diária|extra)/i,
];

function limparTexto(linhas: string[]): string {
  return linhas
    .join('\n')
    .replace(/-\n(?=[a-zà-ú])/g, '') // junta palavras hifenizadas na quebra de linha
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** IOMAT: cada ato vem entre <#E.G.B#id#página#x> e <#E.G.B#...#.../>. */
export function segmentarIomat(paginas: string[]): AtoSegmentado[] {
  const texto = paginas.map((p, i) => `\n<#PAGINA#${i + 1}>\n${p}`).join('');
  const atos: AtoSegmentado[] = [];
  const marcador = /<#E\.G\.B#(\d+)#(\d+)#\d+>([\s\S]*?)<#E\.G\.B#\1#\d+#\d+\/>/g;
  let ultimoFim = 0;
  for (const m of texto.matchAll(marcador)) {
    // Cabeçalhos entre o ato anterior e este (ex.: "SECRETARIA DE ESTADO DE EDUCAÇÃO").
    const cabecalho = texto
      .slice(ultimoFim, m.index)
      .split('\n')
      .map((l) => l.trim())
      .filter(
        (l) =>
          l &&
          !l.startsWith('<#') &&
          !/^Protocolo \d+/.test(l) &&
          !/^(GOVERNO DO ESTADO|Diário Oficial)/.test(l),
      );
    ultimoFim = m.index + m[0].length;
    const linhas = m[3]!
      .replace(/<#PAGINA#\d+>/g, '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!linhas.length) continue;
    atos.push({
      titulo: linhas[0]!,
      orgao: cabecalho.length ? cabecalho.join(' / ') : null,
      texto: limparTexto(linhas),
      pagina: Number(m[2]),
    });
  }
  return atos;
}

/** AMM: atos começam com o título logo abaixo do órgão ("PREFEITURA MUNICIPAL DE ..."). */
export function segmentarAmm(paginas: string[]): AtoSegmentado[] {
  const atos: AtoSegmentado[] = [];
  let orgao: string | null = null;
  let atual: { titulo: string; orgao: string | null; pagina: number; linhas: string[] } | null =
    null;

  const fechar = () => {
    if (atual)
      atos.push({
        titulo: atual.titulo,
        orgao: atual.orgao,
        pagina: atual.pagina,
        texto: limparTexto(atual.linhas),
      });
    atual = null;
  };

  paginas.forEach((pagina, indice) => {
    for (const bruta of pagina.split('\n')) {
      const linha = bruta.trim();
      if (!linha || RODAPE_AMM.some((r) => r.test(linha))) continue;
      if (ORGAO_AMM.test(linha) && linha === linha.toUpperCase()) {
        fechar();
        orgao = linha;
        continue;
      }
      if (TITULO_ATO.test(linha) && linha === linha.toUpperCase()) {
        fechar();
        atual = { titulo: linha, orgao, pagina: indice + 1, linhas: [linha] };
        continue;
      }
      atual?.linhas.push(linha);
    }
  });
  fechar();
  return atos;
}
