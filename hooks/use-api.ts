import { useCallback, useEffect, useState } from 'react';

import { apiGet } from '@/lib/api';

/** Carga `ruta` al montar (o cuando cambia). `null` = todavía no hay qué pedir. */
export function useApi<T = any>(ruta: string | null) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(
    async (esRefresco: boolean) => {
      if (!ruta) {
        setCargando(false);
        return;
      }
      if (esRefresco) setRefrescando(true);
      else setCargando(true);
      try {
        setDatos(await apiGet<T>(ruta));
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Error desconocido.');
      } finally {
        setCargando(false);
        setRefrescando(false);
      }
    },
    [ruta],
  );

  useEffect(() => {
    cargar(false);
  }, [cargar]);

  const recargar = useCallback(() => cargar(true), [cargar]);

  return { datos, error, cargando, refrescando, recargar };
}
