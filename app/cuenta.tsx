import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Aviso, AvisoError, Cargando, ListaDatos, Pantalla, Segmentos, Tarjeta, useColores } from '@/components/ui';
import { Peligro, Spacing } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';

type Deuda = {
  concepto?: string;
  asignaturas?: string;
  numeroCuota?: number | string;
  fechaVencimiento?: string;
  montoStr?: string;
  saldoStr?: string;
  saldo?: number;
};

const PESTANAS = ['Deudas', 'Arancel Cero', 'Fraccionar'] as const;
type Pestana = (typeof PESTANAS)[number];

export default function Cuenta() {
  const c = useColores();
  const [pestana, setPestana] = useState<Pestana>('Deudas');
  const deudas = useApi<Deuda[]>('deudas/pendientes');
  const otra = useApi<any>(
    pestana === 'Arancel Cero' ? 'arancel0/datatable' : pestana === 'Fraccionar' ? 'deudas/fraccionamiento-info' : null,
  );

  const total = (deudas.datos ?? []).reduce((s, d) => s + (d.saldo ?? 0), 0);

  return (
    <Pantalla
      refrescando={deudas.refrescando}
      onRefresh={() => {
        deudas.recargar();
        otra.recargar();
      }}>
      <Tarjeta>
        <Text style={{ color: c.textSecondary, fontSize: 14 }}>Monto total deuda</Text>
        <Text style={[estilos.total, { color: total > 0 ? Peligro : c.text }]}>
          {total.toLocaleString('es-PY')} Gs.
        </Text>
      </Tarjeta>

      <Segmentos opciones={PESTANAS} valor={pestana} onCambio={setPestana} />

      {pestana === 'Deudas' ? (
        deudas.cargando ? (
          <Cargando />
        ) : deudas.error ? (
          <AvisoError texto={deudas.error} onReintentar={deudas.recargar} />
        ) : !deudas.datos?.length ? (
          <Aviso texto="No tenés deudas pendientes." />
        ) : (
          deudas.datos.map((d, i) => <FilaDeuda key={i} deuda={d} />)
        )
      ) : otra.cargando ? (
        <Cargando />
      ) : otra.error ? (
        <AvisoError texto={otra.error} onReintentar={otra.recargar} />
      ) : (
        <ListaDatos
          // arancel0 viene en formato DataTables: { aaData: [...] }
          datos={otra.datos?.aaData ?? otra.datos}
          vacio={
            pestana === 'Arancel Cero'
              ? 'No tenés conceptos con arancel cero.'
              : 'No hay información de fraccionamiento disponible.'
          }
        />
      )}

      <Text style={[estilos.nota, { color: c.textSecondary }]}>
        Los pagos se siguen haciendo por los canales habituales de la facultad. Esta app solo muestra el estado de
        cuenta.
      </Text>
    </Pantalla>
  );
}

function FilaDeuda({ deuda }: { deuda: Deuda }) {
  const c = useColores();
  const asignaturas = deuda.asignaturas?.replace(/,\s*$/, '').trim();
  return (
    <Tarjeta>
      <View style={{ gap: 6 }}>
        <Text style={[estilos.concepto, { color: c.text }]}>{deuda.concepto?.trim() ?? deuda.concepto}</Text>
        {asignaturas ? (
          <Text style={{ color: c.textSecondary, fontSize: 13, lineHeight: 18 }}>{asignaturas}</Text>
        ) : null}
        <View style={estilos.datos}>
          {deuda.numeroCuota ? <Dato etiqueta="Cuota" valor={String(deuda.numeroCuota)} /> : null}
          {deuda.fechaVencimiento ? <Dato etiqueta="Vencimiento" valor={deuda.fechaVencimiento} /> : null}
          <Dato etiqueta="Monto" valor={`${deuda.montoStr} Gs.`} />
          <Dato etiqueta="Saldo" valor={`${deuda.saldoStr} Gs.`} destacado />
        </View>
      </View>
    </Tarjeta>
  );
}

function Dato({ etiqueta, valor, destacado }: { etiqueta: string; valor: string; destacado?: boolean }) {
  const c = useColores();
  return (
    <View style={estilos.dato}>
      <Text style={{ color: c.textSecondary, fontSize: 12 }}>{etiqueta}</Text>
      <Text
        style={{
          color: destacado ? Peligro : c.text,
          fontSize: destacado ? 17 : 15,
          fontWeight: destacado ? '700' : '500',
        }}>
        {valor}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  total: { fontSize: 32, fontWeight: '700' },
  concepto: { fontSize: 16, fontWeight: '600' },
  datos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.four, marginTop: Spacing.one },
  dato: { gap: 1 },
  nota: { fontSize: 12, lineHeight: 17, marginTop: Spacing.three },
});
