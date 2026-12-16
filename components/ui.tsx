import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

export function useColores() {
  return Colors[useColorScheme() === 'dark' ? 'dark' : 'light'];
}

/** Pasa un valor del backend a texto para mostrar. Fechas ISO → dd/mm/aaaa. */
export function formatear(v: unknown): string | null {
  if (v == null) return null;
  if (typeof v === 'string') {
    const m = v.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ]|$)/);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : v;
  }
  if (typeof v === 'number' || typeof v === 'bigint') return String(v);
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  return null;
}

const CLAVES_TITULO = ['asignatura', 'materia', 'descripcion', 'nombre', 'titulo', 'mensaje', 'detalle', 'concepto'];

function tituloDe(obj: Record<string, unknown>): string | null {
  for (const c of CLAVES_TITULO) {
    const k = Object.keys(obj).find((x) => x.toLowerCase() === c);
    if (k && typeof obj[k] === 'string') return k;
  }
  return null;
}

const claveVisible = ([k, v]: [string, unknown]) => {
  const l = k.toLowerCase();
  if (l === 'id' || l.startsWith('$') || l.endsWith('id') || l === 'orden') return false;
  return formatear(v) !== null;
};

export function Pantalla({
  children,
  refrescando,
  onRefresh,
}: {
  children: ReactNode;
  refrescando?: boolean;
  onRefresh?: () => void;
}) {
  const c = useColores();
  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={estilos.contenido}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refrescando} onRefresh={onRefresh} tintColor={c.textSecondary} />
        ) : undefined
      }>
      {children}
    </ScrollView>
  );
}

export function Titulo({ children }: { children: ReactNode }) {
  const c = useColores();
  return <Text style={[estilos.titulo, { color: c.textSecondary }]}>{children}</Text>;
}

export function Tarjeta({ children }: { children: ReactNode }) {
  const c = useColores();
  return <View style={[estilos.tarjeta, { backgroundColor: c.backgroundElement }]}>{children}</View>;
}

export function Cargando() {
  const c = useColores();
  return (
    <View style={estilos.centro}>
      <ActivityIndicator color={c.textSecondary} />
    </View>
  );
}

export function Aviso({ texto }: { texto: string }) {
  const c = useColores();
  return (
    <Tarjeta>
      <Text style={{ color: c.textSecondary, fontSize: 15, lineHeight: 21 }}>{texto}</Text>
    </Tarjeta>
  );
}

export function AvisoError({ texto, onReintentar }: { texto: string; onReintentar?: () => void }) {
  const c = useColores();
  return (
    <Tarjeta>
      <Text style={{ color: c.textSecondary, fontSize: 15, lineHeight: 21 }}>{texto}</Text>
      {onReintentar ? (
        <Pressable onPress={onReintentar} style={[estilos.reintentar, { backgroundColor: c.backgroundSelected }]}>
          <Text style={{ color: c.marca, fontSize: 15, fontWeight: '600' }}>Reintentar</Text>
        </Pressable>
      ) : null}
    </Tarjeta>
  );
}

export function Segmentos<T extends string>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: readonly T[];
  valor: T;
  onCambio: (v: T) => void;
}) {
  const c = useColores();
  return (
    <View style={[estilos.segmentos, { backgroundColor: c.backgroundElement }]}>
      {opciones.map((o) => {
        const activo = o === valor;
        return (
          <Pressable
            key={o}
            onPress={() => onCambio(o)}
            style={[estilos.segmento, activo && { backgroundColor: c.backgroundSelected }]}>
            <Text
              numberOfLines={1}
              style={{ color: activo ? c.text : c.textSecondary, fontSize: 13, fontWeight: activo ? '600' : '400' }}>
              {o}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function FilaDato({ clave, valor }: { clave: string; valor: string }) {
  const c = useColores();
  // fechaInscripcion / fecha_inscripcion → "Fecha inscripcion"
  const etiqueta = clave
    .replace(/[_.]/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/^./, (x) => x.toUpperCase());
  return (
    <View style={estilos.fila}>
      <Text style={[estilos.etiqueta, { color: c.textSecondary }]} numberOfLines={2}>
        {etiqueta}
      </Text>
      <Text style={[estilos.valor, { color: c.text }]} selectable>
        {valor}
      </Text>
    </View>
  );
}

/** Muestra un objeto cualquiera del backend como tarjeta clave/valor. */
export function TarjetaObjeto({ obj }: { obj: Record<string, unknown> }) {
  const c = useColores();
  const claveTitulo = tituloDe(obj);
  const filas = Object.entries(obj)
    .filter(claveVisible)
    .filter(([k]) => k !== claveTitulo);
  return (
    <Tarjeta>
      {claveTitulo ? (
        <Text style={[estilos.tituloTarjeta, { color: c.text }]}>{String(obj[claveTitulo])}</Text>
      ) : null}
      {filas.map(([k, v]) => (
        <FilaDato key={k} clave={k} valor={formatear(v) ?? ''} />
      ))}
    </Tarjeta>
  );
}

/** Lista genérica: arrays de objetos, un objeto suelto o un valor simple. */
export function ListaDatos({ datos, vacio }: { datos: unknown; vacio: string }) {
  const c = useColores();
  if (datos == null) return <Aviso texto={vacio} />;
  if (!Array.isArray(datos)) {
    if (typeof datos === 'object') return <TarjetaObjeto obj={datos as Record<string, unknown>} />;
    const t = formatear(datos);
    return <Aviso texto={t ?? vacio} />;
  }
  if (datos.length === 0) return <Aviso texto={vacio} />;
  return (
    <>
      {datos.map((d, i) =>
        d && typeof d === 'object' ? (
          <TarjetaObjeto key={i} obj={d as Record<string, unknown>} />
        ) : (
          <Tarjeta key={i}>
            <Text style={{ color: c.text, fontSize: 15 }}>{formatear(d) ?? '—'}</Text>
          </Tarjeta>
        ),
      )}
    </>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: Spacing.three, paddingBottom: Spacing.six, gap: 12 },
  centro: { paddingVertical: Spacing.five, alignItems: 'center' },
  titulo: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: Spacing.four,
    marginBottom: Spacing.two,
    marginLeft: Spacing.one,
  },
  tarjeta: { borderRadius: 14, paddingVertical: 14, paddingHorizontal: Spacing.three, gap: Spacing.two },
  tituloTarjeta: { fontSize: 16, fontWeight: '600', marginBottom: Spacing.half },
  reintentar: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 8,
    marginTop: Spacing.one,
  },
  segmentos: { flexDirection: 'row', borderRadius: 10, padding: 3, gap: 3, marginBottom: Spacing.two },
  segmento: { flex: 1, paddingVertical: Spacing.two, borderRadius: 8, alignItems: 'center' },
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  etiqueta: { fontSize: 13, flex: 1 },
  valor: { fontSize: 15, flex: 1.2, textAlign: 'right', fontWeight: '500' },
});
