---
name: lunarc-assets
description: Revisar y sincronizar imágenes, sonidos y modelos de Roblox por contenido. Usar para generar referencias tipadas, interpretar cuotas o recuperar subidas pendientes de Open Cloud.
---

# Mantener los recursos del juego

1. Desde el juego revisa `[assets]` en `lunarc.toml`. Comprueba el propietario, la carpeta y el destino del módulo. Si falta el ID, pide el ID de usuario o grupo. Nunca pidas la clave por chat ni la escribas en el juego.
2. Empieza sin credenciales con `lunarc assets --json | lunarc context --from -`. Comprueba `--check` para detectar cambios. Lee el plan completo localmente antes de enviar. Revisa las rutas, archivos omitidos, duplicados, nombre público, permisos y cuotas. Evita enviar archivos privados o con licencias pendientes.
3. Presenta el plan y espera autorización para ese propietario, contenidos y número de subidas. Solo entonces usa `lunarc assets --apply --confirm HUELLA_DEL_PLAN --max-uploads N --wait 15 --json` con las credenciales del proceso. Una huella de archivo no sirve para aprobar el plan. Con cero subidas puedes regenerar el módulo o consultar operaciones.
4. Si queda `pending`, prepara `lunarc assets --pending-only --json`. Requiere su propia confirmación para consultar y actualizar solo el inventario. Ante `blocked` o `unconfirmed`, comprueba Creator Dashboard y los recibos. Nunca borres el inventario, repitas una escritura ni uses `--resolve` por tu cuenta.
5. Tras `synced`, comprueba `lunarc assets --check` y `lunarc verify` en el proyecto de confianza. Revisa juntos el módulo y `lunarc.assets.lock.json` en Git. Prueba en Studio la moderación y permisos. Un ID de modelo identifica un paquete, no la malla individual. Para comprobar materiales o formas, usa `lunarc-blender-map`.
