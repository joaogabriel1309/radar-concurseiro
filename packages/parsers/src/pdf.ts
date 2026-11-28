import { extractText, getDocumentProxy } from 'unpdf';

/** Extrai o texto de cada página de um PDF (pdf.js, sem dependência do sistema). */
export async function extrairTextoPdf(pdf: Uint8Array): Promise<string[]> {
  const documento = await getDocumentProxy(pdf);
  const { text } = await extractText(documento, { mergePages: false });
  return text;
}
