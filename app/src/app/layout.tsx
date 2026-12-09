import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import '@/styles/globals.css';

// IBM Plex, la misma del panel de administración: sobria y fácil de leer.
// Archivos en el repo (subconjunto latino de Google Fonts) servidos desde el mismo origen (la CSP no permite
// fuentes externas). No se usa next/font/google: en `next dev --turbopack` Google entrega URLs `/l/font?kit=…&…`
// que Turbopack no sabe resolver ("next/font/google queries have exactly one entry").
const sans = localFont({
  src: [{ path: '../fonts/ibm-plex-sans-latin-var.woff2', weight: '400 700', style: 'normal' }],
  variable: '--font-plex-sans',
  display: 'swap',
});
const mono = localFont({
  src: [
    { path: '../fonts/ibm-plex-mono-latin-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/ibm-plex-mono-latin-500.woff2', weight: '500', style: 'normal' },
  ],
  variable: '--font-plex-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'MatchOnCard · Validación de identidad con la cédula',
  description: 'MatchOnCard compara la huella, el rostro y la firma de una persona con su cédula de identidad chilena, en el momento y desde el teléfono, sin lectores ni apps.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#222324' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
