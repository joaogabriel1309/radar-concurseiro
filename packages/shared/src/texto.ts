import { normalizarTexto } from './nomes.js';

/** Gera slug de URL: "SEFAZ-MT 2027 Analista" -> "sefaz-mt-2027-analista". */
export function slugificar(texto: string): string {
  return normalizarTexto(texto).toLowerCase().replace(/\s+/g, '-').slice(0, 80);
}

/** Formata data ISO (AAAA-MM-DD) ou Date como DD/MM/AAAA. */
export function formatarData(data: string | Date): string {
  const d = typeof data === 'string' ? new Date(`${data.slice(0, 10)}T12:00:00Z`) : data;
  return d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}
