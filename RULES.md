# RULES.md: restricciones duras para cualquier agente

Estas reglas no se negocian. Si una tarea parece pedir romper una, **detente y pregunta al usuario**. `AGENTS.md` explica el proyecto y cómo se trabaja; este archivo dice lo que **nunca** se hace y lo que **siempre** se comprueba. Casi todo lo de aquí salió de errores reales que ya cometieron agentes en este repo.

> Algunas referencias (`docs/modo-dificil*.md`, `Rules.ts`, `Run.rules()`, `client/Mode.ts`, las carpetas `hard/`) viven en la rama `feat/modo-dificil` hasta que se integre a `main`.

---

## A. Git y archivos del usuario

1. **Nunca** edites, compiles ni hagas commit en la copia principal (`/home/tush/Documentos/Roblox/objetos-perdidos`, rama `main`). Trabaja en tu propio worktree (AGENTS.md §1). La única escritura permitida ahí es el `merge --ff-only` para integrar, y solo cuando el usuario lo pida.
2. **Nunca** uses `git reset --hard`, `git clean`, `git checkout -- .`, `git stash` (ni `stash drop`/`pop`), `git push --force` ni borres ramas ajenas. `stash@{0}` es del usuario.
3. **Nunca** toques un worktree ni una rama que no sean los tuyos (`git worktree list`). Si tu tarea continúa la de otro agente, sigue en **su** worktree y en **su** rama, nunca en una copia nueva.
4. **Sin commits ni push** salvo que el usuario lo pida en ese mensaje. Que te lo haya pedido para otra cosa no cuenta.
5. **No metas en git** lo generado (`out/`, `*.rbxlx`, `sourcemap.json`, `node_modules/`) ni binarios fuera de LFS.

## B. Diseño: el documento manda, no tu imaginación

Para los mapas de Blender empieza por la [dirección dreamcore](docs/direccion-dreamcore-decisiones.md) y la sección F. Las convenciones de `Config.ts`, `appearances/` y generación por código rigen los sistemas de Roblox.

6. Lee **antes de tocar un sistema** su documento de diseño: `docs/diseno-loop.md` (juego normal), `docs/modo-dificil.md` (modo difícil), `docs/direccion-arte.md` (visual, audio y controles) y `docs/lore.md` (historia).
7. **No inventes números ni reglas.** Los valores salen del anexo del documento y van en `Config.ts`, con el mismo nombre del anexo siempre que se pueda. Si el nombre ya existía con otra forma, deja escrita la correspondencia en un comentario. Si te falta un número técnico, márcalo con el comentario `// (no está en el anexo)` y anótalo como "a confirmar".
8. **No reinterpretes el documento en silencio.** Si es ambiguo o choca con el código, elige la lectura más literal y apúntala en el archivo de decisiones de la tarea (p. ej. `docs/modo-dificil-decisiones.md`) como **"a confirmar"**. Si ya hay decisiones escritas, **mandan sobre cualquier plan**.
9. **No agregues mecánicas que nadie pidió**: castigos, daño, sonidos, teclas o pantallas extra. Ejemplo real: el documento decía "a los 60 s lo revisa" y un agente puso 50 de daño y expulsar al jugador. Eso es inventar diseño.
10. **El modo normal no cambia** cuando trabajas en el modo difícil, ni al revés. Cualquier diferencia de comportamiento pasa por `Run.rules()` (servidor) o `rules()` de `client/Mode` (cliente), o por un sistema dentro de `hard/`.

## C. Código

11. **Cero ciclos de imports.** `npm run build` (o `npm run compile`) y después `npm run check` debe decir "Sin ciclos" (sin `out/`, `check` falla). Nada de `common/` importa `game/` ni `lobby/`; `game/` y `lobby/` nunca se importan entre sí; la lógica del modo difícil (`src/game/server/hard/`, `src/game/client/hard/`) solo se importa desde `hard/` o desde `main.server.ts`/`main.client.ts`. Los textos de `src/game/shared/story/hard/` son datos y se pueden importar desde cualquier lado. Para avisar hacia "arriba" usa una `Signal` o un gancho que se asigna desde el sistema de arriba.
12. **Nada se ejecuta al importar.** Clase + singleton con `start()`, arrancado desde `main.server.ts` o `main.client.ts`.
13. **Todo sistema con estado de partida se limpia al reiniciar** con `Run.restarted` (el botón "Otra vez" del modo difícil reinicia en el mismo servidor). Revisa también `Run.looped` ("El bucle sigue") por si tu estado debe cambiar en la vuelta nueva.
14. **Servidor autoritativo.** Cada `onServer` valida tipo, rango y finitud de lo que manda el cliente (`typeIs`, `math.abs(x) < límite`, `x === x` para NaN). El cliente solo manda intenciones.
15. **Atributos replicados de `Workspace`, `Player` y `Character`** solo con `game/shared/WorldState.ts` (`readWorld`, `writeWorld`, `readPlayer`…), nunca con `GetAttribute`/`SetAttribute` sueltos. Quedan fuera el atributo `Rig` y los de modelos y herramientas. Hay casos viejos en `common/` (`Ground.ts`, `Avatar.ts`, `PlayerAnimation.ts`): no los copies.
16. **Dónde va cada cosa:**
    - **Textos:** en `story/` y `lobby/shared/Story.ts`. Excepciones que ya existen: `common/shared/Fragments.ts`, `CollectionCopy.ts` y los nombres de `Catalog.ts`.
    - **Modelos:** en `appearances/`. Excepciones: el avatar en `common/server/avatar/` y la Luna en `client/world/moon/`.
    - **Números:** los de diseño en `Config.ts`; el resto, constantes con nombre al principio del archivo.
    - **Colores y fuentes de la interfaz:** solo de `Theme.ts`.
17. **Sin símbolos de texto como iconos** (✦ ♥ ⌂ ✕ ▲ ✉ →…): usa `Ui.icon`. En textos, solo letras, números y la puntuación — – “ ” « » ¿ ¡ … • ·.
18. **Sol es una cosa**: nunca "él" ni "ella", y sin adjetivos con género.
19. **No agregues paquetes npm** ni herramientas nuevas sin preguntar.
20. **Funciones de menos de ~100 líneas**, nombres que digan qué hacen y nada de abstracciones ingeniosas. Imita el estilo del archivo que tocas.
21. **Audio:** no edites `SoundAtlas.ts` a mano y no toques los IDs de `Sounds.ts`. Antes de crear un sonido, lee las reglas de moderación (`assets/audio/README.md`).

## D. Trampas de roblox-ts que ya nos mordieron

22. **`array.sort` recibe un booleano "¿va `a` antes que `b`?"**, no un número. Para ordenar de mayor a menor: `sort((a, b) => a.value > b.value)`. Escribir `b.value > a.value` ordena de **menor** a mayor (bug real del mapa de calor).
23. **Contadores que decaen con `math.floor`** (`math.floor(n * 0.85)`) bajan 1 a 0 y nunca llegan a un umbral de "3.ª vez". Si el documento cuenta usos **en la partida**, guarda un contador aparte que no decaiga.
24. **Un `Map` por categoría solo guarda uno por clave.** Si puede haber dos aprendizajes, zonas o escondites del mismo tipo, usa una lista o una clave compuesta.
25. **Asignar a `_G`** necesita un cast: `(_G as unknown as { miFn?: (x: string) => void }).miFn = ...`, y solo dentro de `RunService.IsStudio()`.
26. **En una interfaz, las funciones se declaran como propiedades** (`dayLength: (day: number) => number`), no como métodos, si se van a asignar desde un objeto literal.
27. **Revisa `git status` antes de terminar.** `npm run format` ya no toca los `.md` (están excluidos en `biome.json`), pero si aparece modificado un archivo que no tocaste a propósito, mira su `git diff` y restáuralo con `git restore <archivo>`.

## E. Honestidad al terminar

28. **No marques una tarea o rebanada como hecha (`[x]`)** sin `npm run build` y luego `npm run check` en verde **en tu worktree**, corridos por ti en ese momento.
29. **Una función que nadie llama no es una función hecha.** Antes de decir "implementé X", busca con grep que su llamador existe y que el camino completo se ejecuta (evento → sistema → efecto). Ejemplo real: `waitsUnderHigh()` existía, pero nada la usaba.
30. **Di qué no probaste.** Casi nada se prueba fuera de Studio: escribe "compila; no probado en Studio" en vez de "funciona".
31. **No digas "verificado" si no lo verificaste.** Si aplicaste correcciones de una revisión sin comprobarlas contra el código, dilo así.
32. **Deja rastro para el siguiente agente.** En tareas largas, actualiza la bitácora (`docs/<tarea>-progreso.md`) al cerrar cada paso: qué hiciste, qué archivos, qué queda pendiente y cómo probarlo.

## F. Mapas 3D de la nueva dirección

33. **Conserva la ruta acordada.** En [el capítulo 1](mapas/capitulo-1/README.md) la casa rosa orienta desde lejos. La izquierda permanece cerrada, la abertura está a la derecha y la ciudad se descubre desde arriba. Cualquier cambio de final, amenaza, recompensa o acceso necesita una petición de diseño.
34. **Conserva la fuente editable.** Mantén las colecciones compartidas, las instancias, las cámaras y la escala en metros. Empaqueta los recursos o usa rutas relativas al archivo en su tramo. Los `.blend`, `.vdb` y `.png` se guardan con Git LFS. Excluye versiones de seguridad, cachés y renders de ensayo.
35. **Comprueba lo que ve quien camina.** Usa la skill `validar-mapa-blender`, abre el archivo guardado, revisa las vistas afectadas en Cycles y prueba el paso a ambos lados del cambio. Mantén la reproducción sin ejecución automática de Python. Distingue en la entrega las pruebas de Blender de las de Roblox.
