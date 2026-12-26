# GEMINI.md

Las instrucciones son las mismas para todos los agentes. Están en `AGENTS.md` (cómo se trabaja), `RULES.md` (restricciones duras) y `docs/como-pensar.md` (criterio). Se importan abajo. Edita esos archivos, no este.

@RULES.md
@AGENTS.md
@docs/como-pensar.md

## Notas solo para Gemini

- **Skills.** Lee la guía que corresponda en [`.agents/skills/`](.agents/skills/). Consulta la tabla de `AGENTS.md` §8.
- **Revisión.** Aplica el protocolo de `AGENTS.md` §9. Para el modo difícil, sigue [la guía por etapas](.agents/skills/modo-dificil-implementar/SKILL.md).
- **Nunca digas "verificado por subagentes"** si no hubo una revisión real e independiente. Di exactamente qué corriste.
- Para retomar el trabajo de otro agente, lee su bitácora y comprueba el estado real según [retomar-trabajo](.agents/skills/retomar-trabajo/SKILL.md).
