# Audio

El juego usa **ocho atlas de efectos y seis archivos de música**. Cada atlas reúne muchos sonidos en un OGG y el juego reproduce un tramo con `Sound.PlaybackRegion`. Los 13 archivos anteriores conservan sus identificadores. Para activar esta actualización solo hace falta subir [paisaje.ogg](paisaje.ogg).

| Atlas          | Qué tiene                                                                                                                  |
| :------------- | :------------------------------------------------------------------------------------------------------------------------- |
| `interfaz.ogg` | clics, abrir/cerrar, pestañas, monedas, comprar, máquina de escribir, logro, fragmento, amanecer, atardecer, noche, muerte |
| `voces.ogg`    | balbuceo de cada personaje, llantos (bebé, la Luna, sollozo) y risas (niño lejano, Eco, risa rota, bebé)                   |
| `mundo.ogg`    | pasos por suelo, saltar, cavar, recoger, minas, puertas, teléfono, alarma, latido, vela, venda, estática                   |
| `paisaje.ogg`  | 36 pisadas de ocho superficies y 27 efectos de entorno, transporte e interacción                                           |
| `criatura.ogg` | el hijo (gruñido, grito, respiración, pasos, mandíbula, balbuceo), el Ahogado y el corredor                                |
| `ambiente.ogg` | bucles sin ruido: dron, zumbido de fluorescentes, goteo de la alcantarilla, grillos, campanitas                            |
| `lejanos.ogg`  | bucle: gente que tararea lejos, sin palabras (aparte, por si lo vuelven a moderar)                                         |
| `musica.ogg`   | bucles hechos aquí: la caja de música del día y la nana del lobby                                                          |
| `mus_*.ogg`    | la música descargada (abajo)                                                                                               |

El generador escribe los tiempos en `src/common/shared/SoundAtlas.ts` y `src/common/shared/PaisajeAtlas.ts`. El código pide los sonidos por nombre con `common/shared/Sfx`.

## Pasos y ambiente de Objetos Perdidos

Las 63 tomas de [fuentes/paisaje](fuentes/paisaje) proceden de efectos originales generados con Audiogen. Se recortaron, filtraron y nivelaron para el juego. La grava combina las piedras y la suela. El sonido de paso del vehículo (`foley.bus`) combina motor, chapa, roce y resonancias. En la parada sigue al sedán. El conjunto está en mono para que Roblox sitúe cada fuente en el espacio.

| Material | Variantes | Dónde comprobarlo |
| --- | ---: | --- |
| Asfalto | 5 | Carretera y puente |
| Hierba | 4 | Campo y prado |
| Grava | 3 | Arcén |
| Metal | 5 | Franja de mantenimiento |
| Baldosa | 5 | Suelo duro y alcantarilla seca |
| Madera | 4 | Peldaños y descansos |
| Tela | 5 | Alfombras |
| Agua | 5 | Charcos y zonas inundadas |

Se conserva el audio publicado mientras carga el archivo, si falta el ID o si Roblox deniega el acceso. Con la descarga confirmada, cada apoyo elige una toma distinta de la anterior del mismo material. Las superficies sin tomas nuevas conservan las capas de suela y textura.

Para editar el banco, conserva los nombres de los WAV, en PCM de 16 bits, mono a 44,1 kHz. Con Git LFS instalado, recupera las fuentes con `git lfs pull --include="assets/audio/fuentes/paisaje/*.wav"`. Ejecuta `python3 tools/gen_audio.py --paisaje` para generar el OGG y su tabla juntos sin descargar música. Si cambian los tiempos, despliega la tabla y el ID nuevo en la misma versión. La [guía de prueba](../../docs/paisaje-sonoro-progreso.md) cubre los dos lugares.

## Música

La columna «Dónde suena» describe el modo de supervivencia. El [capítulo 1](../../docs/mundo-de-los-suenos.md#escuchar-antes-de-cruzar) distribuye estas piezas por sala y usa los mismos archivos e IDs. La [prueba de escucha](../../docs/pruebas-capitulo-1.md#prueba-de-escucha) cubre las transiciones, el volumen y los subtítulos de pistas.

Todas son de [Wikimedia Commons](https://commons.wikimedia.org) y están en dominio público o bajo CC0: se pueden usar sin pedir permiso ni dar crédito (lo damos igual). El generador las descarga, comprueba su SHA-1 y las trata:
- **dream**: más lenta y más grave (_slowed + reverb_), la cinta que se estira, sin agudos y con un siseo de casete.
- **old**: un gramófono en otro cuarto: solo los medios, más lenta y con mucha sala.

| Archivo          | Obra                                                                 | Intérprete y fuente                                                                                                                             | Licencia        | Tratamiento                         | Dónde suena                                                |
| :--------------- | :------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :-------------- | :---------------------------------- | :--------------------------------------------------------- |
| `mus_campo`      | Erik Satie, _Gymnopédie n.º 1_ (1888), tocada aquí en caja de música | partitura MIDI de [Mutopia](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=37)                                                         | dominio público | caja de música lenta, cinta gastada | de día                                                     |
| `mus_gnossienne` | Erik Satie, _Gnossienne n.º 1_ (1893), primeros 104 s                | La Pianista · [Commons](https://commons.wikimedia.org/wiki/File:Satie_-_Gnossienne_1.ogg)                                                       | dominio público | dream oscuro, ×0.88                 | el atardecer                                               |
| `mus_nocturne`   | Frédéric Chopin, _Nocturno en mi menor, op. póst. 72 n.º 1_          | Musopen · [Commons](https://commons.wikimedia.org/wiki/File:Chopin_Nocturne_in_Em,_Op._posth._72.ogg)                                           | CC0             | dream, ×0.92                        | de día y en los finales                                    |
| `mus_musicbox`   | Brahms, _Wiegenlied_ en un reloj de cuerda                           | stephan, vía pdsounds.org · [Commons](https://commons.wikimedia.org/wiki/File:Lullaby_wound_up_clock_guten_abend_gute_nacht.ogg)                | dominio público | dream, ×0.90, en bucle              | el lobby                                                   |
| `mus_waltz`      | Oscar Fetrás, _Mondnacht auf der Alster_                             | cilindro Edison Blue Amberol 26106 (1913) · [Commons](https://commons.wikimedia.org/wiki/File:Mondnacht_auf_der_Alster.flac)                    | dominio público | old, ×0.94, en bucle                | la Habitación amarilla, el Pasillo y, de noche, a lo lejos |
| `mus_cradle`     | Brahms, _Wiegenlied_                                                 | Ernestine Schumann-Heink (1915) · [Commons](https://commons.wikimedia.org/wiki/File:Brahms_-_Schumann-Heink_-_Wiegenlied_(Berceuse)_(1915).ogg) | dominio público | old, ×0.96                          | de noche, a lo lejos                                       |

Para cambiar o agregar una pieza: una fila en `TRACKS` dentro de `tools/gen_audio.py` (ruta en Commons, SHA-1, tramo, velocidad y tratamiento) y su clave en `Sounds.ts`. Usa solo archivos marcados _Public domain_ o _CC0_ en Commons, con intérprete conocido.

## Cómo subirlos a Roblox

1. Importa **solo** `assets/audio/paisaje.ogg` desde Creator Hub o Asset Manager con el propietario de la experiencia. Conserva el archivo entero sin recortarlo ni convertirlo.
2. Espera la revisión de Roblox, concede permiso de reproducción a la experiencia y copia el ID del audio.
3. Pega el número entre las comillas de `paisaje` en [Sounds.ts](../../src/common/shared/Sounds.ts). Mantén los otros 13 IDs.
4. Ejecuta `npm run build` y prueba `game.rbxlx` y `lobby.rbxlx` en Studio antes de publicar.

Si usas directamente los lugares ya compilados, puedes probar el número en `ReplicatedStorage.Common.Sounds` dentro de ambos archivos, con el juego detenido. Una compilación posterior sustituye esa edición por lo que figure en TypeScript.

## De la biblioteca de Roblox

El viento, la lluvia y la fogata no se suben: son efectos de la biblioteca de Roblox, con licencia para cualquier experiencia. `common/shared/Sfx` (tabla `ROBLOX_LIBRARY`) los pide por su ID y los iguala de volumen.

| Sonido     | Efecto                                            | De                |
| :--------- | :------------------------------------------------ | :---------------- |
| `amb.wind` | _Eerie Wind Constant 1_ (9114228774), más grave   | Pro Sound Effects |
| `amb.rain` | _Rain Effect_ (1516791621)                        | Roblox            |
| `amb.fire` | _Fireplace Constant Burning Flame 1_ (9112780193) | Pro Sound Effects |

## Si Roblox modera un audio

Roblox revisa cada audio con filtros automáticos; un audio moderado no suena y puede contar en contra de la cuenta, así que no lo vuelvas a subir igual. Lo que ya nos pasó:
- **Una grabación muy famosa** (la _Gymnopédie_ de Musopen): el filtro de copyright reconoce la grabación aunque esté en dominio público. Solución: tocarla nosotros desde la partitura (`SCORES` en el generador).
- **Ruido largo** (viento, lluvia, fogata y el fondo de la alcantarilla, en `ambiente`, dos veces): en la tienda de Roblox hay pistas de "brown noise" y "rain sounds" registradas por distribuidoras, y el filtro confunde cualquier ruido filtrado con ellas. Solución: nada de ruido largo en lo que subimos; esos sonidos salen de la biblioteca de Roblox (arriba). Lo que quedó en `ambiente` cambió de tonos y de semilla para no parecerse a lo moderado.
- **Un murmullo de voces con vocales**: podía sonar a palabras. Ahora es un tarareo sin sílabas y va aparte, en `lejanos`.

Si un audio hecho por nosotros se modera y no sabes por qué, apela en [Roblox Support](https://www.roblox.com/support) (Moderación → Apelar contenido) antes de volver a subirlo.

## Regenerarlos

```bash
python3 tools/gen_audio.py --paisaje    # solo paisaje.ogg y PaisajeAtlas.ts
python3 tools/gen_audio.py              # todo, con todos los núcleos (~40 s; la primera vez descarga la música)
python3 tools/gen_audio.py --work DIR   # deja en DIR los intermedios y un espectrograma por atlas
python3 tools/gen_audio.py --cache DIR  # dónde guardar las grabaciones descargadas (~/.cache/objetos-perdidos-audio)
```

Si cambias o agregas un sonido, vuelve a subir **solo los archivos que cambiaron** y actualiza su ID: las regiones de `SoundAtlas.ts` se rehacen solas. El generador es determinista: si un `.ogg` no cambió de sonido, tampoco cambia de bytes (git no lo marca).
