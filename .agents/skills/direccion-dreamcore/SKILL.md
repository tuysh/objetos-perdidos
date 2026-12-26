---
name: direccion-dreamcore
description: Retoma la nueva dirección de Objetos Perdidos y diseña recorridos dreamcore en primera persona. Úsala para una nueva zona, una referencia visual, el ritmo del capítulo, la casa rosa, la presencia censurada o la revelación de la ciudad.
---

# Diseñar la experiencia desde la mirada del jugador

Empieza aquí para trabajar en la versión 3D de *Objetos Perdidos*. La [guía del capítulo](../../../mapas/capitulo-1/README.md) contiene las cámaras y el [plano](../../../mapas/capitulo-1/02-el-otro-lado/Recorrido.svg) sitúa la casa, la valla rota y la cornisa.

## Ubica el encargo

1. Lee `RULES.md` §F, `docs/direccion-dreamcore-decisiones.md` y `mapas/capitulo-1/README.md`. Para continuar un trabajo abierto, mira también la bitácora de la rama.
2. Identifica el tramo y el punto de vista. «Al pie del muro» corresponde a *Cinco minutos más*. «Arriba de la escalera» corresponde a *El otro lado*. Para el capítulo que ya corre en Roblox usa `docs/mundo-de-los-suenos.md`.
3. Consulta los PNG en `Vistas/` y el fotograma inmediatamente anterior y posterior en Blender. Separa la intención pedida de los detalles accidentales de una referencia. Una frase superpuesta en una foto de ejemplo no autoriza añadir diálogo, HUD o una misión.

## Diseña tres momentos

Antes de detallar, escribe una línea para cada momento. Este ejemplo corresponde al desvío.

| Momento | Qué debe percibirse | Qué permanece oculto | Prueba en el tramo 2 |
|---|---|---|---|
| Antes | La casa y un rectángulo lejano entre las dos cercas | La ciudad | Escena 02, fotograma 1225 |
| Decisión | Tablas partidas, talones y punteras que giran a la derecha | La escala del desvío | 1528 y 1621 |
| Después | Un espacio abierto y el rastro que sube | La boca del pozo hasta superar la loma | 2329, 5521 y 5785 |

Para otra zona cambia los tres momentos según el encargo. Comprueba qué guía la mirada al avanzar, mirar de lado y volver atrás. Si una silueta nueva compite con la pista, cambia primero su posición, contraste o distancia. Conserva el silencio visual del campo.

## Comprueba la continuidad

- Compara la textura, el ancho y el sentido de la escalera a ambos lados del cambio de archivo. La altura cero de la pradera corresponde al último peldaño.
- Mantén la distancia física. Usa las vallas y las casas repetidas como referencias humanas de escala. Acercar la casa o enseñar el pozo en la primera loma elimina la sorpresa.
- El rectángulo tiene bordes limpios y aparece a distancia. Evita añadir anatomía visible, mensajes o comportamiento de persecución.
- Para historia y voz consulta `docs/lore.md`. Distingue el disco solar de la cosa llamada Sol.

Si hace falta modelar, continúa con [`$modelar-escenarios-blender`](../modelar-escenarios-blender/SKILL.md). Al cerrar usa [`$validar-mapa-blender`](../validar-mapa-blender/SKILL.md) y deja el tramo, la escena, los fotogramas comparados y cualquier decisión pendiente en la bitácora.
