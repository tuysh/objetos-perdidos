---
name: validar-mapa-blender
description: Verifica y entrega los mapas de Blender del capítulo 1. Úsala para detectar punteros de Git LFS, recursos ausentes, fallos de cámaras, paso bloqueado, cambios en la censura o la ciudad, y para renderizar fotos de control con Cycles.
---

# Revisar un mapa antes de entregarlo

Usa la raíz de tu worktree y Blender 4.3 con Cycles y OpenVDB. La [prueba del capítulo](../../../tools/blender-capitulo.py) abre ambos archivos sin guardar cambios. Compara los resultados con la [tabla de cámaras](../../../mapas/capitulo-1/README.md). Revisa siempre el código local antes de ejecutar un script.

## 1. Carga e integridad

```bash
git status --short
git lfs ls-files -s --include='mapas/capitulo-1/**'
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py
```

Si aparece un puntero, usa primero `git lfs checkout 'mapas/capitulo-1/**'` para los objetos locales. Si ya están publicados y faltan en tu equipo, usa `git lfs pull --include='mapas/capitulo-1/**' --exclude=''`. Conserva las ediciones locales. Nunca guardes encima de un puntero.

La comprobación cubre ambas fuentes, rejillas y movimiento de nubes, escala, cámaras, instancias, hitos de la animación y coincidencia del texto interno con `Caminar.py`. También lanza rayos contra el terreno y los travesaños para detectar apoyos desplazados o un hueco mal situado. Las cantidades de referencia corresponden a `direccion-dreamcore-v1`. Ante un cambio intencionado compara primero el diseño y la escena antes de actualizar la prueba.

## 2. Paso libre y cámaras

```bash
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py -- --tramo 2 --pasos
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py -- --tramo 2 --foto 6
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py -- --tramo 1 --foto 34
```

`--pasos` ejecuta la copia legible de `Caminar.py` en disco y prueba la subida, los límites laterales y los puntos de la marcha programada. Para comprobar la interfaz, abre *Explorar* y ejecuta manualmente el texto revisado con Alt + P. Prueba también Esc y el regreso a la cámara. Si editas el texto, sincroniza las dos copias y conserva desactivada la ejecución automática.

Las fotos de ensayo se escriben en `mapas/pruebas/`. Para un instante de la marcha añade `--escena 2 --foto 1028` al comando del tramo 2 en lugar de `--foto 6`. El modo rápido usa pocas muestras y prescinde del eliminador de ruido. Para revisar acabados usa F12 o aumenta `--ancho` y `--muestras`.

## 3. Criterios visuales

- Compara con `Vistas/` usando el mismo encuadre. Vigila las nubes que cruzan la carretera, el disco solar y la ausencia de una banda gris. La escalera se debe perder en profundidad.
- En la escena 02 del tramo 2 compara 1027 con 1028 y 1804 con 1805. Comprueba la presencia en el visor y en Cycles. La prueba automática solo mide su visibilidad en el visor.
- Sigue la primera suela hasta el hueco. Confirma que nada atraviesa las piernas o tapa la pista. La valla izquierda y los tramos sanos de la derecha impiden el paso.
- En 5521 la última cuesta aún tapa la ciudad. En 5785 y 5977 debe poder leerse la escala del pozo y la curvatura de las calles.

## 4. Entrega

Aplica `revisar-cambios` y `probar-y-entregar`. Revisa `git diff --check`, `git diff --cached --check`, `git status --short` y, si preparaste binarios, `git lfs status`. Para comprobar un puntero preparado usa `git cat-file -s :ruta/al/archivo.blend` y verifica que mide unos cientos de bytes. El archivo del disco debe abrir en Blender. Informa por separado de las comprobaciones automáticas, las fotos vistas, las pruebas en interfaz y las pruebas de Roblox.
