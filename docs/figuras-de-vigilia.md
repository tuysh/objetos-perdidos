# El Vigía y la Jardinera

Los dos diseños utilizan el mismo patrón en el capítulo y en Blender. La corona de la Jardinera nace de la forma de las margaritas del Campo. El Vigía comparte el marfil de la casa, la costura de Eco y los ojos de las nubes. Las siluetas de las referencias se reinterpretan sin texturas ni modelos externos.

## Editar en Blender

Con Blender 4.3 o posterior, Lune, Rojo y las dependencias del proyecto disponibles, desde la raíz del repositorio, elige un directorio de trabajo fuera del árbol de fuentes.

```bash
npm run build
mkdir -p /tmp/vigilia
lune run tools/test-figures /tmp/vigilia
blender -b -t 3 --python-exit-code 1 -P tools/blender-figures.py -- /tmp/vigilia Sentinel
blender -b -t 3 --python-exit-code 1 -P tools/blender-figures.py -- /tmp/vigilia Gardener
```

Se crea un `.blend` con luces, cámara, materiales, superficies de subdivisión y pivotes. `Root` contiene el cuerpo y la cabeza, `Head` contiene el iris y los párpados. Cada ala gira desde su hombro. Para trabajar sobre una pieza, selecciona su malla y entra al modo Edición. La colección Estudio se excluye del GLB. El eje vertical de Blender es Z y el de Roblox es Y.

`GLB=0` omite la exportación si falta el complemento glTF. `DENOISE=0` permite renderizar en compilaciones sin OpenImageDenoise. `RENDER=0` solo guarda los archivos. `PORTRAIT=1` añade un primer plano. Estos parámetros son del generador externo.

## Usar en Roblox

El cliente construye la figura local de la sala. Primero instala la versión de piezas ancladas, con ojos, dedos, capas de plumas o pétalos y las mismas articulaciones. Si `AssetService` admite `EditableMesh`, hay memoria y se completa el montaje, sustituye las piezas equivalentes por las superficies continuas. Al cambiar de lugar suelta las mallas. Las pruebas y las recompensas siguen en el servidor.

La API de mallas puede estar desactivada en la experiencia publicada. Consultar [los requisitos de Roblox](https://create.roblox.com/docs/reference/engine/classes/EditableMesh) para comprobar su disponibilidad. La configuración de permisos de la cuenta y de la experiencia se mantiene intacta.

El `.rbxlx` contiene los patrones para las dos versiones. Los archivos de Blender son originales editables independientes y el GLB es de intercambio. No es preciso subirlos para jugar. Para llevar un ajuste del editor al modelo procedural, actualiza el patrón correspondiente de `src/game/shared/appearances/dream/sculpt` y su versión de piezas si cambia la silueta. Volver a generar en el mismo directorio reemplaza el proyecto exportado. Guarda las ediciones de Blender con otro nombre.
