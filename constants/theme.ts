import { Platform, StatusBar } from 'react-native';

export const Marca = '#990301';
export const MarcaClara = '#C74A48';
export const Peligro = '#e5484d';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    marca: Marca,
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    marca: MarcaClara,
  },
};

export type Paleta = typeof Colors.light;

export const Fonts = { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' };

export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 };

export const BottomTabInset = 80;
export const MaxContentWidth = 800;

// En Android el modal pageSheet ocupa toda la pantalla: dejamos lugar para la barra de estado.
export const CabeceraModalInset = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) : 0;
