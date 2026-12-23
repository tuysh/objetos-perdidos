# Audio

Todo el audio del juego sale de `tools/gen_audio.py` (solo la stdlib de Python más `ffmpeg`). Los efectos se hacen ahí mismo y van en **7 atlas**: cada archivo junta muchos sonidos y el juego toca el tramo que necesita (`Sound.PlaybackRegion`). La música de fondo son **5 grabaciones en dominio público o CC0** que el generador descarga de Wikimedia Commons y pasa por un tratamiento dreamcore, y una partitura en dominio público que tocamos aquí en caja de música; cada pieza va en su archivo (`mus_*.ogg`). En total son 13 archivos (Roblox deja subir 100 audios al mes sin verificar la cuenta; cada uno de hasta 7 min y 20 MB).

| Atlas          | Qué tiene                                                                                                                  |
| :------------- | :------------------------------------------------------------------------------------------------------------------------- |
| `interfaz.ogg` | clics, abrir/cerrar, pestañas, monedas, comprar, máquina de escribir, logro, fragmento, amanecer, atardecer, noche, muerte |
| `voces.ogg`    | balbuceo de cada personaje, llantos (bebé, la Luna, sollozo) y risas (niño lejano, Eco, risa rota, bebé)                   |
| `mundo.ogg`    | pasos por suelo, saltar, cavar, recoger, minas, puertas, teléfono, alarma, latido, vela, venda, estática                   |
| `criatura.ogg` | el hijo (gruñido, grito, respiración, pasos, mandíbula, balbuceo), el Ahogado y el corredor                                |
| `ambiente.ogg` | bucles sin ruido: dron, zumbido de fluorescentes, goteo de la alcantarilla, grillos, campanitas                            |
| `lejanos.ogg`  | bucle: gente que tararea lejos, sin palabras (aparte, por si lo vuelven a moderar)                                         |
| `musica.ogg`   | bucles hechos aquí: la caja de música del día y la nana del lobby                                                          |
| `mus_*.ogg`    | la música descargada (abajo)                                                                                               |

Dónde empieza y termina cada sonido lo escribe el generador en `src/common/shared/SoundAtlas.ts`; el código los pide por nombre con `common/shared/Sfx` (`Sfx.play("ui.click")`, `Sfx.at(parte, "dig.hit")`, `Sfx.loop("amb.wind", …)`).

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

1. Sube los 13 `.ogg` en Creator Hub (Creations → Audio) o con Studio → Asset Manager → Bulk Import.
2. Copia el ID de cada uno.
3. Pega el número en `src/common/shared/Sounds.ts`, cada uno con su nombre de archivo (`"115568495826129"` o `"rbxassetid://115568495826129"`, las dos sirven).

Mientras un archivo no tenga ID, sus sonidos no suenan (los ambientes de viento, lluvia y fuego vienen de la biblioteca de Roblox, ver `common/shared/Sfx`).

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
python3 tools/gen_audio.py              # todo, con todos los núcleos (~40 s; la primera vez descarga la música)
python3 tools/gen_audio.py --work DIR   # deja en DIR los intermedios y un espectrograma por atlas
python3 tools/gen_audio.py --cache DIR  # dónde guardar las grabaciones descargadas (~/.cache/objetos-perdidos-audio)
```

Si cambias o agregas un sonido, vuelve a subir **solo los archivos que cambiaron** y actualiza su ID: las regiones de `SoundAtlas.ts` se rehacen solas. El generador es determinista: si un `.ogg` no cambió de sonido, tampoco cambia de bytes (git no lo marca).
