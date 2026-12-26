---
name: modelar-escenarios-blender
description: Modela y edita escenarios 3D de Objetos Perdidos con Blender y Cycles. Úsala para terreno, arquitectura, vallas, escalera, pasto, huellas, nubes OpenVDB, luz solar, cámaras e instancias de Geometry Nodes del capítulo 1.
---

# Modelar un lugar del capítulo 1

## Abre la fuente correcta

Desde la raíz de tu worktree, consulta [`$direccion-dreamcore`](../direccion-dreamcore/SKILL.md) y el [índice de tramos](../../../mapas/capitulo-1/README.md). Comprueba el estado de LFS y abre la fuente del tramo. Si LFS muestra un guion y el archivo contiene un puntero, recupera los recursos de ese tramo antes de editar.

```bash
git status --short
git lfs ls-files -s --include='mapas/capitulo-1/**'
blender --disable-autoexec mapas/capitulo-1/02-el-otro-lado/El_otro_lado.blend
```

Conserva una vista de referencia previa. Para experimentar, usa **Guardar una copia** con compresión en el mismo directorio, fuera del conjunto de archivos a entregar. Mantener el directorio conserva la ruta `//Nubes/`. Comprueba antes si el objeto, su malla o su material se comparten entre escenas.

## Bloquea las proporciones antes de detallar

1. Trabaja en metros. En la pradera el origen es el último peldaño, +Y apunta a la casa, +X al desvío y +Z hacia arriba. Activa temporalmente la curva de la colección 10 para medir el trayecto desde arriba. Devuélvela a su estado oculto.
2. Prueba el volumen simple desde la altura de los ojos. Alterna la cámara con el 0 numérico. Ajusta la silueta desde los dos sentidos, la pendiente de apoyo y la sombra de contacto.
3. Añade detalle donde lo verá quien camina. A distancia usa geometría compartida. Para una variante local duplica la malla o el material antes de cambiar sus datos. Revisa en qué escenas debe aparecer.

En la consola de Blender, esta consulta localiza los puntos de referencia sin cambiar la escena.

```python
import bpy
for nombre in ("Último peldaño", "Aparición", "Valla rota", "Mirador"):
    print(nombre, tuple(round(c, 2) for c in bpy.data.objects[nombre].location))
```

Para apoyar una pieza sobre el césped mide el suelo real en vez de estimar Z en la vista superior. Este ejemplo coloca el cursor 3D en el centro del hueco. Cambia las dos coordenadas por las de tu pieza. Si el origen del objeto está en la base, puedes usar **Selección al cursor**. Mantén libres los puntos de paso.

```python
suelo = bpy.data.objects["Pradera   ·   Del muro al mirador"]
x, y = 2.62, 84.1
acierto, punto, normal, cara = suelo.ray_cast((x, y, 200), (0, 0, -1))
if acierto:
    bpy.context.scene.cursor.location = suelo.matrix_world @ punto
    print("Superficie", punto, "Normal", normal)
```

El ejemplo presupone la transformación identidad de la pradera original. En la valla rota devuelve una cota cercana a −10,75 m. Alinea una pisada con la normal de la pendiente. Mantén un poste sano vertical y adapta la caída de sus travesaños.

## Edita por zona

| Zona | Forma de trabajar | Comprobación |
|---|---|---|
| Carretera y muro, tramo 1 | Mantén las colecciones 08 y 09. Para otra nube, instancia un volumen y desplázalo también en altura. Conserva `density`, `claridad`, los huecos y la luz que atraviesa el vapor. | Escenas 02 y 03, fotogramas 1, 361 y 720. Mira el borde del horizonte y la sombra sobre el asfalto. |
| Escalera | Sigue la veta del fresno, bisela los cantos visibles, ajusta herrajes de latón y deja hierba entre apoyos. | Tramo 1, fotos 38–41. Tramo 2, fotos 01–02. Mira también hacia abajo. |
| Pradera, tramo 2 | En la malla `Pradera · Del muro al mirador` conserva el orden de filas XY y la transformación. El paseo interpola Z por índice. Si cambias alturas, ajusta la curva de cámara, el césped, las huellas, las cercas y sus contactos. | Recorre el suelo con las escenas 02 y 03. Al cambiar topología revisa también `Caminar.py`. |
| Vallas y huellas | Trabaja en las colecciones 03 y 07. Inclina los travesaños con la loma. Deja libre el hueco entre astillas. Marca talón y suela en la dirección de marcha. | Fotos 05, 06 y 07. Camina hacia ambos lados del hueco. |
| Casa y barrio | Ajusta el conjunto desde `Centro de la casa`. Conserva las copias del barrio en la ladera oeste y sus ventanas legibles. | Fotos 03 y 04 desde el carril. |
| Ciudad | Edita los prototipos de `Modelos · Casas de la calle` y `Modelos · Casas de fondo`. Conserva los dos modificadores de viviendas, la orientación sobre el embudo y la versión ligera del visor. | Fotos 09, 10 y 11. Inspecciona el borde superior y las últimas filas visibles. |

En modo sólido se ven aproximaciones. Usa Cycles para juzgar materiales, bruma, cielo y sombras. Guarda con rutas relativas o recursos empaquetados. Reabre y sigue [`$validar-mapa-blender`](../validar-mapa-blender/SKILL.md). Si cambias una referencia aprobada, identifica en la entrega qué foto se sustituyó y por qué.
