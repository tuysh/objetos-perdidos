---
name: lunarc-modeling
description: Preparar modelos originales de Blender para Roblox Studio. Usar al revisar mallas, UV, escala, materiales, pivotes y exportaciones FBX o GLB en Linux.
---

# De Blender a Studio

1. Aclara el uso del modelo, las dimensiones objetivo en studs, el punto de apoyo, las piezas móviles y qué debe tener colisión. Conserva el original editable y trabaja con archivos de confianza. Evita sobreescribir el trabajo del artista.
2. Cuenta los triángulos por malla después de los modificadores y también en la escena. Para una malla general toma 20 000 como límite. Los avatares y accesorios tienen requisitos adicionales. Busca geometría degenerada, normales invertidas, escalas negativas, texturas ausentes y falta de UV. Prioriza una silueta clara y un solo material por malla.
3. Revisa de frente, desde arriba y a escala de juego. Coloca el origen donde tenga sentido rotar o encajar cada pieza. Comprueba unidades y orientación con una referencia de tamaño conocido. No apliques escalas, uniones, simplificación o cambios de rig sin revisar sus efectos en la copia.
4. Exporta a un archivo nuevo. Usa GLB para empaquetar geometría y texturas compatibles o FBX si lo exige el flujo del equipo. Reimporta el archivo final y compara medidas, mallas y recuentos. Distingue el resultado de esas comprobaciones de la aceptación final del importador de Studio.
5. Entrega la ruta del modelo editable, la exportación, una vista previa y los avisos concretos. Para llevarlo a Studio propone el importador 3D. Si el usuario prefiere Open Cloud, verifica el propietario y la sesión, aplica los permisos de Studio y solicita autorización específica antes de crear un recurso permanente.

## Comandos locales

- Comprueba `lunarc model doctor`. Si el usuario quiere un punto de partida, `lunarc model new Faro.blend --template lighthouse` genera un modelo editable. También puedes elegir `bridge` o `crate`.
- Para distinguir un problema del modelo de uno del importador, prueba `lunarc model new Patron.blend --template calibration` y `lunarc model map Patron.blend -o Control --compare`. En Studio revisa el cubo de un stud, las tres ranuras y la primera cúpula frente al relieve simulado de la segunda.
- Revisa `lunarc model check MODELO --json`. Identifica por nombre las mallas con problemas. Usa `--collection NOMBRE` si hay varias colecciones. Para un presupuesto menor usa `--max-triangles N` tanto en la revisión como en la exportación.
- Crea una imagen con `lunarc model preview MODELO -o Vista.png --view iso` y comprueba la orientación con `front`, `side` o `top`. La imagen es una vista local del fotograma actual.
- Para mallas estáticas usa `lunarc model export MODELO -o Modelo.glb --strict --json`. Lee `issues` y `reimport`. Si se detecta un esqueleto, animación o formas clave, conserva el original y usa el exportador adecuado de Blender.
- Para revisar varias piezas sin Blender, genera `lunarc model view Modelo.glb Otro.glb -o Taller.html`. Elige metros o studs. Revisa **Albedo** y recupera imágenes por pieza en **Materiales**. El HTML contiene la geometría y las texturas incorporadas. Evita compartirlo sin autorización.
- Con materiales procedurales prueba `lunarc model map Modelo.blend -o Entrega --bake 1024 --compare` y consulta `lunarc-blender-map`. Como ejercicio puedes añadir `--textured` a cualquiera de las plantillas de `model new`.
- Usa `lunarc mcp upload Modelo.glb` para revisar tamaño y huella sin conexión. `--check` consulta las ventanas y los permisos. La lista `upload_directories` vacía por sí sola no indica denegación. Nunca uses `--apply` como diagnóstico.

[Especificaciones de mallas](https://create.roblox.com/docs/art/modeling/specifications) · [Importador 3D](https://create.roblox.com/docs/art/modeling/3d-importer)
