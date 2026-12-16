import { useState } from 'react';
import {
  ActivityIndicator,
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

import { useColores } from '@/components/ui';
import { CabeceraModalInset, Peligro, Spacing } from '@/constants/theme';
import { cambiarContrasena } from '@/lib/api';

export function CambiarContrasena({ visible, onCerrar }: { visible: boolean; onCerrar: () => void }) {
  const c = useColores();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [hecho, setHecho] = useState(false);

  const noCoinciden = repetir !== '' && nueva !== repetir;
  const listo = actual !== '' && nueva !== '' && nueva === repetir && !enviando;

  const cerrar = () => {
    setActual('');
    setNueva('');
    setRepetir('');
    setError(null);
    setHecho(false);
    onCerrar();
  };

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    try {
      await cambiarContrasena(actual, nueva, repetir);
      setHecho(true);
      setActual('');
      setNueva('');
      setRepetir('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={cerrar} onDismiss={cerrar}>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={estilos.cabecera}>
            <Text style={{ color: c.text, fontSize: 20, fontWeight: '700', flex: 1 }}>Cambiar contraseña</Text>
            <Pressable onPress={cerrar} hitSlop={12}>
              <Text style={{ color: c.marca, fontSize: 16 }}>Cerrar</Text>
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={{ padding: Spacing.three, gap: Spacing.two }}
            keyboardShouldPersistTaps="handled">
            {hecho ? (
              <View style={[estilos.aviso, { backgroundColor: c.backgroundElement }]}>
                <Text style={{ color: c.text, fontSize: 15, lineHeight: 21 }}>
                  Contraseña cambiada. La app ya guardó la nueva, así que no vas a tener que volver a iniciar sesión.
                </Text>
              </View>
            ) : null}
            <Campo etiqueta="Contraseña actual" valor={actual} onCambio={setActual} />
            <Campo etiqueta="Contraseña nueva" valor={nueva} onCambio={setNueva} />
            <Campo etiqueta="Repetir la nueva" valor={repetir} onCambio={setRepetir} />
            {noCoinciden ? <Text style={{ color: Peligro, fontSize: 13 }}>Las contraseñas no coinciden.</Text> : null}
            {error ? <Text style={{ color: Peligro, fontSize: 14, lineHeight: 20 }}>{error}</Text> : null}
            <Pressable
              onPress={enviar}
              disabled={!listo}
              style={[estilos.boton, { backgroundColor: c.marca, opacity: listo ? 1 : 0.35 }]}>
              {enviando ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={estilos.botonTexto}>Cambiar contraseña</Text>
              )}
            </Pressable>
            <Text style={{ color: c.textSecondary, fontSize: 12, lineHeight: 17 }}>
              La contraseña viaja solo a api.una.py y se guarda cifrada en el Keychain del iPhone.
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function Campo({ etiqueta, valor, onCambio }: { etiqueta: string; valor: string; onCambio: (v: string) => void }) {
  const c = useColores();
  return (
    <View style={{ gap: Spacing.one, marginTop: Spacing.two }}>
      <Text style={{ color: c.textSecondary, fontSize: 13, fontWeight: '600' }}>{etiqueta}</Text>
      <TextInput
        value={valor}
        onChangeText={onCambio}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        style={[estilos.input, { backgroundColor: c.backgroundElement, color: c.text }]}
      />
    </View>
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
  aviso: { borderRadius: 12, padding: Spacing.three },
  input: { borderRadius: 12, paddingHorizontal: Spacing.three, height: 48, fontSize: 16 },
  boton: { height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: Spacing.four },
  botonTexto: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
