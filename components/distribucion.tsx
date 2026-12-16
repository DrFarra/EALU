import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Aviso, Cargando, Tarjeta, Titulo, useColores } from '@/components/ui';
import { CabeceraModalInset, Spacing } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';

/** De dónde sale la distribución: una nota final ya rendida o una materia inscripta. */
export type OrigenDistribucion =
  | { tipo: 'nota'; nota: { codasign?: string; anho?: number | string; valornota?: number; descripasign?: string } }
  | {
      tipo: 'inscripcion';
      materia: {
        codcurso?: number | string;
        codasign?: string;
        anho?: number | string;
        convocatoria?: number | string;
        turno?: string;
        seccion?: string;
        asignatura?: string;
      };
    };

const COLOR_NOTA: Record<string, string> = { 1: '#e5484d', 2: '#f76b15', 3: '#ffc53d', 4: '#3e63dd', 5: '#46a758' };

type Grupo = { nombre: string | null; notas: string[]; porcentajes: number[]; total: number };

function rutaDe(o: OrigenDistribucion, codcarsec: string) {
  const cc = encodeURIComponent(codcarsec);
  if (o.tipo === 'nota') {
    const n = o.nota;
    return (
      `infoexafinal?codcarsec=${cc}` +
      `&codasign=${encodeURIComponent(n.codasign?.trim() ?? '')}` +
      `&anho=${n.anho ?? ''}` +
      `&codnota=${n.valornota ?? ''}`
    );
  }
  const m = o.materia;
  return (
    `infoasignatura?codcarsec=${cc}` +
    `&codcurso=${m.codcurso ?? ''}` +
    `&codasign=${encodeURIComponent(m.codasign?.trim() ?? '')}` +
    `&anho=${m.anho ?? ''}` +
    `&convocatoria=${m.convocatoria ?? ''}` +
    `&turno=${encodeURIComponent(m.turno?.trim() ?? '')}` +
    `&seccion=${encodeURIComponent(m.seccion?.trim() ?? '')}`
  );
}

function grupo(nombre: string | null, notas: string[], valores: number[]): Grupo {
  const total = valores.reduce((s, v) => s + v, 0);
  return { nombre, notas, total, porcentajes: valores.map((v) => (total ? (v / total) * 100 : 0)) };
}

/** El backend devuelve dos formatos: una sola serie, o una serie por profesor en chartData. */
function grupos(datos: any): Grupo[] {
  if (!datos) return [];
  if (Array.isArray(datos.data) && Array.isArray(datos.labels)) {
    return [grupo(null, datos.labels.map((l: unknown) => String(l).trim()), datos.data.map(Number))];
  }
  const cd = datos.chartData;
  if (!cd?.notas?.length) return [];
  const notas: string[] = cd.notas.map((n: unknown) => String(n).trim());
  return (cd.labels ?? []).map((prof: unknown, i: number) =>
    grupo(
      String(prof ?? '').trim() || 'Sin profesor',
      notas,
      notas.map((_, j) => Number(cd.data?.[i]?.[j] ?? 0)),
    ),
  );
}

export function ContenidoDistribucion({
  origen,
  codcarsec,
  conEncabezado = false,
}: {
  origen: OrigenDistribucion | null;
  codcarsec: string;
  conEncabezado?: boolean;
}) {
  const c = useColores();
  const { datos, error, cargando } = useApi<any>(origen ? rutaDe(origen, codcarsec) : null);
  const lista = grupos(datos);

  const ia = datos?.infoasig ?? {};
  const titulo =
    origen?.tipo === 'nota' ? origen.nota.descripasign?.trim() : origen?.tipo === 'inscripcion' ? origen.materia.asignatura?.trim() : '';
  const detalle = [
    ia.turnodescrip?.trim() || ia.turno?.trim(),
    ia.seccion?.trim() ? `Sección ${String(ia.seccion).trim()}` : null,
    ia.convocatoria ? `Convocatoria ${ia.convocatoria}` : null,
    ia.anho,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={{ gap: Spacing.two }}>
      {conEncabezado ? (
        <>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: '600' }}>{titulo}</Text>
          {detalle ? <Text style={{ color: c.textSecondary, fontSize: 13 }}>{detalle}</Text> : null}
        </>
      ) : null}
      {cargando ? (
        <Cargando />
      ) : error ? (
        <Aviso texto={error} />
      ) : lista.length === 0 ? (
        <Aviso texto="No hay datos de distribución para esta materia." />
      ) : (
        <>
          <Titulo>{lista.length > 1 ? 'Cómo califica cada profesor' : 'Cómo le fue al curso'}</Titulo>
          {lista.map((g, i) => {
            let suma = 0;
            let cuenta = 0;
            g.notas.forEach((n, j) => {
              const v = Number(n);
              if (!Number.isFinite(v)) return;
              const cant = (g.porcentajes[j] / 100) * g.total;
              suma += v * cant;
              cuenta += cant;
            });
            const resumen = [g.total ? `${g.total} notas` : null, cuenta ? `promedio ${(suma / cuenta).toFixed(2)}` : null]
              .filter(Boolean)
              .join(' · ');
            return (
              <Tarjeta key={g.nombre ?? i}>
                {g.nombre ? <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{g.nombre}</Text> : null}
                <Text style={{ color: c.textSecondary, fontSize: 12, marginBottom: Spacing.one }}>{resumen}</Text>
                {g.notas.map((nota, j) => {
                  const pct = g.porcentajes[j] ?? 0;
                  return (
                    <View key={nota} style={{ gap: 3 }}>
                      <View style={estilos.entre}>
                        <Text style={{ color: c.text, fontSize: 13 }}>Nota {nota}</Text>
                        <Text style={{ color: c.textSecondary, fontSize: 12 }}>{pct.toFixed(0)}%</Text>
                      </View>
                      <View style={[estilos.riel, { backgroundColor: c.backgroundSelected }]}>
                        <View
                          style={[
                            estilos.barra,
                            {
                              width: `${pct > 0 ? Math.max(pct, 2) : 0}%`,
                              backgroundColor: COLOR_NOTA[nota] ?? c.marca,
                            },
                          ]}
                        />
                      </View>
                    </View>
                  );
                })}
              </Tarjeta>
            );
          })}
        </>
      )}
    </View>
  );
}

export function DistribucionNotas({
  origen,
  codcarsec,
  onCerrar,
}: {
  origen: OrigenDistribucion | null;
  codcarsec: string;
  onCerrar: () => void;
}) {
  const c = useColores();
  return (
    <Modal visible={!!origen} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCerrar} onDismiss={onCerrar}>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={estilos.cabecera}>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700', flex: 1 }}>Distribución de notas</Text>
          <Pressable onPress={onCerrar} hitSlop={12}>
            <Text style={{ color: c.marca, fontSize: 16 }}>Cerrar</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: Spacing.three }}>
          <ContenidoDistribucion origen={origen} codcarsec={codcarsec} conEncabezado />
        </ScrollView>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.three,
    paddingTop: Spacing.three + CabeceraModalInset,
    gap: Spacing.three,
  },
  entre: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  riel: { height: 10, borderRadius: 5, overflow: 'hidden' },
  barra: { height: 10, borderRadius: 5 },
});
