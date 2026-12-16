# EALU

App no oficial para alumnos de la UNA (Expo SDK 57 + expo-router, Android e iOS).
Se conecta a `https://api.una.py:8443/ealu-backend/`.

## Cómo correrla

```bash
npm install
npx expo start          # Expo Go / desarrollo
npx expo run:android    # build local Android
npx expo run:ios        # build local iOS (necesita Mac)
eas build -p ios        # o con EAS, usa el mismo projectId de app.json
```

`app.json` es el original sacado del APK: mismo paquete
(`app.carrot4037.persimmon1148`), mismo `projectId` de EAS y mismo dueño (`drfarra`).
Las carpetas `ios/` y `android/` no hacen falta: Expo las genera solo.

## De dónde salió este código

Este proyecto se **reconstruyó desde el APK 1.0.0** (bytecode de Hermes v98,
pasado por `hermes-dec` y reescrito a mano). Se mantuvieron los nombres
originales de componentes y funciones (Hermes los guarda), todos los textos,
endpoints, colores y estilos.

Los nombres de los archivos sí son nuevos (el APK no los trae), salvo las rutas
de `app/`, que son las originales.

### Cosas que se adivinaron (revisar si algo se ve raro)

- `lib/api.ts` → `pedir`: la espera entre reintentos (800 ms × intento).
- `app/index.tsx` y `app/notas.tsx`: la nota mínima para aprobar (2).
- `lib/pdf-html.ts`: los cortes de largo del nombre de la materia (42 / 60) y la
  limpieza del nombre del archivo PDF.
- `components/distribucion.tsx`: el orden de los datos por profesor en `chartData`.
- `app/inscripcion.tsx` → `PorSemestre`: el número para ordenar por año y curso.

## Prueba

```bash
npm run typecheck
node --experimental-strip-types scripts/check-pdf-html.ts
```
