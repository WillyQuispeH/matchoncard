'use client';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataList } from '@/components/ui/Section';
import { fechaCorta } from '@/utils/formato';
import { TONO_WEBHOOK } from '@/utils/textos';
import { usePanel } from '@/store/hooks/usePanel.hook';
import { useWebhook } from '@/store/hooks/useWebhook.hook';
import type { IWebhook } from '@/store/interfaces/webhook.interface';

interface Props {
  webhooks: IWebhook[] | undefined;
  urlConfirmacion: string | null | undefined;
  urlRetorno: string | null | undefined;
  alActualizar: () => Promise<void>;   // vuelve a pedir el detalle (documento o validación)
}

// Avisos (webhooks) de un documento o una validación, con «Reintentar» en los pendientes y fallidos
export function ListaWebhooks({ webhooks, urlConfirmacion, urlRetorno, alActualizar }: Props) {
  const { panelAviso } = usePanel();
  const { webhookReintentar, errorAccion } = useWebhook();
  const [reintentando, setReintentando] = useState<number | null>(null);

  // vuelve a la cola y sale de inmediato; luego se refresca para ver si se entregó
  const reintentar = async (wid: number) => {
    setReintentando(wid);
    try {
      if (!(await webhookReintentar(wid))) { panelAviso(errorAccion() || 'No se pudo reintentar el webhook.'); return; }
      panelAviso(`Webhook #${wid} en cola: se envía ahora`);
      await new Promise((r) => setTimeout(r, 3000));
      await alActualizar();
    } finally { setReintentando(null); }
  };

  return (
    <>
      <DataList items={[
        ['Se avisa a', urlConfirmacion ? <span key="u" className="break-all font-mono text-[13px]">{urlConfirmacion}</span> : 'Sin webhook configurado'],
        ['Retorno del firmante', urlRetorno ? <span key="r" className="break-all font-mono text-[13px]">{urlRetorno}</span> : '—'],
      ]} />
      {webhooks && webhooks.length > 0 ? (
        <div className="grid gap-2 text-[13px]">
          {webhooks.map((w) => (
            <div key={w.id} className="grid gap-1 rounded-xl bg-sunken p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono">#{w.id}</span>
                <b className="font-mono">{w.evento}</b>
                <Badge tono={TONO_WEBHOOK[w.estado]}>{w.estado}</Badge>
                <span className="ml-auto font-mono text-ink-3">{fechaCorta(w.entregado_en || w.proximo_en)} · {w.intentos} intento(s)</span>
              </div>
              <span className="break-all font-mono text-[12px] text-ink-3">{w.url}</span>
              {((w.ultimo_error && !w.entregado_en) || w.estado === 'pendiente' || w.estado === 'fallido') && (
                <div className="flex flex-wrap items-center gap-2">
                  {w.ultimo_error && !w.entregado_en && <span className="text-warn">{w.ultimo_error}</span>}
                  {(w.estado === 'pendiente' || w.estado === 'fallido') && (
                    <Button tamano="sm" className="ml-auto" disabled={reintentando !== null} onClick={() => void reintentar(w.id)}>
                      {reintentando === w.id ? 'Reintentando…' : 'Reintentar'}
                    </Button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : <p className="text-[13px] text-ink-3">Todavía no se ha enviado ningún aviso.</p>}
    </>
  );
}
