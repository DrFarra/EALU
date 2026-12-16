import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { ConfirmacionPreinscripcion } from '@/components/confirmacion-preinscripcion';
import { DistribucionNotas } from '@/components/distribucion';
import { SelectorMalla } from '@/components/selector-malla';
import { Aviso, AvisoError, Cargando, ListaDatos, Pantalla, Segmentos, Tarjeta, Titulo, useColores } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { apiPostForm, desenvolver, verificarEscritura } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

const MODOS = ['Materias', 'Exámenes'] as const;
const VISTAS = ['Disponibles', 'Preinscriptas', 'Inscriptas', 'Horarios'] as const;
type Modo = (typeof MODOS)[number];
type Vista = (typeof VISTAS)[number];

type Seccion = { value: string; text?: string; turno?: string; seccion?: string; checked?: boolean };
type Habilitada = {
  codasign: string;
  asignatura?: string;
  asignaturaStr?: string;
  curso?: string;
  codcurso?: number;
  optativa?: boolean;
  puedeModificar?: boolean;
  turnoSeccionList?: Seccion[];
};
type RespuestaHabilitadas = {
  data?: Habilitada[];
  extraValues?: { cierreHecho?: boolean; formaPagoSeleccionable?: boolean };
};

const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Error desconocido.');

function rutas(cc: string): Record<Modo, Record<Vista, string>> {
  return {
    Materias: {
      Disponibles: `asig-habilitadas/${cc}`,
      Preinscriptas: `preinscripciones-registradas/${cc}`,
      Inscriptas: `inscripciones-registradas/${cc}`,
      Horarios: 'horarios',
    },
    Exámenes: {
      Disponibles: `inscexafinal/examenes-habilitados/${cc}`,
      Preinscriptas: `inscexafinal/buff/${cc}`,
      Inscriptas: `inscexafinal/registradas/${cc}`,
      Horarios: `horario-examen/${cc}`,
    },
  };
}

function vacioDe(modo: Modo, vista: Vista) {
  if (vista === 'Horarios') return 'No hay horarios publicados para este período.';
  if (modo === 'Exámenes') {
    if (vista === 'Disponibles')
      return 'No hay exámenes habilitados para inscribirse en línea. En muchas facultades la inscripción se hace presencialmente en cada cátedra, y recién después la cargan al sistema.';
    if (vista === 'Inscriptas')
      return 'No figuran exámenes registrados. Si ya te inscribiste en la cátedra, puede que todavía no lo hayan cargado acá: deslizá hacia abajo para volver a consultar.';
  } else if (vista === 'Disponibles') {
    return 'No hay materias habilitadas para preinscribirse en este momento.';
  }
  return 'No hay registros para esta malla en el período actual.';
}

export default function InscripcionScreen() {
  const { codcarsec } = useSesion();
  const [modo, setModo] = useState<Modo>('Materias');
  const [vista, setVista] = useState<Vista>('Inscriptas');
  const api = useApi<any>(codcarsec ? rutas(codcarsec)[modo][vista] : null);
  const lista = desenvolver(api.datos);

  return (
    <Pantalla refrescando={api.refrescando} onRefresh={api.recargar}>
      <SelectorMalla />
      <Segmentos opciones={MODOS} valor={modo} onCambio={setModo} />
      <Segmentos opciones={VISTAS} valor={vista} onCambio={setVista} />
      {api.cargando ? (
        <Cargando />
      ) : api.error ? (
        <AvisoError texto={api.error} onReintentar={api.recargar} />
      ) : modo === 'Materias' && vista === 'Disponibles' ? (
        <Habilitadas respuesta={api.datos ?? {}} codcarsec={codcarsec} onGuardado={api.recargar} />
      ) : modo === 'Materias' && vista !== 'Horarios' && Array.isArray(lista) && lista.length ? (
        <PorSemestre materias={lista} codcarsec={codcarsec} />
      ) : (
        <ListaDatos datos={lista} vacio={vacioDe(modo, vista)} />
      )}
    </Pantalla>
  );
}

/** Preinscripción: marcar materias, elegir sección, guardar y cerrar. */
function Habilitadas({
  respuesta,
  codcarsec,
  onGuardado,
}: {
  respuesta: RespuestaHabilitadas;
  codcarsec: string;
  onGuardado: () => void;
}) {
  const c = useColores();
  const materias = respuesta.data ?? [];
  const cierreHecho = respuesta.extraValues?.cierreHecho;
  const formaPagoSeleccionable = respuesta.extraValues?.formaPagoSeleccionable === true;

  // codasign → valor de la sección elegida ("anho;convoc;codcarsec;codasign;turno;seccion")
  const [seleccion, setSeleccion] = useState<Record<string, string>>(() => {
    const s: Record<string, string> = {};
    for (const m of materias) {
      const t = m.turnoSeccionList?.find((x) => x.checked);
      if (t) s[m.codasign] = t.value;
    }
    return s;
  });
  const [guardando, setGuardando] = useState(false);
  const [verConfirmacion, setVerConfirmacion] = useState(false);

  const porCurso = useMemo(() => {
    const m = new Map<string, Habilitada[]>();
    for (const x of materias) {
      const k = x.curso?.trim() ?? 'Sin curso';
      m.set(k, [...(m.get(k) ?? []), x]);
    }
    return [...m.entries()].sort((a, b) => (a[1][0]?.codcurso ?? 0) - (b[1][0]?.codcurso ?? 0));
  }, [materias]);

  if (cierreHecho) {
    return (
      <>
        <Aviso texto="Ya cerraste tu preinscripción de este período, así que no admite cambios. Podés ver el detalle en Preinscriptas." />
        {materias.map((m) => (
          <Tarjeta key={m.codasign}>
            <Text style={[estilos.asignatura, { color: c.text }]}>{m.asignaturaStr?.trim() ?? m.asignatura?.trim()}</Text>
            <Text style={{ color: c.textSecondary, fontSize: 13 }}>{m.curso?.trim()}</Text>
          </Tarjeta>
        ))}
      </>
    );
  }

  if (materias.length === 0) return <Aviso texto="No hay materias habilitadas para preinscribirse en este momento." />;

  const registrar = async () => {
    const valores = Object.values(seleccion).filter(Boolean);
    const lista = valores.length ? valores.join(';') + ';' : '';
    return verificarEscritura(
      await apiPostForm(`registrar-preinscripciones/${codcarsec}`, {
        anhoConvocCodcarsecCodasignTurnoSeccionList: lista,
      }),
    );
  };

  const contarMarcadas = () => materias.filter((m) => seleccion[m.codasign]).length;

  const guardar = () => {
    const marcadas = contarMarcadas();
    const fuera = materias.length - marcadas;
    Alert.alert(
      'Guardar preinscripción',
      `Se guardan ${marcadas} materia(s)` +
        (fuera ? `; las ${fuera} sin marcar quedan fuera` : '') +
        '.\n\nPodés volver y cambiarla las veces que quieras: recién se envía cuando la cerrás.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Guardar',
          onPress: async () => {
            setGuardando(true);
            try {
              const r = await registrar();
              Alert.alert(
                'Guardada',
                r?.successMessage?.trim() ||
                  'Tu selección quedó guardada. Todavía podés modificarla; se envía al cerrar la preinscripción.',
              );
              onGuardado();
            } catch (e) {
              Alert.alert('No se pudo guardar', mensajeDe(e));
            } finally {
              setGuardando(false);
            }
          },
        },
      ],
    );
  };

  const cerrar = () => {
    const marcadas = contarMarcadas();
    const ejecutar = async (modoPago: 'CONTADO' | 'CUOTAS') => {
      setGuardando(true);
      try {
        await registrar();
        const r = verificarEscritura(await apiPostForm(`cerrar-preinscripcion/${codcarsec}?modoPago=${modoPago}`, {}));
        Alert.alert('Preinscripción cerrada', r?.successMessage?.trim() || 'Tu preinscripción fue enviada.');
        onGuardado();
      } catch (e) {
        Alert.alert('No se pudo cerrar', mensajeDe(e));
      } finally {
        setGuardando(false);
      }
    };
    Alert.alert(
      'Cerrar preinscripción',
      `Vas a cerrar tu preinscripción con ${marcadas} materia(s).\n\n` +
        'Después de cerrarla NO vas a poder cambiar la selección ni agregar otras ' +
        'materias. Asegurate de que estén TODAS las que vas a cursar.',
      formaPagoSeleccionable
        ? [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Pago contado', onPress: () => ejecutar('CONTADO') },
            { text: 'Pago en cuotas', onPress: () => ejecutar('CUOTAS') },
          ]
        : [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Cerrar y enviar', style: 'destructive', onPress: () => ejecutar('CONTADO') },
          ],
    );
  };

  return (
    <>
      <Aviso texto="Guardar conserva tu selección para seguir después. Cerrar envía lo guardado y ya no vas a poder cambiarla ni agregar otras materias." />
      <Text style={{ color: c.textSecondary, fontSize: 13, marginBottom: Spacing.one }}>
        Materias seleccionadas: {Object.keys(seleccion).length}
      </Text>

      {porCurso.map(([curso, lista]) => (
        <View key={curso} style={{ gap: 12 }}>
          <Titulo>{curso}</Titulo>
          {lista.map((m) => {
            const marcada = !!seleccion[m.codasign];
            const secciones = m.turnoSeccionList ?? [];
            const sub = [secciones.length === 1 ? secciones[0].text?.trim() : null, m.optativa ? 'Optativa' : null]
              .filter(Boolean)
              .join(' · ');
            return (
              <Pressable
                key={m.codasign}
                onPress={() => {
                  if (!m.puedeModificar) return;
                  setSeleccion((s) => {
                    const n = { ...s };
                    if (n[m.codasign]) delete n[m.codasign];
                    else n[m.codasign] = String(secciones[0]?.value ?? '').trim();
                    return n;
                  });
                }}>
                <Tarjeta>
                  <View style={estilos.fila}>
                    <View
                      style={[
                        estilos.casilla,
                        { borderColor: marcada ? c.marca : c.textSecondary },
                        marcada && { backgroundColor: c.marca },
                      ]}>
                      {marcada ? <Text style={estilos.tilde}>✓</Text> : null}
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[estilos.asignatura, { color: c.text }]}>
                        {m.asignaturaStr?.trim() ?? m.asignatura?.trim()}
                      </Text>
                      {sub ? <Text style={{ color: c.textSecondary, fontSize: 13 }}>{sub}</Text> : null}
                      {!m.puedeModificar ? (
                        <Text style={{ color: c.textSecondary, fontSize: 12 }}>No modificable</Text>
                      ) : null}
                    </View>
                  </View>
                  {marcada && secciones.length > 1 ? (
                    <View style={estilos.secciones}>
                      {secciones.map((s) => {
                        const activa = seleccion[m.codasign] === s.value;
                        return (
                          <Pressable
                            key={s.value}
                            onPress={() => setSeleccion((p) => ({ ...p, [m.codasign]: s.value }))}
                            style={[estilos.chip, { backgroundColor: activa ? c.marca : c.backgroundSelected }]}>
                            <Text
                              style={{ color: activa ? '#fff' : c.text, fontSize: 13, fontWeight: activa ? '600' : '400' }}>
                              {s.text?.trim() ?? `${s.turno}/${s.seccion}`.trim()}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </Tarjeta>
              </Pressable>
            );
          })}
        </View>
      ))}

      <Pressable
        onPress={() => setVerConfirmacion(true)}
        style={[estilos.boton, { backgroundColor: c.backgroundElement }]}>
        <Text style={[estilos.botonTexto, { color: c.text }]}>Ver confirmación</Text>
      </Pressable>
      <Pressable
        onPress={guardar}
        disabled={guardando}
        style={[estilos.boton, { backgroundColor: c.backgroundElement, opacity: guardando ? 0.5 : 1 }]}>
        <Text style={[estilos.botonTexto, { color: c.text }]}>{guardando ? 'Guardando…' : 'Guardar preinscripción'}</Text>
      </Pressable>
      <Pressable
        onPress={cerrar}
        disabled={guardando}
        style={[estilos.boton, { backgroundColor: c.marca, opacity: guardando ? 0.5 : 1 }]}>
        <Text style={[estilos.botonTexto, { color: '#fff' }]}>Guardar y cerrar preinscripción</Text>
      </Pressable>

      <ConfirmacionPreinscripcion
        visible={verConfirmacion}
        codcarsec={codcarsec}
        onCerrar={() => setVerConfirmacion(false)}
      />
    </>
  );
}

type Inscripta = {
  asignatura?: string;
  curso?: string;
  codcurso?: number;
  anho?: number;
  turno?: string;
  seccion?: string;
  porcasis?: number;
  [k: string]: any;
};

/** Materias preinscriptas o inscriptas, agrupadas por curso y año (lo más nuevo arriba). */
function PorSemestre({ materias, codcarsec }: { materias: Inscripta[]; codcarsec: string }) {
  const [detalle, setDetalle] = useState<Inscripta | null>(null);

  const grupos = new Map<string, { orden: number; materias: Inscripta[] }>();
  for (const m of materias) {
    const titulo = [m.curso?.trim() ?? 'Sin curso', m.anho].filter(Boolean).join(' · ');
    let g = grupos.get(titulo);
    if (!g) {
      g = { orden: (m.anho ?? 0) * 100 + (m.codcurso ?? 0), materias: [] };
      grupos.set(titulo, g);
    }
    g.materias.push(m);
  }
  const ordenados = [...grupos.entries()].sort((a, b) => b[1].orden - a[1].orden);

  return (
    <>
      {ordenados.map(([titulo, g]) => (
        <View key={titulo} style={{ gap: 12 }}>
          <Titulo>{titulo}</Titulo>
          {g.materias.map((m, i) => (
            <FilaMateria key={i} materia={m} onDetalle={() => setDetalle(m)} />
          ))}
        </View>
      ))}
      <DistribucionNotas
        origen={detalle ? { tipo: 'inscripcion', materia: detalle } : null}
        codcarsec={codcarsec}
        onCerrar={() => setDetalle(null)}
      />
    </>
  );
}

function FilaMateria({ materia: m, onDetalle }: { materia: Inscripta; onDetalle?: () => void }) {
  const c = useColores();
  const sub = [
    m.curso?.trim(),
    m.turno && m.seccion ? `${m.turno.trim()}/${m.seccion.trim()}` : null,
    m.anho ? String(m.anho) : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable onPress={onDetalle} disabled={!onDetalle}>
      <Tarjeta>
        <View style={estilos.filaMateria}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[estilos.asignatura, { color: c.text }]}>{m.asignatura?.trim() ?? m.asignatura}</Text>
            <Text style={{ color: c.textSecondary, fontSize: 13 }}>{sub}</Text>
            {typeof m.porcasis === 'number' && m.porcasis > 0 ? (
              <Text style={{ color: c.textSecondary, fontSize: 13 }}>Asistencia: {m.porcasis}%</Text>
            ) : null}
          </View>
          {onDetalle ? <Text style={{ color: c.marca, fontSize: 13, fontWeight: '600' }}>Más info</Text> : null}
        </View>
      </Tarjeta>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  asignatura: { fontSize: 15, fontWeight: '600' },
  casilla: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  filaMateria: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  secciones: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.two },
  chip: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: 8 },
  tilde: { color: '#fff', fontSize: 14, fontWeight: '700' },
  boton: { marginTop: Spacing.three, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  botonTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
