import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ContenidoDistribucion } from '@/components/distribucion';
import { SelectorMalla } from '@/components/selector-malla';
import { Aviso, AvisoError, Cargando, ListaDatos, Pantalla, Segmentos, Tarjeta, Titulo, useColores } from '@/components/ui';
import { CabeceraModalInset, Peligro, Spacing } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { compartirLibresPdf, compartirNotasPdf } from '@/lib/pdf';
import type { DatosPdf } from '@/lib/pdf-html';
import { useSesion } from '@/lib/sesion';

const PESTANAS = ['Finales', 'Firmas', 'Parciales', 'Extensión', 'Libres'] as const;
type Pestana = (typeof PESTANAS)[number];

const RUTA: Record<Pestana, string> = {
  Finales: 'notas_finales',
  Firmas: 'firmas',
  Parciales: 'notas_parciales',
  Extensión: 'actividad_extension',
  Libres: 'notas_libres',
};

const VACIO: Record<Pestana, string> = {
  Finales: 'No hay calificaciones finales registradas para esta malla.',
  Firmas: 'No hay firmas registradas en este período.',
  Parciales:
    'No hay parciales cargados. La sección existe, pero los puntajes dependen de que la facultad los suba al sistema.',
  Extensión: 'No hay actividades de extensión universitaria registradas.',
  Libres: 'No hay actas libres registradas.',
};

const NOTA_MINIMA = 2;

type NotaFinal = {
  codasign?: string;
  descripasign?: string;
  codcurso?: number;
  descripcurso?: string;
  codescala?: string;
  nota?: string;
  valornota: number;
  descripnota?: string;
  cantcred?: number;
  anho?: number;
  nroacta?: string;
  fecha?: string;
  observacion?: string;
  [k: string]: any;
};

const fechaCorta = (f: string | number) => {
  const d = new Date(f);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

/** Datos del alumno que van en el encabezado de los PDF. */
function useDatosPdf() {
  const { info, codcarsec, matriculas } = useSesion();
  const a = info?.alumno ?? {};
  const u = info?.user ?? {};
  const carrera = matriculas.find((m) => String(m.codcarsec ?? '').trim() === codcarsec)?.carrera;
  const comun: DatosPdf = {
    facultad: info?.facultad?.nombreCompleto ?? info?.facultad?.nombre ?? '',
    codigoFacultad: info?.facultad?.codigo ?? '',
    carrera: String(carrera ?? '').trim(),
    nombre: String(u.nameAndSurname ?? `${String(a.nombre ?? '')} ${String(a.apellido ?? '')}`.trim()),
    cedula: String(a.cedula ?? u.username ?? '').trim(),
    codcarsec,
  };
  return {
    comun,
    apellidoNombre: `${String(a.apellido ?? '').trim()}_${String(a.nombre ?? '').trim()}`,
    usuario: String(u.username ?? '').trim(),
  };
}

function BotonPdf({ etiqueta, generar }: { etiqueta: string; generar: () => Promise<void> }) {
  const c = useColores();
  const [generando, setGenerando] = useState(false);
  const alTocar = async () => {
    setGenerando(true);
    try {
      await generar();
    } catch (e) {
      Alert.alert('No se pudo generar el PDF', e instanceof Error ? e.message : 'Error desconocido.');
    } finally {
      setGenerando(false);
    }
  };
  return (
    <Pressable
      onPress={alTocar}
      disabled={generando}
      style={[estilos.orden, { backgroundColor: c.backgroundElement, opacity: generando ? 0.5 : 1 }]}>
      <Text style={{ color: c.textSecondary, fontSize: 13 }}>{etiqueta}</Text>
      <Text style={{ color: c.marca, fontSize: 13, fontWeight: '600' }}>
        {generando ? 'Generando PDF…' : 'Descargar PDF'}
      </Text>
    </Pressable>
  );
}

export default function Notas() {
  const { codcarsec } = useSesion();
  const [pestana, setPestana] = useState<Pestana>('Finales');
  const { datos, error, cargando, refrescando, recargar } = useApi<any>(
    codcarsec ? `${RUTA[pestana]}/${codcarsec}` : null,
  );

  return (
    <Pantalla refrescando={refrescando} onRefresh={recargar}>
      <SelectorMalla />
      <Segmentos opciones={PESTANAS} valor={pestana} onCambio={setPestana} />
      {cargando ? (
        <Cargando />
      ) : error ? (
        <AvisoError texto={error} onReintentar={recargar} />
      ) : pestana === 'Finales' ? (
        <Finales datos={datos} />
      ) : pestana === 'Firmas' ? (
        <Firmas datos={datos} />
      ) : pestana === 'Extensión' ? (
        <ExtensionUniv datos={datos} />
      ) : pestana === 'Libres' ? (
        <Libres datos={datos} />
      ) : (
        <ListaDatos datos={datos} vacio={VACIO[pestana]} />
      )}
    </Pantalla>
  );
}

function Finales({ datos }: { datos: { notas?: NotaFinal[]; promedio?: number } | null }) {
  const c = useColores();
  const { codcarsec } = useSesion();
  const { comun, apellidoNombre } = useDatosPdf();
  const [ultimosPrimero, setUltimosPrimero] = useState(true);
  const [detalle, setDetalle] = useState<NotaFinal | null>(null);

  // Las extensiones (escala EXT) no cuentan como materias.
  const notas = (datos?.notas ?? []).filter((n) => String(n.codescala ?? '').trim().toUpperCase() !== 'EXT');

  const porCurso = new Map<number | string, { titulo: string; notas: NotaFinal[] }>();
  for (const n of notas) {
    const clave = n.codcurso ?? 'Sin curso';
    let g = porCurso.get(clave);
    if (!g) {
      g = { titulo: n.descripcurso?.trim() ?? 'Sin curso', notas: [] };
      porCurso.set(clave, g);
    }
    g.notas.push(n);
  }
  const grupos = [...porCurso.entries()].sort((a, b) => Number(a[0]) - Number(b[0])).map(([, g]) => g);
  if (ultimosPrimero) grupos.reverse();

  if (notas.length === 0) return <Aviso texto={VACIO.Finales} />;

  return (
    <>
      <Tarjeta>
        <View style={estilos.entreFilas}>
          <View>
            <Text style={{ color: c.textSecondary, fontSize: 14 }}>Promedio general</Text>
            <Text style={{ color: c.textSecondary, fontSize: 12 }}>Sobre {notas.length} materias</Text>
          </View>
          <Text style={[estilos.promedio, { color: c.text }]}>{datos?.promedio?.toFixed(2) ?? '—'}</Text>
        </View>
      </Tarjeta>

      <Pressable
        onPress={() => setUltimosPrimero(!ultimosPrimero)}
        style={[estilos.orden, { backgroundColor: c.backgroundElement }]}>
        <Text style={{ color: c.textSecondary, fontSize: 13 }}>Orden</Text>
        <Text style={{ color: c.marca, fontSize: 13, fontWeight: '600' }}>
          {ultimosPrimero ? 'Últimos semestres primero' : 'Primeros semestres primero'}
        </Text>
      </Pressable>

      <BotonPdf
        etiqueta="Notas finales"
        generar={() => compartirNotasPdf({ ...comun, notas, promedio: datos?.promedio ?? null }, apellidoNombre)}
      />

      {grupos.map((g) => (
        <View key={g.titulo} style={{ gap: 12 }}>
          <Titulo>{g.titulo}</Titulo>
          {g.notas.map((n, i) => (
            <FilaNota key={`${n.codasign}-${i}`} nota={n} onDetalle={() => setDetalle(n)} />
          ))}
        </View>
      ))}

      <DetalleNota nota={detalle} codcarsec={codcarsec} onCerrar={() => setDetalle(null)} />
    </>
  );
}

function FilaNota({ nota, onDetalle }: { nota: NotaFinal; onDetalle: () => void }) {
  const c = useColores();
  const sub = [
    nota.codasign?.trim(),
    nota.descripnota?.trim(),
    nota.cantcred ? `${nota.cantcred} créd.` : null,
    nota.anho,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable onPress={onDetalle}>
      <Tarjeta>
        <View style={estilos.filaNota}>
          <View style={estilos.notaCaja}>
            <Text style={[estilos.notaValor, { color: nota.valornota < NOTA_MINIMA ? Peligro : c.text }]}>
              {nota.nota?.trim() ?? nota.nota}
            </Text>
          </View>
          <View style={estilos.filaTexto}>
            <Text style={[estilos.asignatura, { color: c.text }]}>{nota.descripasign?.trim() ?? nota.descripasign}</Text>
            <Text style={{ color: c.textSecondary, fontSize: 13 }}>{sub}</Text>
          </View>
          <Text style={{ color: c.marca, fontSize: 13, fontWeight: '600' }}>Más info</Text>
        </View>
      </Tarjeta>
    </Pressable>
  );
}

function DetalleNota({ nota, codcarsec, onCerrar }: { nota: NotaFinal | null; codcarsec: string; onCerrar: () => void }) {
  const c = useColores();
  if (!nota) return null;

  const filas: [string, unknown][] = [
    ['Asignatura', nota.descripasign?.trim()],
    ['Código', nota.codasign?.trim()],
    ['Curso', nota.descripcurso?.trim()],
    ['Nota', `${nota.nota?.trim() ?? ''} (${nota.descripnota?.trim() ?? ''})`],
    ['Créditos', nota.cantcred ? String(nota.cantcred) : null],
    ['Acta', nota.nroacta?.trim() || null],
    ['Fecha', nota.fecha ? fechaCorta(nota.fecha) : null],
    ['Escala', nota.codescala?.trim() || null],
    ['Año', nota.anho != null ? String(nota.anho) : null],
    ['Observación', nota.observacion],
  ];

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onCerrar} onDismiss={onCerrar}>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={estilos.modalCabecera}>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700', flex: 1 }}>Detalle del acta</Text>
          <Pressable onPress={onCerrar} hitSlop={12}>
            <Text style={{ color: c.marca, fontSize: 16 }}>Cerrar</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: Spacing.three, gap: Spacing.two }}>
          <Tarjeta>
            {filas
              .filter(([, v]) => v != null && v !== '')
              .map(([k, v]) => (
                <View key={k} style={estilos.detalleFila}>
                  <Text style={{ color: c.textSecondary, fontSize: 13, flex: 1 }}>{k}</Text>
                  <Text style={{ color: c.text, fontSize: 15, flex: 1.4, textAlign: 'right' }} selectable>
                    {String(v)}
                  </Text>
                </View>
              ))}
          </Tarjeta>
          <ContenidoDistribucion origen={{ tipo: 'nota', nota }} codcarsec={codcarsec} />
        </ScrollView>
      </View>
    </Modal>
  );
}

function Libres({ datos }: { datos: any[] | null }) {
  const c = useColores();
  const { comun, usuario } = useDatosPdf();
  if (!datos?.length) return <Aviso texto={VACIO.Libres} />;
  return (
    <>
      <BotonPdf etiqueta="Notas libres" generar={() => compartirLibresPdf(comun, datos, usuario)} />
      {datos.map((d, i) => {
        const sub = [
          d.cursoStr ?? d.descripcurso?.trim(),
          d.nroacta?.trim() ? `Acta ${d.nroacta.trim()}` : null,
          d.fechaExaDMY,
          d.cantcred ? `${d.cantcred} créd./hs` : null,
        ]
          .filter(Boolean)
          .join(' · ');
        return (
          <Tarjeta key={i}>
            <View style={{ gap: 4 }}>
              <Text style={[estilos.asignatura, { color: c.text }]}>{d.descripasign?.trim()}</Text>
              <Text style={{ color: c.textSecondary, fontSize: 13 }}>{sub}</Text>
              {d.nota ? (
                <Text style={{ color: c.text, fontSize: 15, fontWeight: '600', marginTop: 4 }}>
                  {d.nota.trim()} ({d.descripnota?.trim()})
                </Text>
              ) : null}
            </View>
          </Tarjeta>
        );
      })}
    </>
  );
}

function Firmas({ datos }: { datos: any[] | null }) {
  const c = useColores();
  if (!datos?.length) return <Aviso texto={VACIO.Firmas} />;
  return (
    <>
      {datos.map((f, i) => (
        <Tarjeta key={i}>
          <View style={{ gap: 4 }}>
            <Text style={[estilos.asignatura, { color: c.text }]}>{f.asigndescrip?.trim()}</Text>
            <Text style={{ color: c.textSecondary, fontSize: 13 }}>
              {[f.cursodescrip?.trim(), f.anho].filter(Boolean).join(' · ')}
            </Text>
            <View style={estilos.entreFilas}>
              {f.duracionfirma ? (
                <Text style={{ color: c.textSecondary, fontSize: 13 }}>Duración: {f.duracionfirma} períodos</Text>
              ) : (
                <View />
              )}
              {typeof f.promedioponderado === 'number' ? (
                <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{f.promedioponderado.toFixed(2)}</Text>
              ) : null}
            </View>
          </View>
        </Tarjeta>
      ))}
    </>
  );
}

const VISTAS_EXTENSION = ['Actividades', 'Por tipo'] as const;

function ExtensionUniv({ datos }: { datos: any }) {
  const c = useColores();
  const [vista, setVista] = useState<(typeof VISTAS_EXTENSION)[number]>('Actividades');
  const r = datos?.resumenExtension;
  if (!r) return <Aviso texto={VACIO.Extensión} />;
  const actividades: any[] = r.extensionList ?? datos?.extensionList ?? [];
  const completo = r.creds_completo === 'S';

  return (
    <>
      <Tarjeta>
        <View style={estilos.entreFilas}>
          <Text style={{ color: c.textSecondary, fontSize: 14 }}>Créditos de extensión</Text>
          <Text style={{ color: completo ? c.text : Peligro, fontSize: 15, fontWeight: '700' }}>
            {completo ? 'COMPLETO' : 'PENDIENTE'}
          </Text>
        </View>
        <View style={estilos.metricas}>
          <Metrica valor={`${r.horasCumplidas}`} de={`${r.horasRequeridas}`} etiqueta="Horas" />
          <Metrica valor={`${r.activcount}`} de={`${r.minactreq}`} etiqueta="Actividades" />
          <Metrica valor={`${r.horasAjustadas}`} etiqueta="Ajustadas" />
        </View>
      </Tarjeta>

      <Segmentos opciones={VISTAS_EXTENSION} valor={vista} onCambio={setVista} />

      {vista === 'Por tipo' ? (
        <ListaDatos datos={datos?.resumenExtensionPorTipoEvento} vacio="No hay resumen por tipo de actividad." />
      ) : !actividades.length ? (
        <Aviso texto="No hay actividades registradas." />
      ) : (
        actividades.map((a, i) => {
          const fechas = [a.fechaInicio ? fechaCorta(a.fechaInicio) : null, a.fechaFin ? fechaCorta(a.fechaFin) : null]
            .filter(Boolean)
            .filter((v, j, arr) => arr.indexOf(v) === j)
            .join(' – ');
          return (
            <Tarjeta key={i}>
              <View style={{ gap: 4 }}>
                <Text style={[estilos.asignatura, { color: c.text }]}>{a.descripcion?.trim()}</Text>
                <Text style={{ color: c.textSecondary, fontSize: 13 }}>
                  {[a.tipoEvento?.trim(), a.anho].filter(Boolean).join(' · ')}
                </Text>
                <View style={estilos.entreFilas}>
                  <Text style={{ color: c.textSecondary, fontSize: 13 }}>{fechas}</Text>
                  <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{a.horasEvento} h</Text>
                </View>
              </View>
            </Tarjeta>
          );
        })
      )}
    </>
  );
}

function Metrica({ valor, de, etiqueta }: { valor: string; de?: string; etiqueta: string }) {
  const c = useColores();
  return (
    <View style={{ gap: 1 }}>
      <Text style={{ color: c.text, fontSize: 20, fontWeight: '700' }}>
        {valor}
        {de ? <Text style={{ color: c.textSecondary, fontSize: 14 }}> / {de}</Text> : null}
      </Text>
      <Text style={{ color: c.textSecondary, fontSize: 12 }}>{etiqueta}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  entreFilas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  promedio: { fontSize: 32, fontWeight: '700' },
  orden: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    marginTop: Spacing.two,
  },
  filaNota: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  notaCaja: { width: 32, alignItems: 'center' },
  notaValor: { fontSize: 26, fontWeight: '700' },
  filaTexto: { flex: 1, gap: 4 },
  asignatura: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
  metricas: { flexDirection: 'row', gap: Spacing.five, marginTop: Spacing.two },
  modalCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.three,
    paddingTop: Spacing.three + CabeceraModalInset,
    gap: Spacing.three,
  },
  detalleFila: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
});
