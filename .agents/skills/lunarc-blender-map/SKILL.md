---
name: lunarc-blender-map
description: Pasar mapas de Blender a Roblox Studio. Diagnosticar texturas perdidas, materiales, forma, escala, colisiones y zonas desplazadas.
---

# De Blender a Studio

1. Usa una copia de confianza. Guarda capturas, dos hitos y una medida en studs. Conserva el origen. Agrupa mallas estáticas por colección. Separa rigs y animaciones.
2. Ejecuta `lunarc model map Mundo.blend --dry-run`. Ajusta `--collection Mundo` o `--studs-per-unit 1` si procede. Revisa piezas ocultas. Consulta [formas](references/formas.md) si cambia una silueta, curva, normal o modificador.
3. Revisa imágenes y canales. Studio espera una UV y un material por malla. Con `MAP_BAKE_REQUIRED` consulta [materiales](references/materiales.md) y prueba `--bake 1024`. El horneado es aproximado.
4. Sustituye `--dry-run` por `-o Entrega --compare`. En `Comparar.html` usa **Ampliar el detalle** y revisa las tres vistas. Aísla una pieza con `--compare-mesh ID` en otro destino. En `Vista.html` revisa Albedo y Materiales. El HTML contiene imágenes. `Maqueta.rbxlx` usa cajas.
5. Si dudas del importador, usa el [patrón de calibración](references/studio.md). En una copia de Studio sigue `IMPORTAR.md`. Importa `Mapa.glb` o las zonas, nunca ambos. Usa metros y posición de escena. Desactiva subida y fusión. Revisa `SurfaceAppearance` y opacidad. Con **Añadir captura de Studio** alinea los hitos.
6. Guarda la copia. Ejecuta `lunarc model verify Entrega --input Copia.rbxlx --check-textures`. Acota el fallo con `lunarc context --from Entrega/map.json --focus Z002_0001`. Prueba con un avatar. Para tolerancias consulta la guía de materiales.

Distingue Blender, copia guardada y Studio real. Indica diferencias y pruebas pendientes. No prometas una conversión idéntica ni publiques recursos sin autorización.
