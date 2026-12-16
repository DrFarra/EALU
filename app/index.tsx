import { StyleSheet, Text, View } from 'react-native';

import { SelectorMalla } from '@/components/selector-malla';
import { Aviso, AvisoError, Cargando, Pantalla, Tarjeta, Titulo, useColores } from '@/components/ui';
import { Peligro, Spacing } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { useSesion } from '@/lib/sesion';

type UltimaNota = {
  asignatura?: string;
  tipoexamen?: string;
  fechaexamen?: string;
  nota?: number | null;
  ausente?: boolean;
};
type NotaFinal = { codasign?: string; codescala?: string; valornota: number };
type NotasFinales = { promedio?: number; notas?: NotaFinal[] };

const NOTA_MINIMA = 2; // en la UNA se aprueba con 2

export default function Inicio() {
  const c = useColores();
  const { info, codcarsec } = useSesion();
  const ultimas = useApi<UltimaNota[]>(codcarsec ? `ultimas-notas/${codcarsec}` : null);
  const finales = useApi<NotasFinales>(codcarsec ? `notas_finales/${codcarsec}` : null);
  const deuda = useApi<boolean>('deudas/tiene-deuda');

  const nombre = info?.user?.nameAndSurname ?? '';
  const carrera =
    info?.matriculaList?.find((m) => String(m.codcarsec ?? '').trim() === codcarsec)?.carrera ?? '';

  const recargar = () => {
    ultimas.recargar();
    finales.recargar();
    deuda.recargar();
  };

  // Materias distintas aprobadas, sin contar extensiones.
  const aprobadas = new Set(
    (finales.datos?.notas ?? [])
      .filter((n) => String(n.codescala ?? '').trim().toUpperCase() !== 'EXT')
      .filter((n) => n.valornota >= NOTA_MINIMA)
      .map((n) => String(n.codasign ?? '').trim())
      .filter(Boolean),
  );

  return (
    <Pantalla refrescando={ultimas.refrescando} onRefresh={recargar}>
      <View>
        <Text style={[estilos.nombre, { color: c.text }]}>{nombre}</Text>
        <Text style={{ color: c.textSecondary, fontSize: 14, marginBottom: Spacing.two }}>
          {info?.facultad?.nombre ?? ''}
          {carrera ? ` · ${carrera.trim()}` : ''}
        </Text>
      </View>

      <SelectorMalla />

      <View style={estilos.fila}>
        <Metrica etiqueta="Promedio" valor={finales.datos?.promedio != null ? finales.datos.promedio.toFixed(2) : '—'} />
        <Metrica etiqueta="Materias aprobadas" valor={finales.datos ? String(aprobadas.size) : '—'} />
      </View>

      {deuda.datos === true ? <Aviso texto="Tenés deudas pendientes. Mirá la pestaña Cuenta." /> : null}

      <Titulo>Últimas notas · 30 días</Titulo>
      {ultimas.cargando ? (
        <Cargando />
      ) : ultimas.error ? (
        <AvisoError texto={ultimas.error} onReintentar={ultimas.recargar} />
      ) : !ultimas.datos?.length ? (
        <Aviso texto="No hay notas cargadas en los últimos 30 días. Las notas aparecen cuando la cátedra las sube al sistema." />
      ) : (
        <>
          {ultimas.datos.map((n, i) => (
            <FilaUltimaNota key={i} nota={n} />
          ))}
          <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: Spacing.one }}>
            Si rendiste hace poco y no figura, todavía no la cargaron. Deslizá para actualizar.
          </Text>
        </>
      )}
    </Pantalla>
  );
}

function Metrica({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  const c = useColores();
  return (
    <View style={[estilos.metrica, { backgroundColor: c.backgroundElement }]}>
      <Text style={[estilos.metricaValor, { color: c.text }]}>{valor}</Text>
      <Text style={{ color: c.textSecondary, fontSize: 12 }}>{etiqueta}</Text>
    </View>
  );
}

function FilaUltimaNota({ nota }: { nota: UltimaNota }) {
  const c = useColores();
  const mala = nota.ausente || nota.nota === 1;
  return (
    <Tarjeta>
      <View style={estilos.filaNota}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[estilos.asignatura, { color: c.text }]}>{nota.asignatura?.trim() ?? nota.asignatura}</Text>
          <Text style={{ color: c.textSecondary, fontSize: 13 }}>
            {nota.tipoexamen?.trim() ?? nota.tipoexamen} · {nota.fechaexamen}
          </Text>
        </View>
        <Text style={[estilos.notaValor, { color: mala ? Peligro : c.text }]}>
          {nota.ausente ? 'AUS' : (nota.nota ?? '—')}
        </Text>
      </View>
    </Tarjeta>
  );
}

const estilos = StyleSheet.create({
  nombre: { fontSize: 26, fontWeight: '700' },
  fila: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.three },
  metrica: { flex: 1, borderRadius: 14, padding: Spacing.three, gap: 2 },
  metricaValor: { fontSize: 28, fontWeight: '700' },
  filaNota: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  asignatura: { fontSize: 15, fontWeight: '600' },
  notaValor: { fontSize: 26, fontWeight: '700', minWidth: 46, textAlign: 'right' },
});
