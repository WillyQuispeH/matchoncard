'use client';
import { Button } from '@/components/ui/Button';
import { usePanel } from '@/store/hooks/usePanel.hook';

// Copia el resumen del caso (estado, fechas, motivo, qué falta) para pegarlo en la respuesta al cliente
export function CopiarResumen({ texto }: { texto: () => string }) {
  const { panelAviso } = usePanel();
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto()); panelAviso('Resumen del caso copiado'); } catch { panelAviso('No se pudo copiar'); }
  };
  return <Button tamano="sm" onClick={() => void copiar()}>Copiar resumen</Button>;
}
