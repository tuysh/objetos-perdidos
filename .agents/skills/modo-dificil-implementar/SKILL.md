---
name: modo-dificil-implementar
description: Retoma, revisa o implementa una etapa del modo difícil de Objetos Perdidos. Úsala para consultar las rebanadas de modo-dificil-plan.json, contrastar las decisiones, corregir regresiones o continuar una etapa incompleta del modo difícil de Roblox.
---

# Modo difícil por etapas

Trabaja en el worktree de la tarea según `AGENTS.md` §1. Desde su raíz, consulta el [plan](../../../docs/modo-dificil-plan.json) y la [bitácora](../../../docs/modo-dificil-progreso.md). El [lector local](scripts/modo-dificil-implementar.js) admite el identificador de una etapa. Sin argumentos muestra la lista y el estado registrado. Ambos usos son de solo lectura.

```bash
node .agents/skills/modo-dificil-implementar/scripts/modo-dificil-implementar.js
node .agents/skills/modo-dificil-implementar/scripts/modo-dificil-implementar.js heatmap-learning
```

## Elegir la etapa

1. Localiza el identificador pedido en `plan.slices` y lee `depends_on`, `doc_sections`, `acceptance` y `studio_test`. Si la petición es retomar el trabajo, comprueba el primer paso pendiente. Si ya están todos marcados, informa del estado y céntrate en la revisión o cambio solicitado.
2. Contrasta [el diseño](../../../docs/modo-dificil.md), [las decisiones](../../../docs/modo-dificil-decisiones.md), `plan.principles`, `plan.mode_flag` y las observaciones de `critics`. Las decisiones prevalecen sobre el plan. Verifica las rutas y funciones reales antes de usar ejemplos del plan.
3. Inspecciona `git status --short`, el diff y las dependencias. Si la implementación ya existe, pasa a verificarla. Procesa en orden las etapas encargadas, una por vez.

## Implementar

- Limita el cambio al alcance pedido. Completa solo las dependencias imprescindibles que falten y documenta cualquier desviación.
- Conserva el comportamiento normal. Sigue la separación por modo de `AGENTS.md` §4 y `RULES.md` §§B–D. Usa `Config.HardMode`, los accesos a `Rules`, `story/hard/` y los módulos de apariencia correspondientes.
- Ejecuta `npm run format`, `npm run build` y `npm run check`. Revisa los cambios del formateador.

## Verificar y corregir

Aplica [revisar-cambios](../revisar-cambios/SKILL.md) al diff y los archivos nuevos. Contrasta cada criterio de aceptación, los límites de imports, las validaciones de red, la limpieza al reiniciar y las pruebas del modo normal. Si solo se solicitó una auditoría, entrega los hallazgos sin editar.

Registra el resultado de compilación y de ciclos. Por cada problema comprobado incluye gravedad, archivo y línea, efecto y corrección. Distingue los bloqueos y errores importantes de los detalles menores. Vuelve al código para confirmar cada hallazgo antes de corregirlo. Repite las pruebas tras la corrección. Si tras dos rondas persiste un bloqueo, documenta el punto exacto antes de continuar con otra etapa.

## Cerrar o retomar

Marca la etapa solo después de pasar las pruebas y resolver los problemas importantes. Deja de dos a seis viñetas en la bitácora con los archivos, las decisiones, los pendientes y la prueba de Studio. Al retomar una etapa marcada, confirma el estado real antes de repetir trabajo. Informa en español de lo probado y de lo que falta. Esta receta no publica cambios por su cuenta.
