---
name: lunarc-studio
description: Conectar Roblox Studio por MCP con Vinegar, TuxBlox o SSH y diagnosticar permisos de Open Cloud, incluidas listas upload_directories vacías al subir modelos.
---

# Elegir la sesión

1. Comprueba `lunarc mcp status`. Si el usuario quiere probar la conexión, `lunarc mcp test` descubre herramientas sin invocarlas. Usa `lunarc mcp setup` para cambiar de perfil solo a petición del usuario. Mantén privadas las rutas locales, los alias SSH y las credenciales.
2. Con el servidor de Studio, llama a `list_roblox_studios` antes de actuar. Confirma el lugar y el propietario, especialmente si hay varias ventanas o el propietario es un grupo. Usa el `studio_id` de la ventana elegida en las llamadas que lo exijan. Los permisos dependen del usuario y de la experiencia.
3. Consulta el esquema anunciado por el servidor. Si ofrece la herramienta `skill`, carga `rbx-permissions` y `rbx-open-cloud-usage` antes de usar Open Cloud. Para importar consulta `rbx-import-asset` si está disponible. Los permisos efectivos los aplica Studio.

# Revisar un archivo sin subirlo

Usa `lunarc mcp studios` y `lunarc mcp upload MODELO --check --studio-id ID` para consultar los permisos desde Lunarc. La vista local sin `--check` verifica cabecera, tamaño y huella SHA-256. Para revisar el envío añade `--owner user:ID` o `--owner group:ID`, `--studio-path RUTA` y `--json`. Conserva la ruta exacta en el equipo donde está Studio y la huella local. Evita enviar estas rutas a terceros.

# Si get_permissions devuelve upload_directories vacío

- Explica que `upload_directories: []` es una señal inconcluyente. No deduzcas por esa lista que falta permiso ni que está concedido. Respeta cualquier denegación explícita.
- Pide al usuario comprobar en la experiencia publicada activa `MCP Permissions → Local file access` y guardar con `Save`. Compara la ruta absoluta del archivo en **el equipo de Studio**, incluidas mayúsculas, prefijo y subcarpetas. Con Wine o Flatpak la ruta visible puede cambiar. Con SSH no se comparte el sistema de archivos. Nunca copies un archivo a una carpeta autorizada para eludir un permiso.
- Antes de una subida real muestra archivo, propietario, nombre del recurso y experiencia. Una solicitud real puede crear un recurso permanente. Solo con autorización explícita para esa subida concreta, intenta una vez `open_cloud_invoke` con `POST /assets/v1/assets`, `asset:read` y `asset:write`, los metadatos `request` y el archivo `fileContent` según el esquema de Studio. La lista vacía por sí sola no impide intentarlo. No uses una publicación como comprobación rutinaria.
- Si Studio indica `is not a file or inside a directory shared with the Assistant`, detente. Revisa la ruta, la experiencia y `Save`. Sugiere `Add files` para autorizar solo ese archivo, especialmente en una subcarpeta. No cambies permisos por tu cuenta.
- Si usas Lunarc para el envío autorizado, cambia `--check` por `--apply` y usa `--sha256 HUELLA` con la revisión aprobada. Elige una sola vía de envío. Si Lunarc ya intentó el POST, no vuelvas a intentarlo a través de otra herramienta MCP.
- Guarda el identificador de operación si existe y consulta su estado con `lunarc mcp operation ID --studio-id VENTANA`. Un tiempo de espera o un recibo pendiente no implica que haya fallado la creación. Comprueba si ya existe el recurso antes de contemplar otra subida. Nunca repitas automáticamente un POST.

[Permisos y Open Cloud](https://create.roblox.com/docs/studio/mcp-open-cloud) · [Caso del DevForum](https://devforum.roblox.com/t/studio-mcp-returns-empty-uploaddirectories-even-after-i-add-my-fbx-folders/5040645/2)
