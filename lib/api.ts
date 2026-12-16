import * as SecureStore from 'expo-secure-store';

export const BASE = 'https://api.una.py:8443/ealu-backend/';
const CLAVE_CREDENCIALES = 'ealu.credenciales';

export class ApiError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export type Credenciales = { username: string; password: string; codfacul: string };

export async function guardarCredenciales(c: Credenciales) {
  await SecureStore.setItemAsync(CLAVE_CREDENCIALES, JSON.stringify(c));
}

export async function leerCredenciales(): Promise<Credenciales | null> {
  try {
    const crudo = await SecureStore.getItemAsync(CLAVE_CREDENCIALES);
    return crudo ? JSON.parse(crudo) : null;
  } catch {
    return null;
  }
}

export async function borrarCredenciales() {
  try {
    await SecureStore.deleteItemAsync(CLAVE_CREDENCIALES);
  } catch {}
}

/** Abre la sesión (cookie) en el backend de EALU. */
export async function login(c: Credenciales) {
  const body = `username=${encodeURIComponent(c.username)}&password=${encodeURIComponent(c.password)}`;
  let resp: Response;
  try {
    resp = await fetch(`${BASE}login?codfacul=${encodeURIComponent(c.codfacul)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
  } catch {
    throw new ApiError('No se pudo conectar con el servidor de la UNA.');
  }
  if (!resp.ok) {
    const msg =
      resp.status === 401 || resp.status === 403
        ? 'Cédula o contraseña incorrecta.'
        : `El servidor respondió ${resp.status}.`;
    throw new ApiError(msg, resp.status);
  }
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Hace el pedido y maneja lo común:
 * - reintenta GET cuando el servidor da 5xx (hasta 2 veces),
 * - si la sesión venció (401/403, o devuelve HTML en vez de JSON) vuelve a entrar
 *   con las credenciales guardadas y repite una vez.
 */
async function pedir(
  ruta: string,
  init: RequestInit = {},
  reintentarSesion = true,
  esperaJson = true,
  intento = 0,
): Promise<Response> {
  let resp: Response;
  try {
    resp = await fetch(BASE + ruta, {
      ...init,
      headers: { ...(esperaJson ? { Accept: 'application/json' } : {}), ...(init.headers ?? {}) },
    });
  } catch {
    throw new ApiError('Sin conexión con el servidor de la UNA.');
  }

  const esGet = !init.method || init.method === 'GET';
  if (resp.status >= 500 && esGet && intento < 2) {
    // shortcut: espera fija creciente, el backend real no manda Retry-After
    await espera(800 * (intento + 1));
    return pedir(ruta, init, reintentarSesion, esperaJson, intento + 1);
  }

  const tipo = resp.headers.get('content-type') ?? '';
  const sesionVencida =
    resp.status === 401 ||
    resp.status === 403 ||
    (esperaJson && resp.ok && resp.status !== 204 && !tipo.includes('json'));

  if (sesionVencida) {
    if (!reintentarSesion) throw new ApiError('Tu sesión expiró. Iniciá sesión de nuevo.', 401);
    const cred = await leerCredenciales();
    if (!cred) throw new ApiError('Tu sesión expiró. Iniciá sesión de nuevo.', 401);
    await login(cred);
    return pedir(ruta, init, false, esperaJson);
  }

  if (!resp.ok) {
    const msg =
      resp.status >= 500
        ? 'El servidor de la UNA no está respondiendo bien en este momento.'
        : `El servidor respondió ${resp.status}.`;
    throw new ApiError(msg, resp.status);
  }
  return resp;
}

async function leerJson(resp: Response): Promise<any> {
  if (resp.status === 204) return null;
  const texto = await resp.text();
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    throw new ApiError('El servidor devolvió una respuesta que no se pudo leer.');
  }
}

/** Muchas respuestas vienen como { data: ... }: devuelve lo de adentro. */
export function desenvolver<T = any>(x: any): T {
  if (x && typeof x === 'object' && !Array.isArray(x) && 'data' in x) return x.data ?? null;
  return x ?? null;
}

export async function logout() {
  await borrarCredenciales();
  try {
    await fetch(BASE + 'logout', { method: 'POST' });
  } catch {}
}

export async function apiGet<T = any>(ruta: string): Promise<T> {
  return desenvolver<T>(await leerJson(await pedir(ruta, {}, true)));
}

/** Descarga una imagen protegida por la sesión y la devuelve como data: URL. */
export async function obtenerImagen(ruta: string): Promise<string> {
  const resp = await pedir(ruta, {}, true, false);
  const blob = await resp.blob();
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(new ApiError('No se pudo leer la imagen.'));
    lector.onload = () => resolve(String(lector.result));
    lector.readAsDataURL(blob);
  });
}

export async function apiPost<T = any>(ruta: string, cuerpo: unknown): Promise<T> {
  const resp = await pedir(
    ruta,
    { method: 'POST', body: JSON.stringify(cuerpo), headers: { 'Content-Type': 'application/json' } },
    true,
  );
  return leerJson(resp);
}

export async function apiPostForm<T = any>(ruta: string, campos: Record<string, string | number>): Promise<T> {
  const body = Object.entries(campos)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  const resp = await pedir(
    ruta,
    { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    true,
  );
  return leerJson(resp);
}

/** El backend responde { success:false, errorMessage } cuando rechaza una escritura. */
export function verificarEscritura(r: any) {
  if (r && r.success === false) {
    const msg = r.errorMessage?.trim() || 'El servidor rechazó la operación.';
    throw new ApiError(msg, 400);
  }
  return r;
}

export async function cambiarContrasena(actual: string, nueva: string, confirmacion: string) {
  const body =
    `currentPass=${encodeURIComponent(actual)}` +
    `&newPass=${encodeURIComponent(nueva)}` +
    `&confirmPass=${encodeURIComponent(confirmacion)}`;
  const resp = await pedir(
    'perfil/cambiar-contrasenha',
    { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } },
    true,
  );
  const texto = await resp.text();
  if (texto) {
    let r: any;
    try {
      r = JSON.parse(texto);
    } catch {
      r = null;
    }
    if (r && !r.success) throw new ApiError(r.errorMessage || 'No se pudo cambiar la contraseña.');
  }
  // La contraseña guardada tiene que seguir sirviendo para volver a entrar.
  const cred = await leerCredenciales();
  if (cred) await guardarCredenciales({ ...cred, password: nueva });
}

export type Facultad = { id: number | string; codigo: string; nombre: string; mostrar?: boolean };

export async function obtenerFacultades(): Promise<Facultad[]> {
  const msg = 'No se pudo cargar la lista de facultades.';
  let resp: Response;
  try {
    resp = await fetch(BASE + 'facultades', { headers: { Accept: 'application/json' } });
  } catch {
    throw new ApiError(msg);
  }
  if (!resp.ok) throw new ApiError(msg, resp.status);
  let lista: Facultad[];
  try {
    lista = desenvolver(await resp.json());
  } catch {
    throw new ApiError(msg);
  }
  return lista.filter((f) => f.mostrar !== false).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
