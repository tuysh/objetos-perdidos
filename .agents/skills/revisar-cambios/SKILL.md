---
name: revisar-cambios
description: Revisa tu propio diff antes de entregar o marcar un paso como hecho - bugs típicos de roblox-ts, funciones sin llamador, limpieza en Run.restarted, validación de remotes, capas de imports, modo normal intacto y fidelidad al documento de diseño. Úsala cuando digas "revisa mis cambios", "antes de entregar", "ya terminé la rebanada", "self-review", "¿está bien esto?" o antes de marcar [x] en una bitácora.
---

# Revisar tus propios cambios

Lee tu diff como si lo hubiera escrito otro agente en el que no confías. Ve en orden y anota cada problema con `archivo:línea` antes de corregir.

## 0. Qué cambió

```bash
BASE=$(git merge-base HEAD main 2>/dev/null || git merge-base HEAD origin/main)
git status --short                       # archivos nuevos (??) y modificados (M)
git diff "$BASE" --stat                  # tamaño por archivo (solo rastreados)
git ls-files --others --exclude-standard # archivos nuevos que git diff no muestra
git diff "$BASE" -- src/                 # el diff completo del código rastreado
```

Lee también los archivos nuevos completos (no salen en `git diff`). Si hay archivos modificados que no tocaste a propósito, mira su diff y restáuralos con `git restore <archivo>`.

## 1. Compila y sin ciclos

```bash
npm run build && npm run check   # check necesita out/, que crea build (o compile)
```

Ambos en verde. `check` debe decir "Sin ciclos de imports".

## 2. ¿Se ejecuta de verdad? (el error más común)

Por cada función, método, `Signal` o remote **nuevo**:
- `grep -rn "nombreFuncion" src` para encontrar **quién lo llama**. Si solo aparece su definición, no está hecho: o lo conectas o lo quitas.
- Sigue el camino completo: entrada (tecla, prompt, evento del ciclo) → servidor → efecto → lo que ve el jugador.
- Cada `start()` nuevo tiene que estar arrancado en `main.server.ts`, `main.client.ts`, `HardServer.ts` o `HardClient.ts`.

## 3. Reinicio y fugas

- Todo estado de partida (Maps, Sets, contadores, modelos en Workspace, `task.delay` pendientes) se limpia en `Run.restarted`.
- Las conexiones por jugador se desconectan en `PlayerRemoving` y las instancias por personaje se destruyen al morir o reaparecer.
- Los bucles `while` o `task.spawn` tienen una condición de salida o un "token" que los cancela.

## 4. Red y confianza

- Cada `onServer` valida con `typeIs`, rango (`math.abs(x) < N`) y NaN (`x === x`), y comprueba que el jugador puede hacer eso ahora (distancia, fase del día, dinero, enfriamiento).
- El cliente nunca decide dinero, daño, premios, posición del hijo ni récords.
- Los atributos replicados se escriben con `WorldState.ts`, nunca con `SetAttribute` suelto.

## 5. Capas (RULES.md §11)

```bash
# Lógica del modo difícil importada desde fuera de hard/ (los textos de story/hard/ sí se permiten):
grep -rnE "from '[^']*/hard/" src --include='*.ts' | grep -v "story/hard/" | grep -vE "^src/game/(server|client)/hard/|main\.(server|client)\.ts"
# common/ no importa game/ ni lobby/:
grep -rlE "from '(game|lobby)/" src/common --include='*.ts'
```

Las dos búsquedas deben salir vacías. Además, `npm run check` es quien encuentra los ciclos de verdad.

## 6. Trampas de roblox-ts (RULES.md §D)

- `sort((a, b) => ...)` devuelve **booleano: ¿va `a` antes?** De mayor a menor es `a.v > b.v`.
- Contadores con `math.floor(n * f)` que decaen no llegan nunca a un umbral pequeño.
- `Map<Categoria, X>` guarda **uno** por categoría: ¿puede haber dos?
- `os.clock()` sirve para duraciones y `os.time()`/`workspace.GetServerTimeNow()` para tiempos compartidos. No los mezcles.
- Índices de arrays: en TypeScript empiezan en 0 y roblox-ts los traduce. No sumes 1 a mano.

## 7. Fidelidad al diseño

- Cada número viene de `Config` (con el nombre del anexo) o del bloque `(no está en el anexo)`. No quedan números mágicos en la lógica.
- Abre la sección del documento que implementaste y compárala **renglón por renglón**: ¿hay algo que el documento pide y falta? ¿Hay algo que hiciste y el documento no pide (daño, sonidos, teclas extra)? Lo que falte va a la bitácora como pendiente; lo inventado se quita.
- Lo que contradiga el archivo de decisiones de la tarea se corrige.

## 8. El modo normal sigue igual

- En los archivos que no son de `hard/`, cada cambio de comportamiento está detrás de `Run.rules()`/`rules()` o de un gancho que solo conecta el modo difícil.
- Con el modo normal (sin `StudioMode`), el día 1, la tienda, las condiciones, el mazo y los finales hacen exactamente lo de antes.

## 9. Textos e interfaz

- Los textos nuevos están en `story/` y tratan a Sol como cosa. No hay símbolos de texto como iconos.
- Las UI nuevas usan `Theme` y `Ui`, llaman `Ui.waitForFonts()` si el texto crece solo y funcionan con mando (B cierra).

## Al terminar

Escribe en tu respuesta (y en la bitácora): qué revisaste, qué corregiste, qué queda pendiente y qué **no** se probó en Studio.
