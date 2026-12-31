# Objetos Perdidos · Instrumentos y arreglos

El banco reúne 14 sonidos originales diseñados para el capítulo. Los nueve MIDI guardan las partes escritas nota a nota sobre las bases instrumentales. Los WAV del álbum contienen la mezcla completa con esas bases, la interpretación, los ecos y la automatización.

## Cómo tocar

1. Carga `Objetos-Perdidos.sf2` en un instrumento que admita SoundFont 2. Elige el banco 0.
2. Importa un archivo de `MIDI/` con sus cambios de programa y tempo. Conserva la separación por canales. Si el instrumento solo admite un canal por instancia, carga el programa correspondiente en cada pista.
3. Para comparar con el álbum, alinea el WAV y el MIDI en el segundo cero. Escúchalos por separado para evitar duplicar las notas de los arreglos.

**Prueba breve** · En el MIDI 07, salta a 00:38 para oír la mirada hacia la torre. El cristal se retira con la aparición en 00:42,792 y vuelve en 01:15,167. En el 09, escucha el regreso del dormitorio a partir de 04:03,780.

## Banco 0

| Programa desde 0 | Sonido | Registro sugerido, notas MIDI |
|---:|---|---:|
| 0 | Piano de fieltro | 31–86 |
| 4 | Piano de lengüeta | 37–87 |
| 8 | Cristal | 45–90 |
| 10 | Latón | 45–90 |
| 14 | Campana rota | 45–90 |
| 38 | Pedal grave | 24–64 |
| 46 | Cuerda pulsada | 31–86 |
| 49 | Cuerdas de arco | 31–81 |
| 89 | Cinta | 29–79 |
| 91 | Velo | 31–81 |
| 92 | Sombra | 29–79 |
| 95 | Reflejo | 33–83 |
| 96 | Cristal inverso | 50–90 |
| 102 | Campana inversa | 55–90 |

Algunos programas muestran el primer sonido como 1. En esos casos suma uno al número de la tabla. Los dos sonidos inversos tardan en crecer. Mantén la tecla pulsada varios segundos.

## Edición

- Los MIDI son de tipo 1 a 960 pulsos por negra. El tempo de 60 BPM hace que una negra equivalga a un segundo. Es una regla de tiempo para editar con imagen. La interpretación conserva su rubato.
- La primera pista de cada MIDI lleva marcas de la escena y el resto contiene instrumentos. Los nombres repetidos indican voces que se solapan. El canal 10 queda libre para percusión. La sensibilidad de la rueda de tono es de seis semitonos en ambas direcciones.
- Las tablas de `Notas/` conservan las 1 546 notas de estas capas. Incluyen instante en segundos y en muestras a 48 kHz, duración, timbre, altura MIDI, afinación en cents, intensidad lineal, panorama (−1 a la izquierda, +1 a la derecha), desviación final y de ataque en cents e inversión. «Motivo» reúne las apariciones de la frase. «Aire» contiene la armonía, los bordones y el pulso de la persecución.
- El banco contiene 210 muestras mono o canales de pares estéreo sintetizados a partir de los timbres de la sesión. El formato SF2 utiliza aquí PCM de 16 bits a 32 kHz. La mezcla de los WAV se hizo directamente a 48 kHz y se exportó a 24 bits. El banco recrea los instrumentos para que se puedan tocar y editar. La duración de los efectos y el color varían según el reproductor.

## Fuentes de producción

Los archivos SF2 y MIDI están listos para tocar. Si quieres cambiar los instrumentos, [timbres.py](Fuentes/timbres.py) contiene los parciales, los tiempos de caída y el vibrato. Prueba a alargar la caída del cristal o a suavizar los primeros milisegundos del piano. [crear_banco.py](Fuentes/crear_banco.py) genera los programas y las muestras, incluidos los sostenidos en bucle y las dos campanas invertidas.

Para reconstruirlos, abre una terminal en esta carpeta y usa un entorno de Python 3.12. Se probaron las versiones de [requirements.txt](Fuentes/requirements.txt). Las herramientas leen archivos locales y escriben un resultado nuevo en la ruta que elijas.

```bash
python -m pip install -r Fuentes/requirements.txt
python Fuentes/crear_banco.py Mi-banco.sf2
```

### Sesión continua de los ocho sueños

[crear_sesion.py](Fuentes/crear_sesion.py) enlaza los másteres WAV sin la pista 05. Deja pasar las notas de la habitación a la carretera y reserva un cruce más corto para la llegada al barrio. Siete fundidos solapan 45 segundos en total. La sesión dura 29:00 e incluye una marca por pieza.

Desde la carpeta de instrumentos del proyecto, usa la ruta de los másteres como primer argumento. Si descargaste los dos paquetes ZIP, indica en su lugar la carpeta donde descomprimiste los WAV, junto a `Mezcla.csv` y `Fundidos.csv`.

```bash
python Fuentes/crear_sesion.py ../WAV Solo-suenos.wav
```

Para retocar una transición, trabaja con una copia de `Fundidos.csv`. En las filas de la pista que sale y de la que entra, `ganancia_db` controla el nivel en cada instante de cruce. El tiempo se mide desde la entrada de la segunda pieza. Los puntos se unen mediante interpolación cúbica en decibelios. Solo se vuelven a mezclar los segmentos donde coinciden dos pistas. Los demás conservan las muestras del WAV original.
