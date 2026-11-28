import type { MetadataRoute } from 'next';
import { listarConcursos } from '@/lib/concursos-publicos';

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const concursos = await listarConcursos();
  return [
    { url: SITE, changeFrequency: 'weekly', priority: 1 },
    ...concursos.map((c) => ({
      url: `${SITE}/concursos/${c.uf.toLowerCase()}/${c.slug}`,
      lastModified: c.atualizadoEm,
      changeFrequency: 'daily' as const,
    })),
  ];
}
