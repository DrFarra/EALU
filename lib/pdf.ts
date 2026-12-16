import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { htmlFinales, htmlLibres, nombreArchivo, type DatosPdf, type FilaPdf } from '@/lib/pdf-html';

const LOGOS = 'https://www.cnc.una.py/ealu/assets/img/logos/';
const A4 = { width: 595.28, height: 841.89 };

const cacheLogos = new Map<string, string | null>();

/** Escudo de la facultad como data: URL; si no existe, el de la UNA; si nada, null. */
async function logoDe(codigoFacultad: string): Promise<string | null> {
  const cod = codigoFacultad.trim().toUpperCase();
  if (cacheLogos.has(cod)) return cacheLogos.get(cod)!;
  for (const nombre of [cod, 'UNA']) {
    if (!nombre) continue;
    try {
      const resp = await fetch(`${LOGOS}${nombre}.png`);
      if (!resp.ok) continue;
      const blob = await resp.blob();
      const uri = await new Promise<string>((resolve, reject) => {
        const lector = new FileReader();
        lector.onerror = () => reject(new Error('logo ilegible'));
        lector.onload = () => resolve(String(lector.result));
        lector.readAsDataURL(blob);
      });
      cacheLogos.set(cod, uri);
      return uri;
    } catch {}
  }
  cacheLogos.set(cod, null);
  return null;
}

async function compartir(html: string, nombre: string) {
  const { uri } = await Print.printToFileAsync({ html, ...A4 });
  // Renombra el archivo temporal para que al compartir tenga un nombre entendible.
  const origen = new File(uri);
  const destino = new File(Paths.cache, nombre);
  if (destino.exists) destino.delete();
  origen.move(destino);
  await Sharing.shareAsync(destino.uri, { UTI: 'com.adobe.pdf', mimeType: 'application/pdf', dialogTitle: nombre });
}

export async function compartirNotasPdf(
  datos: DatosPdf & { notas: FilaPdf[]; promedio: number | null },
  apellidoNombre: string,
) {
  const logo = await logoDe(datos.codigoFacultad);
  await compartir(htmlFinales(datos, logo), nombreArchivo('notas_finales', datos.codcarsec, apellidoNombre));
}

export async function compartirLibresPdf(comun: DatosPdf, notas: FilaPdf[], usuario: string) {
  const logo = await logoDe(comun.codigoFacultad);
  await compartir(htmlLibres(comun, notas, logo), nombreArchivo('notas_libres', comun.codcarsec, usuario));
}
