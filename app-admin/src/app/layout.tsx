import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { AdminShell } from '@/components/functional/Shell/AdminShell';
import '@/styles/globals.css';

// IBM Plex en archivos del repo (subconjunto latino de Google Fonts), servidos desde el mismo origen (la CSP no
// permite fuentes externas). No se usa next/font/google: Google ahora entrega URLs `/l/font?kit=…&…` que Turbopack
// no resuelve ("next/font/google queries have exactly one entry") y el build de producción falla. Igual que en app.
const sans = localFont({
  src: [{ path: '../fonts/ibm-plex-sans-latin-var.woff2', weight: '400 700', style: 'normal' }],
  variable: '--font-plex-sans',
  display: 'swap',
});
const cond = localFont({
  src: [
    { path: '../fonts/ibm-plex-sans-condensed-latin-500.woff2', weight: '500', style: 'normal' },
    { path: '../fonts/ibm-plex-sans-condensed-latin-600.woff2', weight: '600', style: 'normal' },
    { path: '../fonts/ibm-plex-sans-condensed-latin-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-plex-cond',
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
  title: 'MatchOnCard Admin',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0B1116' };

// Todas las páginas pasan por AdminShell: sin sesión se muestra el ingreso.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${sans.variable} ${cond.variable} ${mono.variable}`}>
      <body><AdminShell>{children}</AdminShell></body>
    </html>
  );
}
