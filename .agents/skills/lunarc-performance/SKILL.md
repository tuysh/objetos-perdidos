---
name: lunarc-performance
description: Diagnosticar caídas de FPS, memoria, tráfico o tiempo de carga en Roblox. Usar con MicroProfiler, dispositivos modestos, escenas 3D o regresiones al reaparecer.
---

# Aislar el coste de una escena

Elige un recorrido reproducible, un dispositivo objetivo y una métrica. Con 60 FPS el fotograma dispone de unos 16,7 ms y con 30 FPS de 33,3 ms. Separa el tiempo de CPU, GPU, servidor y red.

1. Registra versión, dispositivo, calidad, número de jugadores y duración de la muestra. Distingue el primer acceso de una segunda vuelta con caché. Mide un tramo tranquilo y otro con la carga problemática.
2. Busca picos en MicroProfiler. Para aislar código propio añade temporalmente `debug.profilebegin` y `debug.profileend` emparejados alrededor de un tramo corto sin esperas. Compara varias vueltas. Para fugas comprueba si conexiones, instancias o memoria siguen creciendo después de varias reapariciones.
3. Cambia un solo factor, por ejemplo el número de efectos simultáneos. Repite el recorrido en las mismas condiciones y compara tiempo típico y percentil 95. Comprueba también imagen, entrada y comportamiento con dos clientes.
4. `lunarc model check MODELO` permite localizar geometría costosa y `lunarc verify` comprueba el código. La tasa de fotogramas requiere una medición durante la partida.

Entrega la captura o medida que respalda el diagnóstico, el cambio reversible y la diferencia observada. Si solo hay una sospecha, indica la próxima medición. [MicroProfiler](https://create.roblox.com/docs/performance-optimization/microprofiler).
