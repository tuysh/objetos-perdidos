---
name: retomar-trabajo
description: Continúa una tarea larga que dejó a medias otro agente (Claude, Gemini, Codex) o una sesión que se cortó por límite de uso o conexión - encuentra su worktree y bitácora, comprueba el estado real, desconfía de los resúmenes y sigue con el siguiente paso. Úsala cuando digas "continúa", "sigue con lo que dejó Gemini/Claude", "se cortó la sesión", "retoma el modo difícil", "¿en qué íbamos?" o "termina lo que falta".
---

# Retomar el trabajo de otro agente

## 1. Encontrar dónde va

```bash
git worktree list
git status --short --branch
```

- Trabaja **en el worktree de esa tarea** y en su rama. Revisa las bitácoras con `find docs -maxdepth 1 -name '*-progreso.md'` desde la raíz de ese worktree. No crees otro ni cambies de rama (RULES.md §A3).
- Si no hay `node_modules`, corre `npm ci` en ese worktree.

## 2. Leer en este orden

1. `docs/<tarea>-progreso.md`: los pasos marcados, sus viñetas y la sección "Cómo retomar".
2. `docs/<tarea>-decisiones.md`: lo que ya se decidió. **Manda sobre el plan.**
3. El paso que sigue en el plan (`docs/<tarea>-plan.json` o `.md`).
4. El documento de diseño, en las secciones de ese paso.

## 3. Comprobar el estado real (no el que dice el resumen)

```bash
git status --short
BASE=$(git merge-base HEAD main 2>/dev/null || git merge-base HEAD origin/main)
git diff "$BASE" --stat
git ls-files --others --exclude-standard   # archivos nuevos sin commit
npm run build && npm run check
```

- Si no compila, **arreglar eso es el primer paso**, antes de seguir.
- Si un paso está marcado `[x]`, pero nadie lo revisó (la bitácora lo dice, o lo hizo un agente sin revisión independiente), revísalo con la skill `revisar-cambios` antes de construir encima.
- Los resúmenes de otros agentes exageran ("verificado", "completo"). Comprueba las afirmaciones clave con grep: ¿existe el archivo? ¿Alguien llama esa función? ¿Coincide el número con `Config`?
- Si hay cambios sin terminar del paso en curso, léelos y complétalos; no los borres.

## 4. Seguir

Usa el protocolo por paso de AGENTS.md §9: implementar un paso, compilar, revisar el diff, corregir y marcar `[x]` con sus viñetas. Un paso a la vez: si te cortan a la mitad, el siguiente agente tiene que poder entender dónde quedaste.

## 5. Antes de irte (o si sientes que se acaba el uso)

- Actualiza la bitácora **ahora**, no al final: qué hiciste, qué quedó a medias (archivo y función) y qué sigue.
- Si dejas algo que no compila, dilo en la bitácora con el error exacto.
- No commitees salvo que el usuario lo pida.

## Tareas largas conocidas

- **Capítulo 1 en Blender.** Consulta [la bitácora del mapa](../../../docs/direccion-dreamcore-progreso.md) y [`$direccion-dreamcore`](../direccion-dreamcore/SKILL.md).
- **Modo difícil.** [`$modo-dificil-implementar`](../modo-dificil-implementar/SKILL.md) cruza la [bitácora](../../../docs/modo-dificil-progreso.md) con las etapas del plan y las decisiones de diseño.
