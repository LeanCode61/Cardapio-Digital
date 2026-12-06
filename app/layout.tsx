import './globals.css';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = { title: 'PEDIDA', description: 'Cardápio digital com pedidos pelo WhatsApp' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#6336D8' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
