# GEMINI.md

Las instrucciones son las mismas para todos los agentes. Están en `AGENTS.md` (cómo se trabaja), `RULES.md` (restricciones duras) y `docs/como-pensar.md` (criterio). Se importan abajo. Edita esos archivos, no este.

@RULES.md
@AGENTS.md
@docs/como-pensar.md

## Notas solo para Gemini

- **Skills:** las recetas paso a paso están en `.claude/skills/<nombre>/SKILL.md` (también enlazadas en `.agents/skills`). Antes de empezar, lee la que corresponda a tu tarea (tabla en AGENTS.md §8).
- **Sin orquestador:** Claude Code usaba flujos con un agente que implementa y otro que revisa. Tú lo haces a mano, con el protocolo de AGENTS.md §9: implementar, compilar, **revisar tu propio diff contra el documento y RULES.md**, corregir y anotar en la bitácora.
- **Nunca digas "verificado por subagentes"** si no hubo una revisión real e independiente. Di exactamente qué corriste.
- **No continúes de memoria** el trabajo de otro agente: lee primero su bitácora y el estado real (`git status`, `git diff main --stat`, `npm run build`).
