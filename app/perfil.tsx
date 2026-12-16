import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { CambiarContrasena } from '@/components/cambiar-contrasena';
import { SelectorMalla } from '@/components/selector-malla';
import { AvisoError, Cargando, ListaDatos, Pantalla, Segmentos, Tarjeta, Titulo, useColores } from '@/components/ui';
import { Marca, Peligro, Spacing } from '@/constants/theme';
import { useApi } from '@/hooks/use-api';
import { obtenerImagen } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

const PESTANAS = ['Cédula', 'Datos', 'Vehicular'] as const;
type Pestana = (typeof PESTANAS)[number];

const CAMPOS_DATOS: [string, string][] = [
  ['username', 'Cédula'],
  ['email', 'Correo'],
  ['phone', 'Teléfono'],
  ['address', 'Dirección'],
  ['fechanac', 'Fecha de nacimiento'],
  ['nacionalidad', 'Nacionalidad'],
  ['grupoSanguineo', 'Grupo sanguíneo'],
  ['nombreContactoEmergencia', 'Contacto de emergencia'],
  ['numeroContactoEmergencia', 'Teléfono de emergencia'],
];

export default function PerfilScreen() {
  const c = useColores();
  const { info, codcarsec, cerrarSesion } = useSesion();
  const [pestana, setPestana] = useState<Pestana>('Cédula');
  const [cambiando, setCambiando] = useState(false);
  const perfil = useApi<Record<string, any>>(codcarsec ? `perfil?codcarsec=${codcarsec}` : null);
  const vehicular = useApi<any>(pestana === 'Vehicular' ? 'solicitud-acceso-vehicular' : null);

  const confirmarSalida = () =>
    Alert.alert('Cerrar sesión', '¿Querés salir? Vas a tener que ingresar tus datos de nuevo.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: () => cerrarSesion() },
    ]);

  return (
    <Pantalla refrescando={perfil.refrescando} onRefresh={perfil.recargar}>
      <SelectorMalla />
      <Segmentos opciones={PESTANAS} valor={pestana} onCambio={setPestana} />

      {pestana === 'Vehicular' ? (
        vehicular.cargando ? (
          <Cargando />
        ) : (
          <ListaDatos
            datos={vehicular.error ? null : vehicular.datos}
            vacio="No tenés solicitudes de acceso vehicular registradas."
          />
        )
      ) : perfil.cargando ? (
        <Cargando />
      ) : perfil.error ? (
        <AvisoError texto={perfil.error} onReintentar={perfil.recargar} />
      ) : pestana === 'Datos' ? (
        <Tarjeta>
          {CAMPOS_DATOS.map(([clave, etiqueta]) => (
            <View key={clave} style={estilos.dato}>
              <Text style={{ color: c.textSecondary, fontSize: 13, flex: 1 }}>{etiqueta}</Text>
              <Text style={{ color: c.text, fontSize: 15, flex: 1.3, textAlign: 'right' }} selectable>
                {String(perfil.datos?.[clave] ?? '').trim()}
              </Text>
            </View>
          ))}
        </Tarjeta>
      ) : (
        <Cedula perfil={perfil.datos} />
      )}

      <Titulo>Cuenta</Titulo>
      <Text style={{ color: c.textSecondary, fontSize: 13, marginBottom: Spacing.two }}>
        {info?.facultad?.nombreCompleto}
      </Text>
      <Pressable
        onPress={() => setCambiando(true)}
        style={[estilos.salir, { backgroundColor: c.backgroundElement, marginBottom: Spacing.two }]}>
        <Text style={{ color: c.text, fontSize: 16, fontWeight: '600' }}>Cambiar contraseña</Text>
      </Pressable>
      <Pressable onPress={confirmarSalida} style={[estilos.salir, { backgroundColor: c.backgroundElement }]}>
        <Text style={{ color: Peligro, fontSize: 16, fontWeight: '600' }}>Cerrar sesión</Text>
      </Pressable>

      <CambiarContrasena visible={cambiando} onCerrar={() => setCambiando(false)} />
    </Pantalla>
  );
}

/** Imagen detrás de la sesión (foto, QR). */
function useImagenApi(ruta: string | null) {
  const [uri, setUri] = useState<string | null>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    if (!ruta) return;
    let vivo = true;
    obtenerImagen(ruta)
      .then((u) => vivo && setUri(u))
      .catch(() => vivo && setFallo(true));
    return () => {
      vivo = false;
    };
  }, [ruta]);
  return { uri, fallo };
}

function Cedula({ perfil }: { perfil: Record<string, any> | null }) {
  const { info, codcarsec, matriculas } = useSesion();
  const foto = useImagenApi('perfil/foto.png');
  const qr = useImagenApi(codcarsec ? `perfil/qr.png?codcarsec=${codcarsec}` : null);

  const a = info?.alumno ?? {};
  const carrera = matriculas.find((m) => String(m.codcarsec ?? '').trim() === codcarsec)?.carrera;
  const sexo = a.sexo === 'M' ? 'MASCULINO' : a.sexo === 'F' ? 'FEMENINO' : '';

  const campos: [string, string][] = [
    ['NOMBRES', String(a.nombre ?? '')],
    ['APELLIDOS', String(a.apellido ?? '')],
    ['NRO. DE CÉDULA', String(a.cedula ?? perfil?.username ?? '').trim()],
    ['FECHA DE NACIMIENTO', String(a.fechanac ?? '')],
    ['NACIONALIDAD', String(a.nacionalidad ?? '')],
    ['SEXO', sexo],
    ['FACULTAD', String(info?.facultad?.nombreCompleto ?? '')],
    ['CARRERA', String(carrera ?? '').trim()],
    ['GRUPO SANGUÍNEO', String(a.grupoSanguineo ?? '')],
  ];

  return (
    <View style={estilos.cedula}>
      <Text style={estilos.cedulaUni}>UNIVERSIDAD NACIONAL DE ASUNCIÓN</Text>
      <Text style={estilos.cedulaTitulo}>CÉDULA UNIVERSITARIA</Text>
      <View style={estilos.fotoAro}>
        {foto.uri ? (
          <Image source={{ uri: foto.uri }} style={estilos.foto} />
        ) : foto.fallo ? (
          <Text style={{ color: '#ffffff88', fontSize: 11 }}>sin foto</Text>
        ) : (
          <ActivityIndicator color="#fff" />
        )}
      </View>
      <Text style={estilos.estudiante}>ESTUDIANTE</Text>
      <View style={estilos.campos}>
        {campos
          .filter(([, v]) => v !== '')
          .map(([etiqueta, valor]) => (
            <View key={etiqueta} style={estilos.campo}>
              <Text style={estilos.campoEtiqueta}>{etiqueta}</Text>
              <Text style={estilos.campoValor}>{valor}</Text>
            </View>
          ))}
      </View>
      <View style={estilos.qrCaja}>
        {qr.uri ? (
          <Image source={{ uri: qr.uri }} style={estilos.qr} resizeMode="contain" />
        ) : qr.fallo ? (
          <Text style={{ color: '#00000088', fontSize: 12 }}>No se pudo cargar el QR</Text>
        ) : (
          <ActivityIndicator />
        )}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  dato: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  salir: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cedula: { backgroundColor: Marca, borderRadius: 16, padding: Spacing.four, alignItems: 'center', gap: Spacing.two },
  cedulaUni: { color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  cedulaTitulo: { color: '#fff', fontSize: 18, fontWeight: '800', marginBottom: Spacing.two },
  fotoAro: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#ffffff22',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  foto: { width: 120, height: 120 },
  estudiante: { color: '#fff', fontSize: 22, fontWeight: '800', marginVertical: Spacing.two },
  campos: { alignSelf: 'stretch', gap: Spacing.two },
  campo: { gap: 1 },
  campoEtiqueta: { color: '#ffffffcc', fontSize: 10, fontWeight: '700', letterSpacing: 0.4 },
  campoValor: { color: '#fff', fontSize: 14 },
  qrCaja: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: Spacing.two,
    marginTop: Spacing.three,
    width: 168,
    height: 168,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qr: { width: 150, height: 150 },
});
