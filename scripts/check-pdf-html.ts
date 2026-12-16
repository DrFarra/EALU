// Prueba rápida de las plantillas de PDF: node --experimental-strip-types scripts/check-pdf-html.ts
import assert from 'node:assert/strict';

import { agrupar, asignatura, htmlFinales, nombreArchivo, sinAcentos, txt } from '../lib/pdf-html.ts';

assert.equal(sinAcentos('Fisiología Ñandutí pingüino'), 'Fisiologia Ñanduti pinguino');
assert.equal(txt(' A & <b> '), 'A &amp; &lt;b&gt;');
assert.equal(asignatura('Anatomía').pt, 9);
assert.equal(asignatura('x'.repeat(80)).texto.length, 63);

const g = agrupar([
  { codcurso: 2, descripcurso: 'Segundo', descripasign: 'B' },
  { codcurso: 1, descripcurso: 'Primero', descripasign: 'A' },
  { codcurso: 2, descripcurso: 'Segundo', descripasign: 'C' },
]);
assert.deepEqual(
  g.map((x) => [x.titulo, x.filas.length]),
  [
    ['Primero', 1],
    ['Segundo', 2],
  ],
);

assert.equal(nombreArchivo('notas_finales', '123', 'Silva Amarilla_Emilio José'), 'notas_finales_123_SilvaAmarilla_EmilioJose.pdf');

const html = htmlFinales(
  {
    facultad: 'Facultad de Ciencias Médicas',
    codigoFacultad: 'FCM',
    carrera: 'Medicina',
    nombre: 'Prueba',
    cedula: '1',
    codcarsec: '123',
    notas: [{ codcurso: 1, descripcurso: 'Primero', descripasign: 'A', nota: '5', descripnota: 'Sobresaliente' }],
    promedio: 4.567,
  },
  null,
);
assert.ok(html.includes('PROMEDIO: 4.57'));
assert.ok(html.includes('<td class="n">1)</td>'));
assert.ok(html.includes('(INCOMPLETO)'));

console.log('pdf-html OK');
