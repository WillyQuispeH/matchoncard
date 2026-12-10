import { useShallow } from 'zustand/react/shallow';
import { useSoporteStore } from '../zustand/soporte.store';

// mensaje del último error de una acción (para mostrarlo justo después de fallar)
const errorAccion = () => useSoporteStore.getState().estadoAccion.error;

export const useSoporte = () => ({
  errorAccion,
  ...useSoporteStore(useShallow((s) => ({
    busqueda: s.busqueda,
    persona: s.persona,
    rutFicha: s.rutFicha,
    atencion: s.atencion,
    recorrido: s.recorrido,
    notas: s.notas,
    estadoBusqueda: s.estadoBusqueda,
    estadoPersona: s.estadoPersona,
    estadoAtencion: s.estadoAtencion,
    estadoAccion: s.estadoAccion,
    soporteBuscar: s.soporteBuscar,
    soporteLimpiarBusqueda: s.soporteLimpiarBusqueda,
    soportePersona: s.soportePersona,
    soporteAtencion: s.soporteAtencion,
    soporteRecorrido: s.soporteRecorrido,
    soporteEnlace: s.soporteEnlace,
    soporteNotas: s.soporteNotas,
    soporteAgregarNota: s.soporteAgregarNota,
  }))),
});
