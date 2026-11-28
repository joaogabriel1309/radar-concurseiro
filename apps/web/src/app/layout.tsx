import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Provedores } from './providers';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'Radar do Concurseiro', template: '%s | Radar do Concurseiro' },
  description:
    'Do edital à posse, sem abrir o diário oficial. Seu quadro de concursos que se atualiza sozinho.',
  appleWebApp: { capable: true, title: 'Radar', statusBarStyle: 'default' },
};

export const viewport: Viewport = { themeColor: '#047857' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-zinc-50 text-zinc-900">
        <Provedores>{children}</Provedores>
      </body>
    </html>
  );
}
