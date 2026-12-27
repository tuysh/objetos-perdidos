# Cinco minutos más · Estado y pruebas

- [x] Exportar el primer mapa y montar ocho escenarios en Roblox.
  - `tools/export-road.py` genera `src/game/shared/road/Survey.ts` a partir del modelo del primer tramo. La comprobación de Blender cubrió las 41 cámaras y los recursos del primer tramo.
  - En `src/game/shared/appearances/road/` están las piezas, la carretera y las nubes. Se revisaron encuadres de la geometría montada con vistas de diagnóstico en Cycles. Se despejó el paso de mantenimiento, se estrechó el acceso a la pluma y se separó la revelación del muro de la huida.
- [x] Sustituir el inicio de Vigilia por el sueño del padre.
  - `main.server.ts` y `main.client.ts` seleccionan `RoadServer` y `RoadClient` para el destino `dream`. El selector del vestíbulo conserva los otros dos modos.
  - Ambos lugares cargan el avatar personal. La cámara fija del despertar y del plano oculta localmente los accesorios mientras dura la vista.
- [x] Comprobar la progresión y el juego compartido.
  - `tools/test-road.luau` comprueba el arranque del servidor compilado, cuatro participantes simulados, ambas salidas del cuarto, el desvío, el barco tras una desconexión, los tres ángulos del espejo y la llegada individual a la puerta.
  - Se muestrearon los 11 apoyos de regreso, el paso lateral y tres líneas del puente cada cuarto de stud después de restaurarlo. Antes de recuperarlos, los dos vanos carecen de piso.
  - Se corrigió el aviso de la carrera al reconectar y se probó una carga de 12 segundos. Se comprobaron el reintento individual y la pausa al subir.
  - `tools/test-road-client.luau` simula teclado, mando, tacto, cámara y sonido. Los dobles de prueba de Lune no ejecutan el motor físico ni la reproducción de Roblox.
- [x] Incorporar y comprobar la geometría y el cielo de Blender en el lugar compilado.
  - Se trasladaron 603 292 triángulos en 85 mallas agrupadas en 62 conjuntos. El recorrido simulado mantuvo hasta 169 810 triángulos a la vez en los puntos muestreados, sin contar copias de hierba o piezas de Roblox. El resultado depende del recorrido y del equipo.
  - `tools/test-road-art.luau` recorre las páginas comprimidas, valida los índices, las normales, las coordenadas UV, las seis caras del cielo, las tres vistas del espejo, el prado y las vistas de la cornisa. Prueba el cambio a piezas nativas cuando se deniegan permisos o falta memoria. Lune simula los servicios de recursos editables.
  - El muro tiene cuatro mallas de relieve, colores interpolados, detalle de hierba y dos franjas de hojas, una a cada lado de la escalera. La cámara 34 permite contrastar las sombras de las nubes y el tamaño de la casa. Las vistas 35 y 40 sirven para el pie de la escalera. La 38 permite comprobar las tablas y la abertura central del segundo descanso.
  - La prueba del muro incluye API desactivada, rechazo de la reserva del segundo panel, carga sin textura y liberación al alejarse. La prueba de la casa comprueba la cámara de respaldo y la proyección con imágenes editables. La prueba de cliente contrasta la base y la cornisa con la óptica de Blender, la salida por movimiento y el regreso al encuadre anterior.
  - Se corrigió la coincidencia de nombre entre la colisión y el modelo del coche azul. La prueba verifica que cada ruta de detalle encuentre un solo modelo. También comprueba los segmentos luminosos del despertador, las divisiones de la radio, los textos del recorrido y los pliegues del barco.
  - Se revisaron el dormitorio, ambos autos, la parada, la caseta, el accidente, el puente y la casa con vistas técnicas reconstruidas en Cycles. La iluminación, la interfaz y los materiales finales dependen del cliente de Roblox.
- [x] Integrar la marcha en primera persona y los cambios de luz por tramo.
  - `tools/test-road-walk.luau` ejecuta el código compilado con raíces y articulaciones R6 y R15. En diez segundos mide 22 apoyos de marcha y 31 de carrera a 30, 60 y 120 FPS. Se corrigió la pérdida de cadencia al recibir menos posiciones que cuadros. La prueba también cubre 30 posiciones y 120 cuadros por segundo.
  - Se comprobaron el reposo junto a un obstáculo, la marcha lateral y hacia atrás, los traslados, la reaparición, la cámara de otro jugador y el ajuste de movimiento reducido con servicios simulados. `tools/test-road-client.luau` revisa los ocho cambios de fotografía, los encuadres y la vuelta al control personal. En 50 studs simulados con el animador completo se registraron 11 solicitudes de sonido de suela, seis de asfalto y cinco de madera. Lune aplica los valores finales de cada transición de inmediato.
  - Blender 4.3.2 abrió el primer mapa y comprobó las 41 cámaras y los 17 volúmenes. El ensayo en Cycles del camino a la casa usa las posiciones de los ojos calculadas por `Walk` y una aproximación a la luz de Roblox.
- [ ] Probar en Roblox Studio, escuchar los efectos en la experiencia y medir rendimiento en móvil.
- [ ] Conectar los identificadores de la nueva música cuando estén disponibles.

## Comparación del prado en Studio

Tras cruzar la nube, detenerse en la primera curva y elegir **Mirar la casa** con E, X o el botón táctil. Comparar con [la toma 34](../mapas/capitulo-1/01-cinco-minutos-mas/Vistas/34.png). Buscar la sombra diagonal en el prado, el banco de vapor bajo la carretera y la puerta sobre la escalera. Probar en vertical y horizontal. Caminar para salir, repetir la acción o esperar seis segundos. El personaje debe conservar su posición hasta que se mueva.

Después de la persecución, buscar en el cliente `Workspace.CincoMinutos.Wall.Bank`. Con suficiente memoria, contiene cuatro piezas `Blender` y la capa base `Loam` tiene `LocalTransparencyModifier` en 1. Al pie, mirar entre los peldaños. En `Wall.Blades` se ven las franjas de hojas próximas. Moverse de lado para comprobar el relieve y la continuidad de la textura. Al llegar a la casa se liberan las franjas.

En la prueba con los permisos desactivados, comprobar `Loam.CloudShade`, las matas `Sprigs` y la casa en `Workspace.Cornice` mientras se camina hacia la pared. La puerta de la copia distante carece de interacción. Probar la puerta física al llegar a la explanada. Las capturas técnicas en Cycles no sustituyen a esta comprobación en Studio.

## Cómo retomar

Consulta [las decisiones](cinco-minutos-decisiones.md). Ejecuta `npm ci` y `npm test` con Rojo 7.7.1 y Lune 0.11.2 en el PATH. Para repetir solo las pruebas nuevas, compila con `npm run build` y ejecuta `lune run tools/test-road`, `lune run tools/test-road-client`, `lune run tools/test-road-walk` y `lune run tools/test-road-art`. La escena se monta durante Play y aparece como `Workspace.CincoMinutos`.

### Recorrido para validar en Studio

Avanzar con el ratón quieto, caminar de lado, retroceder y detenerse contra una pared. Comprobar el ritmo de las pisadas y que el horizonte se mantiene horizontal. Al levantarse de la banca o volver de **Mirar la casa**, probar la rueda del ratón y el gesto de zoom. La cámara debe seguir en primera persona. Repetir con movimiento reducido y confirmar que solo cambia la oscilación. Comprobar que la luz cambia gradualmente al cruzar el puente y que los escalones y la hierba se ven nítidos al salir de la nube.

En la vista de cliente, comprobar que aparece `Lighting.La mañana suspendida` y que los modelos cercanos contienen piezas `Blender`. Verificar la luz de la ventana, el reloj y la radio. Al acercarse a la cabina deben aparecer los pliegues del toldo. Girar el espejo dos veces y buscar una franja amarilla en la curva. Retroceder y volver para comprobar que las piezas cambian de detalle sin perder las colisiones.

Comparar los permisos de **Allow Mesh & Image APIs** activados y desactivados en una experiencia de prueba. El modo sin mallas debe conservar un edredón con pliegues y un cielo de nubes. Antes de publicar en Roblox, revisar costuras del fondo, uso de memoria, cambios de detalle y tiempos de fotograma en móvil con el MicroProfiler.

| Escenario | Comprobación |
| --- | --- |
| Habitación | Abrir `game.rbxlx` y pulsar Play. Esperar la alarma de las siete. Probar dormir directamente y, en otra partida, levantarse, abrir las cortinas y volver a la almohada. |
| Despertar | Caminar sin encender el auto hasta regresar. Probar el motor, tocar el claxon y recuperar el Sol. |
| Carretera | Ir de frente para volver a la parada. Mantener F 1,2 segundos y soltar junto a los tornillos. Sentarse, levantarse y seguir la línea amarilla a la izquierda. Probar una segunda visita a la banca. |
| Descanso | Contestar el teléfono o leer el recibo. Recuperar el barco en la mesa 3. Hacer que otra persona lo entregue y cruzar la pluma. |
| Accidente | Girar el espejo hasta ver la franja amarilla. Repetir sin restaurarlo y comprobar el paso de nueve studs por la izquierda. |
| Carretera imposible | Caer antes de cada vano. Recuperar la junta del asfalto y después la sombra de la pared junto a los remaches. Cruzar por los bordes. |
| Persecución | Probar un intento sin detenerse y dos fallos. Comprobar la opción de distancia adicional. Esquivar el auto por la derecha y la barrera por la izquierda. |
| Muro y casa | Detenerse en ambos descansos, reanudar y caminar hasta la puerta. Una persona puede terminar mientras las demás siguen en la escalera. El regreso al vestíbulo requiere los dos lugares publicados. |

Repetir con un avatar R6 y otro R15, con accesorios y a calidad gráfica baja y alta. Revisar las transiciones de niebla y el volumen de los efectos. Medir por separado el tiempo de recorrido, los acertijos y los reintentos. El segundo mapa queda reservado.
