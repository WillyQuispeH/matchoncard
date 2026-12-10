import { useShallow } from 'zustand/react/shallow';
import { useTelemetriaStore } from '../zustand/telemetria.store';

export const useTelemetria = () =>
  useTelemetriaStore(useShallow((s) => ({
    filtro: s.filtro,
    resumen: s.resumen,
    lista: s.lista,
    detalle: s.detalle,
    deValidacion: s.deValidacion,
    estadoResumen: s.estadoResumen,
    estadoLista: s.estadoLista,
    estadoDetalle: s.estadoDetalle,
    telemetriaCargar: s.telemetriaCargar,
    telemetriaFiltrar: s.telemetriaFiltrar,
    telemetriaPagina: s.telemetriaPagina,
    telemetriaLimpiar: s.telemetriaLimpiar,
    telemetriaDetalle: s.telemetriaDetalle,
    telemetriaDeValidacion: s.telemetriaDeValidacion,
  })));
