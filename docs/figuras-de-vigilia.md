# El Vigía, la Jardinera y las Cantoras

Los tres diseños utilizan el mismo patrón en el capítulo y en Blender. La corona de la Jardinera nace de la forma de las margaritas del Campo. El Vigía comparte el marfil de la casa, la costura de Eco y los ojos de las nubes. Las Cantoras comparten el patrón de la amanita. La volva rota nace entre filamentos. El anillo cuelga sobre el pie y las láminas convergen bajo el sombrero. Las siluetas de las referencias se reinterpretan sin texturas ni modelos externos.

## Editar en Blender

Con Blender 4.3 o posterior, [Lunarc](../README.md#instalar-en-linux) y las dependencias del proyecto disponibles, desde la raíz del repositorio, elige un directorio de trabajo fuera del árbol de fuentes.

```bash
mkdir -p /tmp/vigilia
OP_FIGURES_DIR=/tmp/vigilia lunarc test --filter figures
blender -b -t 3 --python-exit-code 1 -P tools/blender-figures.py -- /tmp/vigilia Sentinel
blender -b -t 3 --python-exit-code 1 -P tools/blender-figures.py -- /tmp/vigilia Gardener
blender -b -t 3 --python-exit-code 1 -P tools/blender-figures.py -- /tmp/vigilia Amanita
```

Se crea un `.blend` con luces, cámara, materiales, superficies de subdivisión y pivotes. `Root` contiene el cuerpo y la cabeza, `Head` contiene el iris y los párpados. Cada ala gira desde su hombro. Para trabajar sobre una pieza, selecciona su malla y entra al modo Edición. La colección Estudio se excluye del GLB. El eje vertical de Blender es Z y el de Roblox es Y.

Los `.blend` tienen un ciclo de seis segundos a 24 fps. Pulsa espacio para reproducir la escena. Los fotogramas 1 y 145 coinciden y el último de la reproducción es el 144. Para cambiar la expresión, ajusta las curvas de `Upper`, `Lower`, `Iris` y el tamaño de `Pupil`. El Vigía cierra lentamente las alas y el párpado vertical. La Jardinera inclina la corola al escuchar una nota. La Cantora levanta el sombrero al responder. El GLB contiene la figura en reposo, con las piezas separadas y sus pivotes. El segundo GLB, con sufijo `-ciclo.glb`, lleva una sola pista de seis segundos que mueve los pivotes en conjunto. Los materiales procedurales y la actuación de muestra son editables en el `.blend`.

`GLB=0` omite la exportación si falta el complemento glTF. `DENOISE=0` permite renderizar en compilaciones sin OpenImageDenoise. `RENDER=0` solo guarda los archivos. `PORTRAIT=1` añade un primer plano. Estos parámetros son del generador externo.

## Usar en Roblox

El cliente construye la figura local de la sala. Primero instala la versión de piezas ancladas, con ojos, dedos, capas de plumas o pétalos y las mismas articulaciones. Si `AssetService` admite `EditableMesh`, hay memoria y se completa el montaje, sustituye las piezas equivalentes por las superficies continuas. En el invernadero se montan tres setas con seis mallas compartidas. Tienen pupilas y tiempos de reacción independientes. Al cambiar de lugar se sueltan las mallas. Las pruebas y las recompensas siguen en el servidor.

La API de mallas puede estar desactivada en la experiencia publicada. Consultar [los requisitos de Roblox](https://create.roblox.com/docs/reference/engine/classes/EditableMesh) para comprobar su disponibilidad. La configuración de permisos de la cuenta y de la experiencia se mantiene intacta.

El `.rbxlx` contiene los patrones para las dos versiones. Los archivos de Blender son originales editables independientes y los dos GLB sirven para intercambio. No es preciso subirlos para jugar. Para llevar un ajuste del editor al modelo procedural, actualiza el patrón correspondiente de `src/game/shared/appearances/dream/sculpt` y su versión de piezas si cambia la silueta. Volver a generar en el mismo directorio reemplaza el proyecto exportado. Guarda las ediciones de Blender con otro nombre.
