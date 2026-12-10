import type { Metadata } from 'next';
import { Guia } from '@/components/functional/Soporte/Guia';

export const metadata: Metadata = { title: 'Guía de soporte · MatchOnCard Admin' };

export default function Page() {
  return <Guia />;
}
