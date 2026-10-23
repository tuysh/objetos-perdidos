---
name: texto-e-historia
description: Escribir o cambiar texto jugable del juego (notas de Sol, diálogos de NPCs, frases de Eco, rumores de cartas, avisos de sistema, letreros, textos del lobby, fragmentos de historia). Úsala cuando pidan "escribe un diálogo", "cambia lo que dice el Cartero", "añade una nota de Sol", "nuevo fragmento", "frase de Eco", "texto del lobby", "reescribe el final", o cuando vayas a poner un string visible para el jugador en cualquier archivo.
---

# Texto e historia

Todo lo que el jugador lee vive en archivos de datos, nunca en la lógica. Reglas generales en `AGENTS.md` (§2, §4, §5); mapa de módulos en `docs/arquitectura.md` (§1 y §6); la historia en `docs/lore.md`. Léelo antes de escribir prosa nueva.

## Reglas de oro

1. **Sol es una cosa.** Nunca "él" ni "ella", ni adjetivos con género sobre Sol ("Sol se desespera", no "Sol está desesperado"). Usa "Sol", "eso", "la cosa" o "lo de Sol". Otras criaturas: Eco y el hijo hablan de sí con la voz del lore; no inventes datos nuevos (`docs/lore.md`, "Lo que el jugador nunca sabe del todo").
2. **La historia se insinúa, no se explica.** Rumores en vez de explicaciones (`EventCopy.ts` lo dice en su cabecera). Tono liminal/dreamcore: frases que casi tienen sentido.
3. **Solo letras, números y puntuación**: `— “ ” … • ·` (y los signos normales del español `¿ ¡ « »`). Nada de símbolos de texto (✦ ♥ ⌂ ✕ ▲ ✉ →): no están en las fuentes del tema y en consola salen como `[]`. Para iconos, `Ui.icon`, no texto.
4. **La lógica nunca lleva prosa.** Si un `.ts` de `server/` o `client/` tiene una frase entre comillas para el jugador, muévela a `story/` (o `CollectionCopy.ts`) y referénciala. Tampoco `new Instance("Part")` de siluetas ahí.
5. **Números de diseño** (precios, tiempos) van en `Config.ts`, no en el texto; el texto con huecos es una función (`(money: number) => \`...$${money}\``).

## Dónde vive cada tipo de texto

| Texto | Archivo |
| --- | --- |
| Notas de Sol de la mesa (por día y acto, RichText `<s> <b> <i>`) | `src/game/shared/story/SolNotes.ts` |
| Frases sueltas de Sol (chat falso, `%s` = objeto que falta) | `src/game/shared/story/SolAmbient.ts` |
| Diálogos de Cartero, Oculista, Otros, Visitante, La Batida (`batida`) (+ `notifies`; el Nido solo tiene notifies) | `src/game/shared/story/NpcDialogues.ts` |
| Globos de Eco (`%n` = nombre, `a\|b` = se contradice, `deform` por etapa) | `src/game/shared/story/EcoLines.ts` |
| Nombre y rumor de cada carta del mazo, avisos de evento, votos, prompts | `src/game/shared/story/EventCopy.ts` |
| Muerte, condiciones de noche, tienda, HUD, alcantarilla (premio) | `src/game/shared/story/SystemLines.ts` |
| Letreros del campo, campamento, pasillo, borde, glitches | `src/game/shared/story/WorldCopy.ts` |
| Visión de la Luna roja y la Carta | `src/game/shared/story/Visions.ts` |
| Finales y fin de partida | `src/game/shared/story/Endings.ts` |
| Lobby (bienvenida, carteles, tableros, cola) | `src/lobby/shared/Story.ts` |
| Fragmentos de historia (27: título, texto, pista) | `src/common/shared/Fragments.ts` |
| Logros, álbum, toasts de la colección | `src/common/shared/CollectionCopy.ts` |

Los números del texto (qué día sale cada cosa) mandan en `docs/diseno-loop.md`; la dificultad por objetos entregados fija el acto de las notas (0–2, 3–5, 6–8).

## Checklist

1. Lee `docs/lore.md` y el archivo de la tabla donde vas a escribir; copia su formato (comentarios de cabecera, comillas simples, sangría de Biome).
2. Escribe el texto en el archivo de `story/` (o `Story.ts` del lobby), no en la lógica. Revisa las reglas 1–3.
3. Si es un diálogo nuevo o una rama nueva: añade las líneas por fase (`intro`, `need`, ...) y `options`, copiando la forma de `cartero` (`lines` solo lo usa `others`), en `NpcDialogues.ts` y usa los ids de botón del protocolo (`need`, `give`, `stamp`, `bye`, `end`, ver su cabecera). El `label` se puede cambiar; el `id` es contrato con `server/npcs/*`.
4. Si es un fragmento nuevo: añádelo a `FRAGMENTS` en `Fragments.ts` y dalo con `Run.fragment('<id>')` (a todos los presentes). Un id inexistente se ignora en silencio (`Collection.giveFragment` comprueba `fragmentById`).
5. Si es una carta nueva: `story/EventCopy.ts` es el paso 2 de la receta de `docs/arquitectura.md` §6 (antes `Config.CARDS` y `Config.EVENT`).
6. Si el texto usa RichText, comprueba que cada `<s>`, `<b>`, `<i>` se cierre.
7. Verifica (abajo) y di qué no pudiste probar.

## Plantillas reales

Entrada nueva en un diálogo (`NpcDialogues.ts`; hablante, líneas y botones juntos). Usa una clave que no exista (`nuevoNpc`; `cartero` ya existe y duplicarla no compila) y define todas las claves que lea tu código de servidor (`need`, `waiting`, `done`, `thanks`...): copia la forma completa de `cartero` (líneas 24-66):

```ts
nuevoNpc: {
  speaker: 'El Nuevo',
  intro: ['Buenas tardes. Correo. Siempre correo.'],
  delivered: (money: number) => `El marco firmó. Tome su pago: $${money}.`,
  options: {
    intro: [
      { id: 'need', label: '¿Tiene un encargo?' },
      { id: 'bye', label: 'Adiós' },
    ],
  },
},
```

El servidor solo referencia el texto (patrón de `server/npcs/Cartero.ts`):

```ts
const COPY = NpcDialogues.cartero;
const OPTIONS = COPY.options;
Dialogue.define(ID, {
  speaker: COPY.speaker,
  talk: (player) => this.talk(player),
  choose: (player, option) => this.choose(player, option),
  position: () => this.model?.GetPivot().Position,
});
Dialogue.send(player, ID, COPY.need, OPTIONS.afterNeed); // jugador, npcId, líneas, botones
Remotes.Notify.fireClient(player, COPY.delivered(reward)); // aviso suelto
```

Fragmento (`Fragments.ts`; texto entre « » con firma, pista en silueta). No reutilices ids que ya estén en `FRAGMENTS`, incluidos `nota_1` a `nota_8` (reservados a las notas de Sol):

```ts
{
  id: 'mi_fragmento',
  group: 'Notas de Sol', // FragmentGroup: 'Notas de Sol' | 'Lugares' | 'Eventos' | 'Personajes'
  title: 'Nota de Sol 1',
  text: '«Lo encontraste. Descansa; Sol vigila el día por ti. — Sol»',
  hint: 'La primera vez que Sol dio las gracias.',
},
```

Nota de Sol (`SolNotes.ts`): cada acto tiene `notes: NoteText[]` (funciones de `day`), `sign` y `warmSign`. Las firmas cambian por acto (`— Sol`, `— S.`, `— `). Una nota nueva es una función más en el acto que toque:

```ts
(day) => `Día ${day}.\n\nSol buscó todo el día. <s>Sol no buscó.</s>`,
```

## Trampas de este repo

- **Texto que crece solo** (`AutomaticSize`) en algo que aparece de golpe: `Ui.waitForFonts()` antes de mostrarlo (`common/client/ui/Fonts.ts`), o se mide con la fuente de respaldo.
- **Formato de `EcoLines`:** `|` separa dos frases; no lo uses dentro de una frase normal. En `EcoLines` solo existe `%n` (`Eco.ts` lo cambia con `gsub`). `%s` es de `SolAmbient` y lo sustituye `SolMessages.ts`. Déjalos tal cual.
- **`SolAmbient.late` va en mayúsculas** porque el código mayusculiza el objeto antes de sustituir; las notas del acto III también pierden la voz de Sol ("Sol no escribe así").
- **Cadenas con `×`** existen en varios archivos (`SystemLines.ts`, `Story.ts`, `CollectionCopy.ts`, `ModsUi.ts`, `Consumables.ts`, `HotbarSlot.ts`); no las copies como modelo para símbolos nuevos.
- **Ids de botón y de fragmento son contratos.** Renombrarlos rompe `server/npcs/*`, `Config.QUEST_ITEMS` o los finales; solo cambian los textos (`label`, `title`, `text`, `hint`), no el id ni la forma del objeto.
- **No dupliques copy entre cliente y servidor.** El servidor puede mandar texto ya resuelto desde `story/` (patrón de `Notify` y `Dialogue.send`); lo que se evita es repetir la misma frase en cliente y servidor.
- **Los fragmentos persisten entre partidas**; no cambies el `id` de uno ya publicado sin migrar la colección.
- Cuenta con Paco: sus textos de finales y fragmentos son la fuente (cabeceras de `Endings.ts` y `Fragments.ts`). No los reescribas sin que lo pidan.

## Verificar

```bash
# símbolos prohibidos (debe salir vacío salvo los × ya existentes)
grep -rnP '[^\x00-\x7F\p{L}—“”…•·«»¿¡–]' src/game/shared/story src/lobby/shared/Story.ts src/common/shared/Fragments.ts src/common/shared/CollectionCopy.ts
# género con Sol (revisa a mano lo que salga)
grep -rniE 'Sol (está|se siente|es) \w+(o|a)\b|\b(él|ella)\b' src/game/shared/story src/common/shared/Fragments.ts src/lobby/shared/Story.ts
[ -d node_modules ] || npm ci   # worktree nuevo (AGENTS.md §1)
npm run build   # rbxtsc + rojo: sin errores
npm run check   # sin ciclos de imports
npm run format -- src/game/shared/story src/lobby/shared/Story.ts src/common/shared/Fragments.ts src/common/shared/CollectionCopy.ts  # Biome, solo lo tocado
```

En Studio: `_G.forceEvent(id)` fuerza una carta para ver su tarjeta y avisos. Casi nada del texto se ve fuera de Studio; dilo en la entrega.
