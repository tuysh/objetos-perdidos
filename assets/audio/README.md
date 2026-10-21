# Audio

Todo el audio del juego sale de `tools/gen_audio.py` (solo la stdlib de Python más `ffmpeg`): no hay samples de terceros, así que no hay problemas de licencia. Va en **6 atlas**: cada archivo junta muchos sonidos y el juego toca el tramo que necesita (`Sound.PlaybackRegion`). Así basta con subir 6 audios, que entran en el límite de 10 al mes de una cuenta sin verificar.

| Atlas | Qué tiene |
| :-- | :-- |
| `interfaz.ogg` | clics, abrir/cerrar, pestañas, monedas, comprar, máquina de escribir, logro, fragmento, amanecer, atardecer, noche, muerte |
| `voces.ogg` | balbuceo de cada personaje, llantos (bebé, la Luna, sollozo) y risas (niño lejano, Eco, risa rota, bebé) |
| `mundo.ogg` | pasos por suelo, saltar, cavar, recoger, minas, puertas, teléfono, alarma, latido, vela, venda, estática |
| `criatura.ogg` | el hijo (gruñido, grito, respiración, pasos, mandíbula, balbuceo), el Ahogado y el corredor |
| `ambiente.ogg` | bucles: viento, dron, zumbido, voces, la nana, lluvia, fogata, alcantarilla, noche, día |
| `musica.ogg` | bucles: día, atardecer, lobby, finales |

Dónde empieza y termina cada sonido lo escribe el generador en `src/common/shared/SoundAtlas.luau`; el código los pide por nombre con `Common.Sfx` (`Sfx.play("ui.click")`, `Sfx.at(parte, "dig.hit")`, `Sfx.loop("amb.wind", …)`).

## Cómo subirlos a Roblox

1. Sube los 6 `.ogg` en Creator Hub (Creations → Audio) o con Studio → Asset Manager → Bulk Import.
2. Copia el ID de cada uno.
3. Pega `rbxassetid://<id>` en `src/common/shared/Sounds.luau`, cada uno en su atlas.

Mientras un atlas no tenga ID, sus sonidos no suenan (los ambientes de siempre usan un respaldo de Roblox, ver `Common.Sfx`).

## Regenerarlos

```bash
python3 tools/gen_audio.py              # todo, con todos los núcleos (~40 s)
python3 tools/gen_audio.py --work DIR   # deja en DIR los intermedios y un espectrograma por atlas
```

Si cambias o agregas un sonido, vuelve a subir **solo los atlas que cambiaron** y actualiza su ID: las regiones de `SoundAtlas.luau` se rehacen solas.
