# Montaje, colisiones y prueba de juego

- Antes de transferir la carpeta ejecuta `lunarc model verify Entrega`. Guarda la huella de `map.json` aparte. En destino puedes repetir con `--sha256 HUELLA`. Una conexión MCP remota no copia los GLB.
- Importa en un lugar de prueba con `File → Import`. Elige metros en `Scale Unit`, activa `Add to Workspace`, `Insert Using Scene Position`, `Set Pivot to Scene Origin` y `Anchored`. Desactiva `Merge Meshes` y `Upload to Roblox`. Conserva los identificadores de piezas y modelos.
- Revisa la selección con el `Comprobar.luau` de tu entrega de confianza o guarda una copia local. Desde Linux usa `lunarc model verify Entrega --input Copia.rbxlx`. Añade `--root Mundo` para limitar la búsqueda a un único modelo o `--zone Z002` para revisar solo una zona. Si todas las piezas comparten un cambio, revisa unidades y origen antes de moverlas una por una.
- Añade `--check-textures` con una entrega de v0.17.0 o posterior. Si faltan referencias o cambia el modo alfa, consulta [materiales](materiales.md). El verificador no descarga las imágenes de Roblox ni garantiza que los permisos, la imagen y el muestreo sean correctos.
- En Blender, vacíos Cube llamados `COL_Suelo` y `SPAWN_Inicio` definen cajas sólidas y apariciones. En Studio coloca el modelo `Colisiones` una vez con las coordenadas originales. Añade `--scope all` a la comprobación del lugar. `--scope markers` sirve para probar `Colisiones.rbxmx` por separado.
- Evita superficies de colisión dobles. Verifica puertas, escalones y uniones con el avatar más alto y el más pequeño. Haz la ruta de ida y vuelta y reaparece. Si hay streaming, vuelve desde lejos con dos clientes.

## Patrón de calibración

Si el GLB parece correcto y Studio lo muestra distinto, aísla el importador. Con Lunarc v0.20.0 o posterior prueba `lunarc model new Patron.blend --template calibration` y `lunarc model map Patron.blend -o Control --compare --strict`. Importa `Control/Mapa.glb` en una copia sin subirlo. En **Planta** coloca la regla abajo.

- El conjunto mide 8 × 2 × 4 studs (X, Y, Z). El cubo mide 1 por lado y los centros de los postes distan 6. Una escala común incorrecta apunta a unidades.
- La punta roja va hacia los postes y la flecha X hacia la rejilla. Si solo gira el dibujo, revisa las UV. Las tres ranuras dejan ver la placa dorada. Si se tapan, revisa el alfa y `Transparency`.
- Con luz lateral, la primera cúpula es geometría. La segunda simula el mismo relieve. Si parece hundida, comprueba el canal verde de las normales. La tercera es mate y la cuarta metálica.

Si falla el patrón, revisa esa propiedad del importador o de la superficie antes de editar el mapa. Si pasa, aísla la primera pieza que falla con `--compare-mesh`.

## Contrastar con Studio

Abre `Comparar.html` de una entrega de confianza. Elige un ángulo. Con **Encuadrar en Studio** puedes consultar un comando opcional para la [cámara ortográfica](https://create.roblox.com/docs/workspace/camera). Úsalo solo si la beta está disponible y autorizada en una copia en modo edición. Lee el código y guarda la primera orden de restauración de **Output** antes de cambiar de vista. Si usas perspectiva, aproxima el ángulo a mano.

Captura el área 3D sin paneles. En **Añadir captura de Studio**, elige el PNG o JPEG local. En **Superponer** ajusta el tamaño y la posición usando dos hitos. Alterna **Blender** y **GLB**. Si el defecto solo aparece frente a Studio, revisa importación, tintes, calidad y permisos antes de retocar la malla. Con una comparación por pieza oculta en la copia lo que tape la referencia. Restaura la cámara al terminar.

La captura se descarta al cerrar la pestaña. Las métricas numéricas pertenecen a Blender y su reimportación. La captura se revisa a simple vista.

El verificador local lee posiciones, tamaños y propiedades de los objetos guardados. Solo en Studio puedes comprobar la presentación final de los recursos, las colisiones durante el movimiento y la experiencia completa. Una subida con MCP no coloca piezas en Workspace.

[Importador](https://create.roblox.com/docs/studio/importer) · [Streaming](https://create.roblox.com/docs/workspace/streaming)
