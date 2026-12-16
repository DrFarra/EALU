import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useColores } from '@/components/ui';
import { CabeceraModalInset, Peligro, Spacing } from '@/constants/theme';
import { obtenerFacultades, type Facultad } from '@/lib/api';
import { useSesion } from '@/lib/sesion';

export default function Login() {
  const c = useColores();
  const { iniciarSesion } = useSesion();
  const [facultades, setFacultades] = useState<Facultad[] | null>(null);
  const [facultad, setFacultad] = useState<Facultad | null>(null);
  const [cedula, setCedula] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [selectorAbierto, setSelectorAbierto] = useState(false);

  useEffect(() => {
    obtenerFacultades()
      .then(setFacultades)
      .catch((e) => setError(e instanceof Error ? e.message : 'Error al cargar facultades.'));
  }, []);

  const listo = !!facultad && cedula.trim() !== '' && contrasena !== '' && !enviando;

  const entrar = async () => {
    if (!listo || !facultad) return;
    setEnviando(true);
    setError(null);
    try {
      await iniciarSesion({ username: cedula.trim(), password: contrasena, codfacul: facultad.codigo });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo iniciar sesión.');
      setEnviando(false);
    }
  };

  const input = [estilos.input, { backgroundColor: c.backgroundElement, color: c.text }];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.background }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={estilos.scroll} keyboardShouldPersistTaps="handled">
          <Text style={[estilos.marca, { color: c.text }]}>EALU</Text>
          <Text style={[estilos.sub, { color: c.textSecondary }]}>Universidad Nacional de Asunción</Text>

          <Campo etiqueta="Facultad">
            <Pressable
              onPress={() => facultades && setSelectorAbierto(true)}
              style={[estilos.input, { backgroundColor: c.backgroundElement }]}>
              {facultades ? (
                <Text style={{ color: facultad ? c.text : c.textSecondary, fontSize: 16 }} numberOfLines={1}>
                  {facultad ? facultad.nombre : 'Elegí tu facultad'}
                </Text>
              ) : (
                <ActivityIndicator color={c.textSecondary} />
              )}
            </Pressable>
          </Campo>

          <Campo etiqueta="Cédula">
            <TextInput
              value={cedula}
              onChangeText={setCedula}
              keyboardType="number-pad"
              autoComplete="username"
              placeholder="Sin puntos"
              placeholderTextColor={c.textSecondary}
              style={input}
            />
          </Campo>

          <Campo etiqueta="Contraseña">
            <TextInput
              value={contrasena}
              onChangeText={setContrasena}
              secureTextEntry
              autoCapitalize="none"
              autoComplete="current-password"
              onSubmitEditing={entrar}
              returnKeyType="go"
              style={input}
            />
          </Campo>

          {error ? <Text style={estilos.error}>{error}</Text> : null}

          <Pressable
            onPress={entrar}
            disabled={!listo}
            style={[estilos.boton, { backgroundColor: c.text, opacity: listo ? 1 : 0.35 }]}>
            {enviando ? (
              <ActivityIndicator color={c.background} />
            ) : (
              <Text style={[estilos.botonTexto, { color: c.background }]}>Ingresar</Text>
            )}
          </Pressable>

          <Text style={[estilos.pie, { color: c.textSecondary }]}>
            Tus datos se guardan cifrados en el Keychain del iPhone y solo se envían a api.una.py.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <SelectorFacultad
        visible={selectorAbierto}
        facultades={facultades ?? []}
        onElegir={(f) => {
          setFacultad(f);
          setSelectorAbierto(false);
        }}
        onCerrar={() => setSelectorAbierto(false)}
      />
    </SafeAreaView>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  const c = useColores();
  return (
    <View style={{ gap: Spacing.one, marginTop: Spacing.three }}>
      <Text style={[estilos.etiqueta, { color: c.textSecondary }]}>{etiqueta}</Text>
      {children}
    </View>
  );
}

function SelectorFacultad({
  visible,
  facultades,
  onElegir,
  onCerrar,
}: {
  visible: boolean;
  facultades: Facultad[];
  onElegir: (f: Facultad) => void;
  onCerrar: () => void;
}) {
  const c = useColores();
  const [busqueda, setBusqueda] = useState('');
  const q = busqueda.trim().toLowerCase();
  const lista = q ? facultades.filter((f) => f.nombre.toLowerCase().includes(q)) : facultades;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onCerrar}
      onDismiss={() => setBusqueda('')}>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <View style={estilos.modalCabecera}>
          <Text style={[estilos.modalTitulo, { color: c.text }]}>Facultad</Text>
          <Pressable onPress={onCerrar} hitSlop={12}>
            <Text style={{ color: c.textSecondary, fontSize: 16 }}>Cerrar</Text>
          </Pressable>
        </View>
        <TextInput
          value={busqueda}
          onChangeText={setBusqueda}
          placeholder="Buscar"
          placeholderTextColor={c.textSecondary}
          autoCorrect={false}
          style={[estilos.input, { backgroundColor: c.backgroundElement, color: c.text, marginHorizontal: Spacing.three }]}
        />
        <FlatList
          data={lista}
          keyExtractor={(f) => String(f.id)}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ padding: Spacing.three, gap: Spacing.two }}
          renderItem={({ item }) => (
            <Pressable onPress={() => onElegir(item)} style={[estilos.opcion, { backgroundColor: c.backgroundElement }]}>
              <Text style={{ color: c.text, fontSize: 15 }}>{item.nombre}</Text>
              <Text style={{ color: c.textSecondary, fontSize: 12, marginTop: 2 }}>{item.codigo}</Text>
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  scroll: { padding: Spacing.four, paddingTop: Spacing.six, gap: Spacing.one },
  marca: { fontSize: 40, fontWeight: '800', letterSpacing: 2 },
  sub: { fontSize: 15, marginTop: Spacing.half, marginBottom: Spacing.four },
  etiqueta: { fontSize: 13, fontWeight: '600', marginLeft: Spacing.one },
  input: { borderRadius: 12, paddingHorizontal: Spacing.three, height: 50, fontSize: 16, justifyContent: 'center' },
  error: { color: Peligro, fontSize: 14, marginTop: Spacing.three, lineHeight: 20 },
  boton: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.four },
  botonTexto: { fontSize: 16, fontWeight: '700' },
  pie: { fontSize: 12, lineHeight: 17, marginTop: Spacing.four, textAlign: 'center' },
  modalCabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.three,
    paddingTop: Spacing.three + CabeceraModalInset,
  },
  modalTitulo: { fontSize: 22, fontWeight: '700' },
  opcion: { padding: Spacing.three, borderRadius: 12 },
});
