# Cuando una textura desaparece o cambia

Aísla la colección más pequeña que reproduce el problema. Comprueba el mismo detalle en Blender, el GLB reimportado y Studio. Guarda una copia antes de editar los materiales.

1. **Blanco o magenta.** Revisa `File → External Data → Report Missing Files`. Reenlaza los originales y empaquétalos. Comprueba que `Image Texture` alimenta el color base del `Principled BSDF` conectado a la salida activa. Un archivo presente puede estar desconectado.
2. **Dibujo o rugosidad perdidos.** Con `MAP_BAKE_REQUIRED` prueba `lunarc model map Mundo.blend --collection Puerto --bake 1024 --compare -o Prueba`. El horneado crea otra UV, reúne los materiales compatibles y transforma los nodos en imágenes. Empieza con una zona. Revisa las costuras a corta distancia. Sube a 2048 si falta resolución o divide la pieza si el atlas pierde detalle. Si utilizas materiales con transmisión, volumen o desplazamiento, prepara una alternativa explícita en Blender.
3. **Relieve invertido o metal incorrecto.** Usa sRGB para color y Non-Color para datos. Conecta normales OpenGL de espacio tangente mediante `Normal Map`. En el glTF, la rugosidad ocupa el verde y el metal el azul. Si reasignas esos mapas en Studio necesitas imágenes de grises separadas. No uses la imagen combinada completa en ambas propiedades.
4. **Recortes opacos.** Conecta el alfa y revisa `SurfaceAppearance.AlphaMode`. Para ver a través de una hoja o rejilla usa `Transparency`. `Overlay` revela el color de la pieza. `Opaque` ignora el alfa. Contrasta los bordes sobre fondo claro y oscuro. Prueba con calidad gráfica alta y baja.

**Color o emisión más oscuros.** Si Blender ya se ve bien, conserva el espacio de color de origen. Comprueba `model map --dry-run`. Con **Conversión a sRGB** se recodifica la copia de color o emisión lineal y se mantienen las UV, el alfa y los datos. Evita aplicar otra corrección gamma. Revisa los bordes con `--compare-mesh` y el color sin luces en **Albedo**.

Con `MAP_SHADER` comprueba también el nombre de la UV que piden los nodos y cuál está activa para render. Revisa los grupos y las salidas de Cycles y Eevee. En una copia unifica la salida para todos los motores. Para UDIM, vídeo o secuencias prepara imágenes fijas por canal. Una UV de destino nueva no puede reconstruir la ubicación original de un dibujo.

El horneado conserva el color y el índice de cada objeto. Si usas **Object Info → Random**, fija el valor por pieza antes de duplicarla. Para entradas que dependen de la cámara, el rayo o atributos del objeto prepara una imagen fija o un canal compatible.

Con `MAP_TEXTURE` o `MAP_ALPHA`, localiza la pieza en `Vista.html`. En **Albedo** examina el color sin iluminación de prueba. En **Materiales** busca su identificador y descarga solo las imágenes que necesites. El visor separa `RoughnessMap` y `MetalnessMap` y conserva los archivos originales de color y normales. Comprueba el tinte, la intensidad y los permisos en Studio. Una imagen RGB emisiva requiere preparar una máscara para `EmissiveMaskContent`.

Si aparece `MAP_CHANNEL` identifica la pieza y el canal de la incidencia. Verifica resolución, empaquetado y conexiones antes de repetir. Una comparación correcta de los datos exportados no garantiza el mismo muestreo, compresión o iluminación en Roblox.

En `Comparar.html` usa **Ampliar el detalle**. Revisa el cuadrado de 48 × 48 píxeles con mayor diferencia en cada vista. Las medias globales pueden ocultar una textura pequeña. Si el proyecto fija límites, compruébalos sin renderizar otra vez. Por ejemplo, `lunarc model verify Entrega --max-color-error 2 --max-opacity-error 0.5 --max-detail-error 5`. Son porcentajes de diferencia, no una nota de fidelidad. Solo cubren las vistas de Blender de la selección o pieza comparada. Guarda capturas equivalentes de Studio.

[Texturas de Roblox](https://create.roblox.com/docs/art/modeling/texture-specifications) · [PBR](https://create.roblox.com/docs/art/modeling/surface-appearance) · [glTF en Blender](https://docs.blender.org/manual/en/5.2/addons/scene_gltf2.html)
