import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Radar do Concurseiro',
    short_name: 'Radar',
    description: 'Seu quadro de concursos que se atualiza sozinho, do edital à posse.',
    start_url: '/quadro',
    display: 'standalone',
    background_color: '#fafafa',
    theme_color: '#047857',
    lang: 'pt-BR',
    icons: [
      { src: '/icon/192', sizes: '192x192', type: 'image/png' },
      { src: '/icon/512', sizes: '512x512', type: 'image/png' },
    ],
  };
}
