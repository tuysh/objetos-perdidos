# Preparar un commit de Objetos Perdidos

Aplica esta guía cuando la petición autorice un commit. Sigue `RULES.md` §A y `AGENTS.md` §§1, 6 y 7. Se puede usar directamente o desde el agente de Codex `committer`.

## 1. Revisar la rama y el alcance

```bash
git worktree list
git status --short --branch
git diff --stat
git diff --cached --stat
git stash list
```

Trabaja en el worktree asignado. Si no hay cambios, informa de ello y termina. Si hay archivos de otra tarea en el índice, detente sin modificarlo. No cambies de rama ni apliques un stash.

## 2. Comprobar el estado

1. Revisa `git status` y `git ls-files -u`. Detente si hay una integración o rebase en curso, rutas sin resolver o conflictos.
2. Busca marcadores con `git grep -nI -E '^(<<<<<<<|>>>>>>>)( |$)' -- .`. La ausencia de coincidencias es el resultado esperado. Repite la comprobación en los archivos nuevos una vez preparados.
3. Ejecuta `npm run build` y después `npm run check` en este worktree antes del commit. El primer comando compila TypeScript y empaqueta ambos lugares. El segundo debe informar que no hay ciclos. Si el agente principal ya lo hizo sobre el mismo estado, revisa sus resultados.
4. Para cambios en los mapas, sigue [la validación de Blender](../../validar-mapa-blender/SKILL.md). Ante un fallo, informa del comando y del primer error. El agente de commits deja la corrección al responsable de la tarea.

## 3. Preparar los cambios

- Usa `git add -- <rutas de la tarea>`. Revisa `git diff --cached --name-status`, `git diff --cached --check` y `git diff --cached`.
- Excluye credenciales, archivos `.env`, compilados, copias de Blender, `*.rbxlx`, `*.rbxl`, `sourcemap.json` y cachés.
- Los audios, imágenes y modelos binarios siguen `.gitattributes`. Comprueba `git lfs status` cuando corresponda.

## 4. Escribir y comprobar el commit

Mira `git log --format=%s -10`. Escribe el asunto en español, en minúsculas y de unas 70 letras como máximo. Elige `feat`, `fix`, `refactor`, `docs` o `chore`. Si hace falta un cuerpo, separa el asunto con una línea en blanco y usa viñetas breves. Atribuye únicamente contribuciones reales.

```bash
git commit -F - <<'MENSAJE'
tipo: descripción corta

- detalle del cambio
MENSAJE
git log --oneline -1
git status --short --branch
```

Conserva los hooks y el historial. Evita cambiar commits existentes, forzar operaciones o publicar desde este rol. Informa en español del hash, el asunto, el número de archivos incluidos y cualquier cambio pendiente.
