---
name: lunarc-level
description: Diseñar y probar mapas de Roblox con bloques, rutas, hitos y puntos de reaparición. Usar para niveles, obbies, exploración o zonas que desorientan.
---

# Comprobar el recorrido antes de decorar

Traza un plano pequeño con inicio, meta, una zona de aprendizaje y una bifurcación. Anota qué ve el jugador al aparecer, en cada cruce y tras reaparecer. Conserva la ruta existente al probar una alternativa.

- Construye con bloques a escala de avatar. Mide el salto, el ancho del paso y la altura libre con el controlador real. Comprueba las entradas en ambos sentidos, los bordes y el regreso después de caer.
- Cambia una variable por sección. Enseña un obstáculo en una zona segura, combina dos después y ofrece un atajo opcional. Distingue la meta con silueta y luz además del color.
- Comprueba la cámara en esquinas, el dedo sobre la pantalla y los puntos de reaparición con dos jugadores. Si hay streaming, vuelve a entrar desde lejos y comprueba que la ruta sigue siendo legible mientras llegan las piezas.
- Para situar un modelo estático, usa `lunarc model view Puente.glb -o Plano.html`. Contrasta sus medidas en studs con las del avatar en Studio. El visor no simula colisiones.

Entrega un croquis con medidas, la ruta prevista y los dos puntos de mayor confusión. Contrasta con una vuelta sin indicaciones. Registra dónde se detiene o vuelve atrás la persona que juega.
