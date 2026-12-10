'use client';
import { Button } from '@/components/ui/Button';
import { Section } from '@/components/ui/Section';
import { ayudaMotivo } from '@/utils/soporte';
import { usePanel } from '@/store/hooks/usePanel.hook';

// Motivos de la validación en palabras simples, con la respuesta sugerida para darle a la persona
export function MotivosExplicados({ motivos }: { motivos: string[] }) {
  const { panelAviso } = usePanel();
  if (!motivos.length) return null;
  const copiar = async (t: string) => {
    try { await navigator.clipboard.writeText(t); panelAviso('Respuesta copiada'); } catch { panelAviso('No se pudo copiar'); }
  };
  return (
    <Section titulo="Por qué quedó así" aviso>
      <div className="grid gap-2.5">
        {motivos.map((m) => {
          const a = ayudaMotivo(m);
          return (
            <div key={m} className="grid gap-1.5 rounded-xl bg-sunken p-3 text-[14px]">
              <b className="font-medium">{a.simple}</b>
              {a.respuesta && (
                <div className="flex items-start gap-2 text-[13px] text-ink-2">
                  <span className="flex-1"><span className="text-ink-3">Respuesta sugerida: </span>“{a.respuesta}”</span>
                  <Button tamano="sm" variante="ghost" onClick={() => void copiar(a.respuesta)}>Copiar</Button>
                </div>
              )}
              <span className="font-mono text-[11px] text-ink-3">{m}</span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}
