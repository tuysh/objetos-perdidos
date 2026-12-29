# Cuando cambia una forma

1. Delimita el fallo con `lunarc context --from Entrega/map.json --focus Z003` y luego con el identificador de la pieza. Para ver un detalle, repite la exportación con las mismas opciones en otra carpeta y añade `--compare-mesh Z003_0007` (tu ID o el nombre exacto). Las tres cámaras aíslan la pieza. La entrega aún incluye todo el mapa seleccionado. Usa una cota conocida y una vista lateral. Comprueba las dos caras de las superficies finas.
2. Con `MAP_VIEWPORT`, revisa los niveles de subdivisión y los modificadores. La conversión usa la vista activa. Comprueba el fotograma, los padres y los objetos excluidos. Prueba `--realize-instances --dry-run` para instancias de Geometry Nodes en mallas y `--convert-curves` para curvas, superficies o texto estáticos. Comprueba resolución, bisel y tapas. Conserva el original.
3. Si aparece `MAP_SHAPE` o `MAP_TRIANGLES`, compara las diagonales de polígonos no planos y los huecos en el GLB. Triangula en una copia y revisa la silueta. Divide por partes naturales para no superar 20 000 triángulos por malla. Evita diezmar el escenario entero.
4. Con `MAP_NORMALS` o `MAP_WINDING`, activa la orientación de caras en Blender. Comprueba escalas negativas, normales personalizadas y bordes duros. Corrige solo las caras afectadas. `DoubleSided` puede servir para hojas finas, pero ocultar una inversión deja mal la iluminación.
5. Con `MAP_UV`, verifica las coordenadas por esquina y las costuras. El horneado genera una UV distinta intencionadamente. Compara esa UV con la del GLB y coteja el aspecto horneado con el original en `Comparar.html`.

Si una pieza girada cuelga de un padre con escalas distintas por eje puede quedar inclinada. Compara la silueta con la transformación mundial evaluada y con una captura de Blender. Al desvincularla se puede perder esa inclinación. Conserva la jerarquía original y revisa `--compare-mesh` antes de aplicar transformaciones en la copia.

En Studio revisa los objetos desde cerca y desde lejos. Aísla la geometría visible de las colisiones. Si una forma cambia con la distancia, prueba `RenderFidelity` en una copia y mide el coste en el dispositivo más limitado. Tres cámaras no muestran interiores ni todas las caras ocultas.

[Especificaciones](https://create.roblox.com/docs/art/modeling/specifications) · [Importador](https://create.roblox.com/docs/studio/importer)
