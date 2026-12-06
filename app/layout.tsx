import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'PEDIDA', description: 'Cardápio digital com pedidos pelo WhatsApp' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
