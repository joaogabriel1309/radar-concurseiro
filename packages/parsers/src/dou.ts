import { XMLParser } from 'fast-xml-parser';
import { unzipSync, strFromU8 } from 'fflate';
import type { AtoSegmentado } from './tipos.js';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '',
  cdataPropName: false,
});

function textoDeHtml(html: string): string {
  return html
    .replace(/<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

/** Lê um XML do INLABS. Cada <article> já é um ato (manual, seção 8.2). */
export function parsearXmlDou(xml: string): AtoSegmentado[] {
  const dados = parser.parse(xml);
  const artigos = [dados?.xml?.article ?? []].flat();
  return artigos.map((a: Record<string, any>) => {
    const identifica = String(a.body?.Identifica ?? '').trim();
    const ementa = String(a.body?.Ementa ?? '').trim();
    const corpo = textoDeHtml(String(a.body?.Texto ?? ''));
    return {
      titulo: identifica || a.name || a.artType || 'Sem título',
      orgao: a.artCategory ? String(a.artCategory).split('/').join(' / ') : null,
      texto: [identifica, ementa, corpo].filter(Boolean).join('\n'),
      pagina: a.numberPage ? Number(a.numberPage) : null,
      url: a.pdfPage ?? null,
    };
  });
}

/** Extrai e lê todos os XMLs de um ZIP de seção do INLABS. */
export function parsearZipDou(zip: Uint8Array): AtoSegmentado[] {
  const arquivos = unzipSync(zip, { filter: (f) => f.name.toLowerCase().endsWith('.xml') });
  return Object.values(arquivos).flatMap((conteudo) => parsearXmlDou(strFromU8(conteudo)));
}
