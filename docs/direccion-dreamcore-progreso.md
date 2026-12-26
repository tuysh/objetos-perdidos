# Capítulo 1 en Blender · Bitácora de la primera entrega

Referencia en Git · `direccion-dreamcore-v1` · Rama de trabajo `feat/direccion-dreamcore`.

## [x] Reunir los dos tramos

- [Mapa y vistas](../mapas/capitulo-1/README.md). Se conservan seis escenas de *Cinco minutos más* y tres de *El otro lado*. El primer archivo abre en el dormitorio, con una foto de esa cámara en el álbum y una guía de transición en el texto interno.
- Se recuperaron las dos fuentes, 17 volúmenes y 27 vistas desde el índice de Git en otra carpeta. Blender 4.3.2 leyó allí las rejillas de vapor y los recursos empaquetados. Se comprobó el movimiento de las nubes en las escenas 02, 03 y 06 del tramo 1.
- El [plano del tramo final](../mapas/capitulo-1/02-el-otro-lado/Recorrido.svg) representa el relieve, el carril, el barrio, el desvío y el perfil hasta el mirador. El pozo está fuera del plano, al este.

## [x] Dejar reglas y recetas de trabajo

- `RULES.md` §F y `AGENTS.md` §§2, 5 y 8 delimitan el trabajo de Blender y de Roblox. Las [decisiones](direccion-dreamcore-decisiones.md) separan los hitos del capítulo de las medidas de esta edición.
- En la rama actual, Codex lee [`$direccion-dreamcore`](../.agents/skills/direccion-dreamcore/SKILL.md), [`$modelar-escenarios-blender`](../.agents/skills/modelar-escenarios-blender/SKILL.md) y [`$validar-mapa-blender`](../.agents/skills/validar-mapa-blender/SKILL.md) directamente desde `.agents/skills/`. Grok usa el enlace a esa misma carpeta.

## [x] Comprobar el recorrido

- [Prueba de Blender](../tools/blender-capitulo.py) con `--pasos`. Se comprobaron los apoyos del terreno y las vallas, el paso por la abertura, las ocho paradas, la trayectoria programada desde la salida a la pradera y la posición final. La copia de `Caminar.py` coincide con el texto interno.
- Se revisaron renders de Cycles del dormitorio, el muro, la abertura, la aparición entre los fotogramas 1027 y 1028 y la vista final en 5977. Las imágenes rápidas de prueba se excluyen de Git.
- `npm run format` y `npm test` pasaron con Rojo y Lune 0.11.2. Ambos places compilaron y el análisis de 395 módulos terminó sin ciclos. La nueva dirección se entrega como escenarios de Blender. No se probó en Roblox Studio.

## Cómo retomar

1. Comprueba la rama y las ediciones locales con `git worktree list` y `git status --short`. Lee la [guía del mapa](../mapas/capitulo-1/README.md) y las decisiones antes de abrir el tramo afectado.
2. Para revisar el enlace entre archivos, usa las fotos 38 y 41 del primer tramo y la 01 del segundo. Cada archivo tiene su propio origen. El cambio se hace manualmente.
3. Desde la raíz, ejecuta `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py -- --pasos`. Después compara en Cycles las vistas afectadas. Para el paseo interactivo revisa el texto y ejecútalo a mano en la pestaña **Explorar**.
4. Si se solicita la adaptación a Roblox, empieza por el apartado de decisiones abiertas. La escena de Blender, el paseo de cámara y la experiencia conectada por Rojo se prueban por separado.
