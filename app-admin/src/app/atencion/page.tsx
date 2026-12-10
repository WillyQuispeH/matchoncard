import type { Metadata } from 'next';
import { Atencion } from '@/components/functional/Soporte/Atencion';

export const metadata: Metadata = { title: 'Por atender · MatchOnCard Admin' };

export default function Page() {
  return <Atencion />;
}
