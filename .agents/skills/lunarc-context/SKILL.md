---
name: lunarc-context
description: Ahorrar tokens al explorar un proyecto de Roblox o leer informes largos. Usar para limitar contexto, reducir logs de pruebas o preparar un traspaso breve y verificable.
---

# Leer primero el resultado mínimo

1. Mantén a la vista la petición y las instrucciones del proyecto. Empieza por `lunarc context` o selecciona `--place MAPA`. Usa `lunarc why RUTA` solo para la fuente relevante. Consulta el catálogo con `lunarc skills search "TEMA"` y abre una guía con `show` cuando haga falta.
2. Si ya existe un informe, ejecuta `lunarc context --from informe.json --max-bytes 900`. Si necesitas generarlo en un proyecto de confianza, usa en Bash `set -o pipefail` y `lunarc verify --json | lunarc context --from -`. Para investigar después, guarda el JSON original en un archivo temporal privado y comprueba el estado de ambos comandos. Nunca sustituyas un informe existente.
3. Lee solo el paso o prueba fallida en el original. Si `omitted` es positivo o faltan datos necesarios, amplía el límite o consulta ese registro. El resumen omite las salidas crudas y no sustituye al informe. Revisa nombres y rutas antes de compartirlo.
4. Devuelve el objetivo, el cambio, una evidencia verificable y lo pendiente. Evita pegar el historial de la terminal, listas de éxitos o código ya visible. No descartes errores para acortar una respuesta.

Los límites se expresan en bytes UTF-8. Para informar del ahorro de tokens mide entrada y salida con el mismo tokenizador e indica si incluiste esta guía en el coste.
