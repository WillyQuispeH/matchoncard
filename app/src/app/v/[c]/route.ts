import { NextResponse, type NextRequest } from 'next/server';

// URL corta del QR de la estampa → /verificar/<id>. Acepta el id en base32 (26 caracteres, la del QR actual,
// que llega en mayúsculas por /V/) o en base64url (22 caracteres, la de las primeras estampas).
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function deBase32(c: string): string {
  let bits = 0, val = 0, hex = '';
  for (const ch of c.toUpperCase()) {
    val = ((val << 5) | B32.indexOf(ch)) & 0xfff; bits += 5;
    if (bits >= 8) { hex += ((val >>> (bits - 8)) & 255).toString(16).padStart(2, '0'); bits -= 8; }
  }
  return hex;
}
export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ c: string }> }) {
  const { c } = await params;
  let h: string;
  if (/^[A-Za-z2-7]{26}$/.test(c)) h = deBase32(c);
  else if (/^[A-Za-z0-9_-]{22}$/.test(c)) h = Buffer.from(c, 'base64url').toString('hex');
  else return new NextResponse('Enlace no válido', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  // redirección relativa: detrás de nginx el origen interno no es el público
  return new NextResponse(null, { status: 308, headers: { Location: `/verificar/${id}`, 'Cache-Control': 'no-store' } });
}
