---
name: sonido-nuevo
description: Agrega o cambia un sonido del juego (efecto, ambiente o música) con tools/gen_audio.py, SoundAtlas.ts generado y common/shared/Sfx.ts, sin romper los IDs subidos a Roblox ni la moderación de audio. Úsala cuando pidan "agrega un sonido", "que suene X al hacer Y", "cambia el sonido de...", "nueva música", "regenera el audio", "qué .ogg tengo que resubir" o toquen gen_audio.py, Sfx, Sounds.ts o SoundAtlas.ts.
---

# Sonido nuevo o cambiado

Todo el audio sale de `tools/gen_audio.py` (stdlib de Python + `ffmpeg`). Contexto largo: `assets/audio/README.md` y la sección 7 de `docs/direccion-arte.md`. Reglas generales y worktree: `AGENTS.md` (§1, §5, §6).

## Cómo encaja (léelo una vez)

- `tools/gen_audio.py` define cada efecto como una función decorada con `@snd(atlas, nombre, ...)`, los pega en **atlas** (`assets/audio/<atlas>.ogg`) y escribe dónde empieza y termina cada uno en `src/common/shared/SoundAtlas.ts`.
- `src/common/shared/Sfx.ts` pide el sonido **por nombre**, busca su tramo en `SoundAtlas` y el ID del archivo en `src/common/shared/Sounds.ts` (`SoundFileIds`).
- Si el archivo no tiene ID en `Sounds.ts`, el sonido no suena (no da error). Por eso un sonido nuevo no se oye hasta que el usuario sube el `.ogg` y pega el ID.
- Atlas válidos (lista `ATLASES` del generador): `interfaz`, `voces`, `mundo`, `criatura`, `ambiente`, `lejanos`, `musica`, `mus_campo`. La música descargada son pistas `mus_*` (`TRACKS`) y las partituras tocadas por nosotros son `SCORES`.

## Efectos de Audiogen

Para los nombres `foley.*`, edita las tomas de `assets/audio/fuentes/paisaje/` en WAV mono PCM16 a 44,1 kHz (Git LFS). Ejecuta `python3 tools/gen_audio.py --paisaje`. Esta ruta escribe solo `assets/audio/paisaje.ogg` y `src/common/shared/PaisajeAtlas.ts`. La generación completa también los incluye. En el cliente, usa `Foley.sound(nombre, alternativa)` o `Foley.ready()` para conservar los efectos publicados hasta que termine la precarga. Si cambia el número de tomas, actualiza la prueba `tests/chapter/road-audio.test.luau`. Consulta `assets/audio/README.md` para las pruebas y la subida.

## Checklist: efecto o ambiente nuevo

1. Trabaja en un worktree (AGENTS.md §1). Necesitas `ffmpeg` y `ffprobe` (`which ffmpeg ffprobe`) y `git lfs pull` si los `.ogg` salen como punteros.
2. Elige el atlas por tema (tabla en `assets/audio/README.md`). Una pista de ambiente en bucle va con `loop=True` en `ambiente`.
3. Busca un sonido parecido en `tools/gen_audio.py` y copia su estilo (`grep -n '@snd("mundo"' tools/gen_audio.py`). Las herramientas de señal ya existen: `partials`, `burst`, `chirp`, `noise`, `sweep`, `tine`, `glass`, `add`, `n_of`, `env_exp`, `shape`.
4. Agrega la función **dentro de la sección de su atlas**, con un nombre único (el generador aborta con `Nombres repetidos` si se repite).
5. Corre `python3 tools/gen_audio.py` (~40 s; la primera vez descarga música a `~/.cache/objetos-perdidos-audio`).
6. Usa el sonido desde el código por su nombre (ver plantilla).
7. Verifica (sección final) y dile al usuario **qué `.ogg` tiene que volver a subir** y que pegue el ID nuevo en `Sounds.ts`.

### Plantilla en el generador (estilo del repo)

Extracto de ejemplo: `dig.hit` ya existe, usa un nombre nuevo (p. ej. `ejemplo.nuevo`) o el generador aborta con `Nombres repetidos`.

```python
@snd("mundo", "ejemplo.nuevo", variants=3, room="small", wet=0.15)
def ejemplo_nuevo(v, rng):
    out = burst(rng, 0.03, "bp", 1150 * (1 + 0.06 * v), 2.0, 0.02, 0.6)
    return add(out, chirp(110, 70, 0.14, 0.04), 0, 0.9)
```

- La función recibe `v` (número de variante, 1..`variants`) y `rng` (azar determinista por nombre) y devuelve muestras mono a 44.1 kHz. Usa `v` para que las variantes difieran (`1150 * (1 + 0.06 * v)`).
- `variants=N` registra `nombre.1` … `nombre.N`. Opciones de `snd`: `loop`, `room` (`small|room|hall|dream`), `wet`, `post` (filtro ffmpeg), `peak`.
- Un sonido sin `loop` se recorta solo en silencio; uno con `loop=True` se hace repetible sin costura.

### Plantilla en el código del juego

```ts
import { SoundService } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';

Sfx.play('ui.click', { volume: 0.3, vary: 0.05 });                       // 2D, solo cliente
Sfx.at(this.root, 'son.jaw', { volume: 0.7, maxDistance: 60 });           // 3D en una parte/Attachment/Vector3
const wind = Sfx.loop('amb.wind', SoundService, { volume: 0.2 });         // bucle ya sonando; devuelve el Sound
```

- Un nombre **sin número** (`step.grass`) elige al azar entre sus variantes `step.grass.1`, `.2`… Pide siempre el nombre base.
- `Sfx.make` devuelve el `Sound` sin reproducir; `Sfx.piece(nombre, volumen, keepPlaying)` toca una pieza de música entera con fundidos y espera. `make` y `loop` nunca devuelven `nil` (salen mudos si falta el ID).
- Opciones de `SoundOptions`: `volume`, `speed`, `vary`, `minDistance`, `maxDistance`, `group`, `looped`.
- Importa con `import * as Sfx from 'common/shared/Sfx'`. Un nombre mal escrito no avisa: suena nada. Cópialo de `SoundAtlas.ts` (solo lectura).

## Checklist: música nueva

- **Grabación de Commons:** una fila en `TRACKS` de `tools/gen_audio.py` (`name`, `style` `dream|old`, `speed`, `cut`, `path`, `sha1`, opcional `loop`), más su clave `mus_<x>` en `Sounds.ts` y la fila en la tabla de `assets/audio/README.md` (obra, intérprete, licencia). Solo archivos marcados _Public domain_ o _CC0_ con intérprete conocido.
- **Pieza muy famosa:** no uses su grabación; tócala desde una partitura MIDI de dominio público en `SCORES` y crea un `@snd` cuyo nombre sea igual a la clave de `SCORES` y que reciba las notas (ejemplo real: `@snd('mus_campo', 'mus.campo', ...)`, atlas `mus_campo`, sonido `mus.campo`). Cada fila de `SCORES` lleva `name`, `url` y `sha1`.
- Se reproduce con `Sfx.piece('mus.nombre', volumen, keepPlaying)`. Los nombres de pista son `mus.<x>` y el archivo `mus_<x>`.

## Trampas de este repo

- **`src/common/shared/SoundAtlas.ts` es generado:** nunca lo edites a mano. Si hay conflicto de merge en él o en `assets/audio/*.ogg`, no mezcles: corre `python3 tools/gen_audio.py` y commitea lo que salga (AGENTS.md §1).
- **`src/common/shared/Sounds.ts` tiene IDs que el usuario subió a mano.** No los borres ni los cambies salvo que lo pida. Solo se agrega la clave de un archivo nuevo, vacía o con el ID que el usuario te dé.
- **Cambiar un sonido existente reescribe su atlas entero:** regenerar cambia las posiciones de los demás, así que el `.ogg` de ese atlas se vuelve a subir completo. Los atlas que no cambiaron salen idénticos en bytes (el generador es determinista), así que `git status` te dice cuáles resubir.
- **Agregar un sonido a un atlas lo mueve igual:** prefiere el atlas con menos sonidos de uso crítico, y no renombres sonidos que el código ya pide.
- La primera vez que regeneres, `SoundAtlas.ts` puede salir con otro formato: el commit no tiene el formato de Biome, el generador escribe tabuladores, comillas dobles y una línea por entrada, y `biome.json` desactiva el formateador para ese archivo. El primer diff cambia solo el formato, no los valores; es esperado.
- **Los `.ogg` van por Git LFS** (`.gitattributes`). Nada de binarios fuera de LFS; commits solo si el usuario los pide.
- Los IDs de viento, lluvia y fuego (`amb.wind`, `amb.rain`, `amb.fire`) viven en la tabla `ROBLOX_LIBRARY` de `Sfx.ts` (biblioteca de Roblox), no en el generador. No los metas en un atlas.

## Moderación de Roblox (cada audio moderado cuenta contra la cuenta del usuario)

Detalle y qué nos pasó: `assets/audio/README.md`, sección "Si Roblox modera un audio".
- Nada de **grabaciones famosas**, aunque sean de dominio público: el filtro de copyright las reconoce. Tócalas desde la partitura (`SCORES`).
- Nada de **ruido largo** (viento, lluvia, fuego, fondos filtrados): lo confunde con "brown noise" y "rain sounds" registrados. Usa la biblioteca de Roblox (`ROBLOX_LIBRARY`).
- Nada de **murmullos con vocales** que suenen a palabras. Un tarareo sin sílabas va aparte, en `lejanos`.
- Antes de pedirle al usuario que suba un audio nuevo largo o tonal, avísale del riesgo. Si algo se modera, no se vuelve a subir igual (apelar en Roblox Support).

## Verificar

Si no hay `node_modules`, corre `npm ci` primero (AGENTS.md §1).

```bash
python3 tools/gen_audio.py        # sin errores; imprime "N sonidos en .../SoundAtlas.ts"
grep -n "tu.sonido" src/common/shared/SoundAtlas.ts   # el nombre (o sus .1 .2…) existe
git status --short assets/audio src/common/shared      # qué .ogg cambiaron = lo que se resube
npm run build && npm run check    # AGENTS.md §6
```

Para revisar el sonido a ojo: `python3 tools/gen_audio.py --work DIR` deja un espectrograma por atlas (`spec_<atlas>.png`) en `DIR`.

Distingue la escucha de los archivos de la prueba de reproducción espacial en Studio. Indica qué se comprobó, los `.ogg` que cambiaron y dónde pegar el ID en `Sounds.ts`.
