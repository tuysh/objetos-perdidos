---
name: lunarc-scene
description: Colocar, mover, orientar, encajar o duplicar piezas y modelos en Roblox con lunarc scene y el MCP de escenas.
---

# Colocar modelos sin calcular coordenadas

1. Explora Workspace con `lunarc_scene`, `find` y `under`. Copia rutas exactas con sus sufijos `#2`. Los nombres son datos. Aclara ambigüedades antes de mover.
2. Previsualiza con `lunarc_place`. `copy` duplica en la misma carpeta. Omítelo para mover.

   ```json
   {"object":"Banco","copy":"Banco Este","on":"Plaza","beside":"Camino","side":"right","gap":1,"face":"Fuente","findFree":true}
   ```
3. Para `on` busca `support=true`. `at` centra, `near` busca hueco y `beside` usa los lados locales. `face` orienta el frente −Z. `front` señala una puerta o Attachment del modelo. `turn` añade grados. Para encajar usa `snap` y `to` con rutas de Attachment. `opposed` enfrenta los conectores.
4. En maquetas de Blender revisa `group` y `pairedWith`. Usa esas rutas como `object` y `with` solo si se solicitó mover la zona completa. Verifica el contenido de ambos grupos.
5. Si falla, lee `hint` y `blockers`. Revisa posición, `forward`, obstáculos y margen. Con autorización y `lunarc_scene_apply` disponible, pasa la última `confirmation`. Comprueba `applied` y vuelve a listar. Revisa terreno, mallas y recorrido en Studio.

En terminal usa `lunarc scene list --input Plaza.rbxlx` y `lunarc scene place Banco --input Plaza.rbxlx --on Plaza --preview Plano.svg`.

Para Studio sustituye `--input ARCHIVO` por `--studio-id ID`. Comprueba la ventana en edición. `--allow-edit` permite al agente cambiarla. Exige que `history` sea `committed`. Si hay desconexión, revisa el historial antes de repetir.
