import { File, Paths } from 'expo-file-system';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  apiGet,
  borrarCredenciales,
  guardarCredenciales,
  leerCredenciales,
  login,
  logout,
  type Credenciales,
} from '@/lib/api';

type Estado = 'cargando' | 'fuera' | 'dentro';

export type Matricula = { codcarsec: string; carrera?: string; [k: string]: any };
export type InfoSesion = { matriculaList?: Matricula[]; [k: string]: any };

type Sesion = {
  estado: Estado;
  info: InfoSesion | null;
  matriculas: Matricula[];
  codcarsec: string;
  elegirMatricula: (codcarsec: string) => void;
  iniciarSesion: (c: Credenciales) => Promise<void>;
  cerrarSesion: () => Promise<void>;
};

const Contexto = createContext<Sesion | null>(null);

/**
 * El Keychain de iOS sobrevive a la desinstalación. Un archivo en Documents no:
 * si falta, es una instalación nueva y hay que olvidar credenciales viejas.
 */
function esInstalacionNueva() {
  try {
    const marca = new File(Paths.document, 'ealu-instalado');
    if (marca.exists) return false;
    marca.create();
    marca.write(new Date().toISOString());
    return true;
  } catch {
    return false;
  }
}

export function SesionProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>('cargando');
  const [info, setInfo] = useState<InfoSesion | null>(null);
  const [elegida, setElegida] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      if (esInstalacionNueva()) {
        await borrarCredenciales();
        if (activo) setEstado('fuera');
        return;
      }
      const cred = await leerCredenciales();
      if (!cred) {
        if (activo) setEstado('fuera');
        return;
      }
      try {
        await login(cred);
        const i = await apiGet<InfoSesion>('sesion-ealu/info');
        if (!activo) return;
        setInfo(i);
        setEstado('dentro');
      } catch {
        if (activo) setEstado('fuera');
      }
    })();
    return () => {
      activo = false;
    };
  }, []);

  const iniciarSesion = async (cred: Credenciales) => {
    try {
      await login(cred);
      await guardarCredenciales(cred);
      const i = await apiGet<InfoSesion>('sesion-ealu/info');
      setInfo(i);
      setElegida(null);
      setEstado('dentro');
    } catch (e) {
      await borrarCredenciales();
      throw e;
    }
  };

  const cerrarSesion = async () => {
    setInfo(null);
    setElegida(null);
    setEstado('fuera');
    await logout();
  };

  const matriculas = info?.matriculaList ?? [];
  const codcarsec = elegida ?? String(matriculas[0]?.codcarsec ?? '').trim();

  return (
    <Contexto.Provider
      value={{ estado, info, matriculas, codcarsec, elegirMatricula: setElegida, iniciarSesion, cerrarSesion }}>
      {children}
    </Contexto.Provider>
  );
}

export function useSesion() {
  const s = useContext(Contexto);
  if (!s) throw new Error('useSesion debe usarse dentro de <SesionProvider>');
  return s;
}
