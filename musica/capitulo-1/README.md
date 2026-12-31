# Objetos Perdidos · Banda sonora del capítulo 1

[![Casa rosa entre las vallas](Portada.jpg)](WAV/01-Album-completo.m3u8)

**32:01 · Nueve piezas originales · Ocho sueños y una pesadilla**

Descarga [Escuchar.html](Escuchar.html) y ábrelo en tu navegador. El archivo incluye las nueve pistas en MP3, las imágenes y el libreto. Funciona sin conexión. Activa **Solo sueños** para omitir la pesadilla.

Para escuchar los másteres en orden, abre [Álbum completo](WAV/01-Album-completo.m3u8) en un reproductor local. [Solo sueños](WAV/02-Solo-suenos.m3u8) dura 29:45 y omite la persecución. Si tienes las imágenes de las colinas delante, empieza por [Donde acaba la valla](WAV/08-donde-acaba-la-valla.wav).

El [libreto ilustrado](Libreto.pdf) reúne diez imágenes del capítulo, la frase de cinco notas en el pentagrama y tres momentos de escucha por pieza. Pulsa un título en el índice para ir a su página.

El álbum recorre [los dos tramos de Blender](../../mapas/capitulo-1/README.md). Las pistas 07 a 09 acompañan «El otro lado», reservado para más adelante en el juego. Este catálogo se puede escuchar y editar por separado. La [configuración de audio de Roblox](../../src/game/shared/road/Music.ts) sigue intacta.

| N.º | Máster WAV | Duración | Escena | Bucle |
|---:|---|---:|---|---|
| 01 | [Cinco minutos más](WAV/01-cinco-minutos-mas.wav) | 2:48 | Dormitorio | [OGG](Bucles/01-cinco-minutos-mas.ogg) |
| 02 | [Kilómetros de cielo](WAV/02-kilometros-de-cielo.wav) | 4:18 | Carretera sobre las nubes | [OGG](Bucles/02-kilometros-de-cielo.ogg) |
| 03 | [La parada del 07](WAV/03-la-parada-del-07.wav) | 3:17 | Marquesina | [OGG](Bucles/03-la-parada-del-07.ogg) |
| 04 | [Mesa tres](WAV/04-mesa-tres.wav) | 2:46 | Área de descanso | [OGG](Bucles/04-mesa-tres.ogg) |
| 05 | [El retrovisor](WAV/05-el-retrovisor.wav) | 2:16 | Persecución · **Pesadilla** | Una vez |
| 06 | [Fresno y latón](WAV/06-fresno-y-laton.wav) | 3:44 | Escalera del muro | [OGG](Bucles/06-fresno-y-laton.ogg) |
| 07 | [El otro lado](WAV/07-el-otro-lado.wav) | 4:10 | Recorrido a pie | [OGG](Bucles/07-el-otro-lado.ogg) |
| 08 | [Donde acaba la valla](WAV/08-donde-acaba-la-valla.wav) | 4:18 | Barrio y torre de agua | [OGG](Bucles/08-donde-acaba-la-valla.ogg) |
| 09 | [Todas las casas](WAV/09-todas-las-casas.wav) | 4:24 | Mirador | [OGG](Bucles/09-todas-las-casas.ogg) |

## Una melodía que cambia de sitio

La primera vez se oyen cuatro notas de cristal. Cuando el teclado las repite, aparece la quinta. En la persecución se estrecha el salto inicial y cada vuelta llega antes. En el mirador la misma frase se abre en tres registros y termina junto al piano del dormitorio. Lee las [notas del álbum](Notas-del-album.txt) para seguir sus apariciones.

### La pista 07 con imagen

En una copia de [El otro lado](../../mapas/capitulo-1/02-el-otro-lado/El_otro_lado.blend), elige **02 · Recorrido a pie**. Coloca el WAV 07 desde el fotograma 1 del secuenciador a 24 fps y velocidad normal. La escena dura 6 000 fotogramas, exactamente 250 segundos. La edición OGG es más corta por el solapamiento de los extremos.

| Fotograma | Tiempo | Señal musical |
|---:|---:|---|
| 395 | 00:16,417 | El teclado dibuja la casa rosa. |
| 913 | 00:38,000 | El cristal se mueve hacia la torre, a la izquierda. |
| 1 028 | 00:42,792 | La presencia corta la respuesta. |
| 1 528 y 1 621 | 01:03,625 y 01:07,500 | El piano grave se oye a la derecha, hacia las huellas. |
| 1 805 | 01:15,167 | Vuelve el registro alto. |
| 3 829 | 02:39,500 | Dos voces se turnan al subir. |
| 5 689 y 5 785 | 03:57,000 y 04:01,000 | Las cuerdas graves abren la vista de la ciudad. |

## Sesión continua

Para escuchar las ocho piezas de exploración una detrás de otra, la lista «Solo sueños» conserva la duración íntegra de 29:45. La mezcla continua enlaza las mismas interpretaciones durante 29:00. Se puede [reconstruir y ajustar](Instrumentos/README.md) a partir de los [siete fundidos](WAV/Fundidos.csv) y los másteres. Así se reutilizan las grabaciones sin duplicarlas en el proyecto.

## Archivos de trabajo

- [WAV](WAV/) contiene los nueve másteres en estéreo PCM de 24 bits a 48 kHz, [mediciones y sumas SHA-256](WAV/Mezcla.csv) y [marcas de escucha](WAV/Marcas.csv). La pista 07 usa 2 000 muestras por canal y fotograma.
- [Bucles](Bucles/README.md) reúne las ocho ediciones continuas para exploración, con sus puntos de repetición en muestras. La pesadilla queda separada.
- [Instrumentos](Instrumentos/README.md) incluye el banco SF2, los MIDI por instrumento y las tablas de notas. Se puede tocar cada sonido y editar las capas escritas sobre las bases. Los archivos de escucha contienen la mezcla completa.

Si tu copia solo contiene punteros de texto, ejecuta este comando en la raíz del repositorio con Git LFS instalado.

```bash
git lfs pull --include='musica/capitulo-1/**' --exclude=''
```

[Decisiones musicales](../../docs/banda-sonora-decisiones.md) · [Bitácora](../../docs/banda-sonora-progreso.md)
