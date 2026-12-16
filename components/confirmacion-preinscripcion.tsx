import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Aviso, Cargando, Tarjeta, Titulo, useColores } from '@/components/ui';
import { CabeceraModalInset, Spacing } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useSesion } from '@/lib/sesion';

/** Lo que el sistema tiene guardado como preinscripción, antes de cerrarla. */
export function ConfirmacionPreinscripcion({
  visible,
  codcarsec,
  onCerrar,
}: {
  visible: boolean;
  codcarsec: string;
  onCerrar: () => void;
}) {
  const c = useColores();
  const { info, matriculas } = useSesion();
  const { datos, error, cargando } = useApi<any>(visible ? `confirmacion-preinscripcion/${codcarsec}` : null);
  const lista: any[] = Array.isArray(datos?.data) ? datos.data : [];

  const a = info?.alumno ?? {};
  const carrera = matriculas.find((m) => String(m.codcarsec ?? '').trim() === codcarsec)?.carrera;
  const filas: [string, string][] = [
    ['Cédula', String(a.cedula ?? '').trim()],
    ['Nombres y apellidos', String(info?.user?.nameAndSurname ?? '')],
    ['Carrera', String(carrera ?? '').trim()],
  ];

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onCerrar} onDismiss={onCerrar}>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={estilos.cabecera}>
          <Text style={{ color: c.text, fontSize: 20, fontWeight: '700', flex: 1 }}>Confirmación</Text>
          <Pressable onPress={onCerrar} hitSlop={12}>
            <Text style={{ color: c.marca, fontSize: 16 }}>Cerrar</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: Spacing.three, gap: Spacing.two }}>
          <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>{info?.facultad?.nombre}</Text>
          <Tarjeta>
            {filas
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <View key={k} style={estilos.dato}>
                  <Text style={{ color: c.textSecondary, fontSize: 13, flex: 1 }}>{k}</Text>
                  <Text style={{ color: c.text, fontSize: 14, flex: 1.5, textAlign: 'right' }} selectable>
                    {v}
                  </Text>
                </View>
              ))}
          </Tarjeta>

          <Titulo>Asignaturas seleccionadas</Titulo>
          {cargando ? (
            <Cargando />
          ) : error ? (
            <Aviso texto={error} />
          ) : lista.length === 0 ? (
            <Aviso texto="No hay asignaturas seleccionadas para confirmar." />
          ) : (
            <>
              {lista.map((m, i) => {
                const sub = [
                  m.curso?.trim() ?? (m.codcurso ? `Curso ${m.codcurso}` : null),
                  m.semestre ? `Semestre ${m.semestre}` : null,
                  m.turno && m.seccion ? `${m.turno.trim()}/${m.seccion.trim()}` : null,
                  m.doc?.trim() ? `Firma ${m.doc.trim()}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <Tarjeta key={`${m.codasign}-${i}`}>
                    <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>{m.asignatura?.trim()}</Text>
                    <Text style={{ color: c.textSecondary, fontSize: 13 }}>{sub}</Text>
                  </Tarjeta>
                );
              })}
              <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: Spacing.one }}>
                {lista.length} asignatura(s). Revisá que estén todas antes de cerrar la preinscripción.
              </Text>
            </>
          )}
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
  dato: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
});
