import type { Metadata } from 'next';
import { FichaPersona } from '@/components/functional/Soporte/FichaPersona';

export const metadata: Metadata = { title: 'Ficha de la persona · MatchOnCard Admin' };

export default function Page() {
  return <FichaPersona />;
}
