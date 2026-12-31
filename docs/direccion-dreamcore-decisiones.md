# Dirección dreamcore · Capítulo 1

La casa llama la atención. Las huellas cambian el rumbo. La ciudad solo se entiende cuando se termina de subir. Esta secuencia guía el modelado del [mapa de Blender](../mapas/capitulo-1/README.md).

## Qué cambia en esta versión

| Aspecto | Vigilia en Roblox | Recorrido de Blender y destino dream |
|---|---|---|
| Inicio | El Campo, la nota de Sol y la búsqueda de ocho cosas | Dormitorio a las siete, sedán y carretera suspendida |
| Orientación | Visor, álbum, conexiones entre habitaciones y señales compartidas | Dirección de la luz, pendientes, repetición de casas, vallas y pisadas |
| Casa | Abrir la puerta forma parte de la resolución | La casa rosa fija el rumbo aparente desde lejos |
| Final | El grupo completa la foto y las entregas | El jugador ve la ciudad hundida y a Vigilia desplazándose entre las casas |
| Fuente | TypeScript y Rojo. Véase [el atlas](mundo-de-los-suenos.md) | Dos archivos editables, escenas enlazadas, materiales, cámaras y volúmenes |

Usa la etiqueta anotada `direccion-dreamcore-v1` para recuperar la primera edición del mapa completo. Su padre es el estado anterior, `bc3e4ca`. Para comparar ambos estados sin cambiar de rama usa estos comandos.

```bash
git log -1 --oneline direccion-dreamcore-v1~1
git log -1 --oneline direccion-dreamcore-v1
git diff --stat direccion-dreamcore-v1~1 direccion-dreamcore-v1
```

## Lo que se debe conservar

**Una imagen que se puede recorrer.** A la altura de los ojos se leen la trama de la manta, las uniones de la madera, la hierba aplastada y el contacto de los postes con el terreno. A distancia mandan las masas de color, las sombras, la escala y el aire entre planos. La rareza nace de un lugar reconocible cuyas proporciones dejan de tener sentido.

**El cielo forma parte del espacio.** El disco solar se distingue en las vistas exteriores principales. Separa los cúmulos en altura y profundidad. Deja huecos de cielo entre ellos, vapor cercano a la carretera y torres a kilómetros de distancia. La bruma pierde contraste hacia el horizonte sin dibujar una franja gris. El viento y la sombra de los bancos se desplazan despacio. Comprueba la luz sobre el suelo además de la forma de las nubes.

**Orden de descubrimiento**

1. Desde el asfalto, el muro cubierto de hierba conduce a la escalera de fresno y latón. La continuidad entre archivos ocurre durante la subida. En el tramo final solo se ven los últimos peldaños. Hacia abajo, el vapor oculta el comienzo.
2. Al salir, las dos vallas blancas descienden por una vaguada y vuelven a subir hacia la casa rosa. Debe sentirse que aún queda una larga caminata. El barrio de casas iguales y la torre quedan al oeste, visibles desde el carril y fuera del paso.
3. Después de avanzar aparece una presencia lejana bajo una censura rectangular, negra y de bordes rectos. Debe parecer una intervención en la imagen. Se conserva el misterio sobre lo que hay detrás.
4. La valla derecha se interrumpe. Las tablas partidas y las marcas de las suelas conducen hacia la pradera. La señal «18 YEARS» es una pieza de escenografía separada. El giro debe entenderse aunque se oculte la señal.
5. Tras el desvío domina la extensión de pasto. Las ondulaciones impiden ver la ciudad antes de la última cuesta. Desde arriba se distinguen las primeras viviendas, la repetición en anillos y el vacío central. **El capítulo termina en el mirador.**

Las referencias visuales informan la composición. Conserva el texto de juego, las reglas de supervivencia, el comportamiento de las entidades y los controles de Roblox en sus sistemas actuales salvo encargo específico. El disco solar del cielo y Sol, la cosa del [relato](lore.md), son conceptos distintos.

**Cinemática para Roblox.** Al salir de la escalera la cámara primero aísla el porche y después muestra al avatar dudando al ver las dos cercas. La ciudad y la criatura se reservan para el otro extremo del camino. Allí Vigilia cruza las calles apoyando las palmas entre las casas. El [montaje del mirador](cinco-minutos-decisiones.md#vigilia-entre-las-casas) mantiene separada la aparición censurada del carril.

## Medidas de esta edición

Estas cifras describen el archivo entregado. Sirven para volver a situar una cámara o detectar un desplazamiento involuntario. Si una petición modifica el trazado, actualiza las medidas afectadas, el [plano](../mapas/capitulo-1/02-el-otro-lado/Recorrido.svg), la navegación y las comprobaciones correspondientes.

| Referencia | Datos de Blender |
|---|---|
| Unidades | 1 unidad = 1 m. En las anotaciones del tramo 1, 1 stud = 0,28 m. El muro mide 126 m y sus descansos están a 42 y 84 m. |
| Origen del tramo 2 | Último peldaño (0, 0, 0). Eje +Y hacia la casa, +X hacia el mirador y +Z vertical. Las coordenadas de los dos archivos tienen orígenes distintos. |
| Casa y vallas | Casa en Y = 254 m, cota +19,77 m. Postes en X = ±2,62 m. La casa del estudio antiguo a 80 studs del borde sirve de referencia arquitectónica. |
| Barrio y presencia | 15 viviendas al oeste. Máscara en Y = 161 m. Visible en el carril si 47,5 < Y < 159,2 y la distancia lateral al eje es menor de 14,75 m. |
| Abertura | Centro junto a X = 2,62 e Y = 84,1 m. La zona de paso libre entre astillas va de Y = 82,63 a 84,82 m. |
| Ascenso | 521 pisadas y 361,52 m de senda desde la primera marca. El mirador queda a unos 78 m por encima de la valla rota. La cámara libre sigue el terreno a 1,62 m. |
| Cornisa | X = 321,38 m, Y = 151,11 m, cota +67,30 m. El centro de la ciudad queda aproximadamente a 1,12 km en planta. |
| Hundimiento | 12 770 instancias de casas en 70 anillos. La boca mide 1 188 m de diámetro y el pozo vertical 366 m. |

## Alcance y decisiones abiertas

- **Nombre de trabajo.** *Cinco minutos más* y *El otro lado* son dos tramos del mismo capítulo 1. La numeración de archivos indica el orden de apertura.
- **Adaptación jugable en Roblox.** El destino dream enlaza ambos mapas a mitad de la escalera. Se mantienen los dos places actuales. Consulta [la adaptación, la escala y las pruebas pendientes](cinco-minutos-decisiones.md#del-muro-al-mirador). Los controles opcionales del visor pertenecen a la edición de Blender.
