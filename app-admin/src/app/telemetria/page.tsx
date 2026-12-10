import type { Metadata } from 'next';
import { Telemetria } from '@/components/functional/Telemetria/Telemetria';

export const metadata: Metadata = { title: 'Telemetría · MatchOnCard Admin' };

export default function Page() {
  return <Telemetria />;
}
