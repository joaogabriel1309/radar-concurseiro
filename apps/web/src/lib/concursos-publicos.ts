import { cacheLife } from 'next/cache';
import { buscarPublico } from '@/lib/api';
import type { Concurso, Evento } from '@/lib/tipos';

export type ConcursoPublico = Concurso & { eventos: Evento[] };

/** Dados públicos de um concurso, em cache por uma hora (páginas de SEO). */
export async function buscarConcurso(slug: string) {
  'use cache';
  cacheLife('hours');
  return buscarPublico<ConcursoPublico>(`/concursos/${encodeURIComponent(slug)}`);
}

export async function listarConcursos() {
  'use cache';
  cacheLife('hours');
  return (
    (await buscarPublico<{ slug: string; uf: string; atualizadoEm: string }[]>('/concursos')) ?? []
  );
}
