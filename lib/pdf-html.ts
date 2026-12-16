/** Plantillas HTML para los PDF de notas (formato parecido al del sistema EALU). */

export type DatosPdf = {
  facultad: string;
  codigoFacultad: string;
  carrera: string;
  nombre: string;
  cedula: string;
  codcarsec: string;
};

export type FilaPdf = {
  codcurso?: number;
  cursoStr?: string;
  descripcurso?: string;
  cursocompleto?: string;
  descripasign?: string;
  fechaExaDMY?: string;
  nroacta?: string;
  puntajeef?: string | number;
  nota?: string;
  descripnota?: string;
  cantcred?: string | number;
};

/** Quita tildes de a/e/i/o/u y diéresis de la ü, pero deja la ñ. */
export function sinAcentos(s: unknown) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/([aeio])́|(u)[́̈]/gi, '$1$2')
    .normalize();
}

export function escapar(s: unknown) {
  return String(s ?? '')
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export const txt = (s: unknown) => escapar(sinAcentos(s));

const nombreCurso = (f: FilaPdf) => String(f.cursoStr ?? f.descripcurso ?? '').trim();

/** Ordena por curso y agrupa filas seguidas del mismo curso. */
export function agrupar(filas: FilaPdf[]) {
  const orden = [...filas].sort(
    (a, b) => (a.codcurso ?? 0) - (b.codcurso ?? 0) || nombreCurso(a).localeCompare(nombreCurso(b)),
  );
  const grupos: { titulo: string; filas: FilaPdf[] }[] = [];
  for (const f of orden) {
    const t = nombreCurso(f);
    if (grupos.at(-1)?.titulo !== t) grupos.push({ titulo: t, filas: [] });
    grupos.at(-1)!.filas.push(f);
  }
  return grupos;
}

// shortcut: cortes elegidos a ojo (los valores originales no se pudieron leer del APK)
const LARGO_MEDIO = 42;
const LARGO_MAXIMO = 60;

/** Nombres largos se achican; si igual no entran, se cortan. */
export function asignatura(nombre: unknown) {
  const s = String(nombre ?? '');
  if (s.length <= LARGO_MEDIO) return { texto: s, pt: 9 };
  if (s.length <= LARGO_MAXIMO) return { texto: s, pt: 7 };
  return { texto: s.substring(0, LARGO_MAXIMO) + '...', pt: 6 };
}

function encabezado(d: DatosPdf, logo: string | null, titulo: string) {
  return `<tr><th class="caja" colspan="6">
      <div class="marco">
        ${logo ? `<img class="escudo" src="${logo}" alt="">` : ''}
        <div class="titulos">
          UNIVERSIDAD NACIONAL DE ASUNCIÓN<br>${escapar(d.facultad)}<br>${titulo}
        </div>
      </div>
      <div class="carrera"><b>CARRERA:</b> ${txt(d.carrera)}</div>
      <div class="persona">
        <span><b>NOMBRES Y APELLIDOS:</b> ${txt(d.nombre)}</span>
        <span><b>CÉDULA:</b> ${txt(d.cedula)}</span>
      </div>
    </th></tr>`;
}

const ESTILO = `
  @page { size: A4; margin: 10mm 10mm 10mm 15mm; }
  /* Un documento impreso es blanco siempre. Sin esto, WebKit aplica el esquema
     oscuro del sistema y el PDF sale con fondo negro si el teléfono está en
     modo oscuro. */
  :root { color-scheme: only light; }
  html, body { background: #fff; }
  body { font-family: Helvetica, Arial, sans-serif; font-size: 9pt; color: #000; margin: 0; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .marco { border: 0.3mm solid #b4b4b4; height: 22mm; position: relative;
           box-sizing: border-box; }
  .escudo { position: absolute; left: 1mm; top: 1mm; width: 15mm; height: 15mm;
            object-fit: contain; }
  .titulos { text-align: center; font-weight: bold; padding-top: 1.5mm; line-height: 4mm; }
  .carrera { padding: 1mm 0 0 20mm; border-bottom: 0.2mm solid #000; }
  .persona { display: flex; justify-content: space-between; padding: 1mm 0 0 5mm;
             border-bottom: 0.2mm solid #000; }
  th { font-weight: bold; text-align: left; padding: 2mm 0 0.5mm 0;
       border-bottom: 0.2mm solid #000; }
  th.caja { padding: 0; border: 0; font-weight: normal; }
  td { height: 5mm; padding: 0; vertical-align: bottom; }
  tr.grupo td { font-weight: bold; text-align: center; padding-top: 4mm;
                border-bottom: 0.2mm solid #000; }
  .c { text-align: center; white-space: nowrap; }
  .pie { border-top: 0.2mm solid #000; padding-top: 1.5mm; margin-top: 1mm;
         font-weight: bold; text-align: right; }
`;

const nota = (f: FilaPdf) => `${txt(f.nota)} ${f.nota ? `(${txt(f.descripnota)})` : ''}`;

function fila(n: number, f: FilaPdf, ultimas: string[]) {
  const a = asignatura(f.descripasign);
  return `<tr>
            <td class="n">${n})</td>
            <td style="font-size:${a.pt}pt">${txt(a.texto)}</td>
            <td class="c">${escapar(f.fechaExaDMY)}</td>
            <td class="c">${txt(f.nroacta)}</td>
            <td class="c">${ultimas.join('</td>\n            <td class="c">')}</td>
          </tr>`;
}

export function htmlFinales(d: DatosPdf & { notas: FilaPdf[]; promedio: number | null }, logo: string | null) {
  let n = 0;
  const cuerpo = agrupar(d.notas)
    .map((g) => {
      const completo = String(g.filas[0]?.cursocompleto ?? '').trim().toUpperCase() === 'S';
      return (
        `<tr class="grupo"><td colspan="6">${txt(g.titulo)} ${completo ? '(COMPLETO)' : '(INCOMPLETO)'}</td></tr>` +
        g.filas.map((f) => fila(++n, f, [txt(f.puntajeef), nota(f)])).join('')
      );
    })
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${ESTILO}</style></head><body>
    <table>
      <colgroup><col style="width:7mm"><col><col style="width:20mm">
        <col style="width:15mm"><col style="width:15mm"><col style="width:35mm"></colgroup>
      <thead>
        ${encabezado(d, logo, 'NOTAS FINALES')}
        <tr>
          <th></th><th>ASIGNATURA</th><th class="c">FECHA</th>
          <th class="c">N° ACTA</th><th class="c">PUNTAJE</th><th class="c">NOTA</th>
        </tr>
      </thead>
      <tbody>${cuerpo}</tbody>
    </table>
    <div class="pie">PROMEDIO: ${escapar(d.promedio != null ? d.promedio.toFixed(2) : '')}</div>
  </body></html>`;
}

export function htmlLibres(d: DatosPdf, notas: FilaPdf[], logo: string | null) {
  let n = 0;
  const cuerpo = agrupar(notas)
    .map(
      (g) =>
        `<tr class="grupo"><td colspan="6">${txt(g.titulo)}</td></tr>` +
        g.filas.map((f) => fila(++n, f, [nota(f), txt(f.cantcred)])).join(''),
    )
    .join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>${ESTILO}</style></head><body>
    <table>
      <colgroup><col style="width:7mm"><col><col style="width:20mm">
        <col style="width:15mm"><col style="width:35mm"><col style="width:15mm"></colgroup>
      <thead>
        ${encabezado(d, logo, 'NOTAS LIBRES')}
        <tr>
          <th></th><th>ASIGNATURA</th><th class="c">FECHA</th>
          <th class="c">N° ACTA</th><th class="c">NOTA</th><th class="c">CRED/HS</th>
        </tr>
      </thead>
      <tbody>${cuerpo}</tbody>
    </table>
  </body></html>`;
}

export function nombreArchivo(tipo: string, codcarsec: string, persona: string) {
  return sinAcentos(`${tipo}_${codcarsec}_${persona}`).replace(/[^\w.-]+/g, '') + '.pdf';
}
