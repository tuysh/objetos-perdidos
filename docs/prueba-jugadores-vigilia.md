# ¿Qué recordarías de Objetos Perdidos mañana?

Hicimos tres rondas de crítica con un subagente. En cada ronda se puso en el lugar de quien llega con una intención distinta y probó situaciones sobre el capítulo compilado. Lune permitió reproducir las decisiones del servidor, los mensajes que recibió cada cliente y los cambios del álbum. Las frases de la tabla son **perspectivas simuladas**. Sigue pendiente observar a jugadores reales en Roblox.

## Primera vuelta

| Quién juega | Qué se le pasa por la cabeza | Qué cambió |
| --- | --- | --- |
| Alguien con cinco minutos en el móvil | «Si no puedo leer la nota, seguiré de largo». | Al despertar, la mesa quedaba a 10,4 studs y el alcance era de 8. Ahora se puede leer desde cada uno de los seis lugares de inicio. El reloj distingue la escalera y la primera pista cambia al devolver la foto. |
| Quien viene a sacar fotos | «Esa piscina me da miedo. Quiero llevarme su imagen». | Las ocho cámaras de los desvíos dejan miniaturas en relieve. Puedes colgar una en el Campo y atravesarla. Tú eliges qué foto conservar. Cada lugar aparece con su nombre cuando lo descubres. |
| Quien viene de otros juegos de terror | «Salté por el costado. Me dice cuándo caminar, pero ¿ya empecé la prueba?» | El aviso de la senda espera a que el servidor reconozca el paso por el arco. Si sales, sabes dónde reintentar. La última luz confirma que llegaste. |
| Amigos que se separan | «Yo acababa de aprender la canción. Mi amigo hizo una foto y las setas dejaron de responder». | La señal se comparte. El intento es personal y se puede repetir. Los mensajes de otras salas ya respetan la pista que estás leyendo. |
| Quien juega sin sonido o con la pantalla pequeña | «Abrí el álbum en la segunda nota. Al cerrarlo, ya habían terminado». | Vuelve a verse la secuencia entera. La brújula se aparta mientras se muestran las notas. Las dos pruebas se pueden leer sin oírlas. |
| Quien vuelve al capítulo | «Ya sé hacer la vuelta entera. ¿Por qué me daría la vuelta en esa puerta?» | El hilo rosa tiene algo colgado. Al cruzar, algo tuyo queda atrás. El álbum recuerda ese paso y el último encuadre de la casa depende de lo que miraste. |

## Segunda vuelta · intentar encontrar a alguien

Una persona tocaba en el invernadero. La otra atravesó una foto del Parque y llegó a 113 studs del atril. Estaban en la misma sala y seguían sin encontrarse. Cambiamos la llegada al trípode que tomó la foto. En esa prueba quedaron a menos de 13 studs del atril. En Caminos se distingue quién hizo la foto de quién sigue allí. La copia de papel también cambia cuando alguien se va.

Con siete entregas, una pista general tapaba el nombre de la cámara que faltaba en la Playa. El letrero local sigue en Foto hasta revelar ese negativo, incluso después de abrir el camino a la casa.

<details>
<summary>Qué pasó al recorrer la puerta cosida. Contiene la solución del desvío.</summary>

Probamos las dos entradas de cada uno de los 192 planos con tres posiciones de la costura por plano. Cada fila representa 1 152 recorridos programados.

| Recorrido | Cruzan la costura al menos una vez | Abren el recuerdo |
| --- | ---: | ---: |
| Dar una vuelta completa | 384 | 0 |
| Reunir primero la foto familiar y luego dar la vuelta | 768 | 0 |
| Seguir el hilo y volver por la misma puerta | 1 152 | 1 152 |

El paso de ida deja un doble con tu pijama al otro lado del hilo. La vuelta puede hacerla otra persona y el recuerdo queda disponible para todo el grupo. Las cifras comprueban que el secreto es accesible y opcional. Falta averiguar cuántas personas se giran por curiosidad.

</details>

## Tercera vuelta · llegar cuando los demás están a punto de terminar

Había cinco personas en el cuarto. Quien entró en sexto lugar había recibido las ocho entregas y los ocho negativos, pero el álbum solo le indicaba la casa. Ahora la foto familiar cuenta a los que esperan y Caminos muestra sus nombres. En la repetición, uno volvió al Campo. La cuenta bajó a cuatro y el botón mantuvo la selección.

Además, al llegar juntos ocupaban el mismo punto. Ahora despiertan en arco, pueden leer la nota sin moverse y cada uno tiene espacio al atravesar las fotos. La última pista del cuarto es personal. La casa permanece abierta para quien prefiera terminar.

Al repetir la reunión con las ocho fotos abiertas en Caminos, cada cambio de sala de un amigo sustituía los ocho visores y el botón que se estaba pulsando. Ahora se actualiza el texto de las visitas. Con dos amigos en el Parque, después uno y después ninguno, la página conservó sus controles y sus miniaturas.

## Cómo repetir la prueba

Tras compilar con `npm run build`, estos casos se pueden ejecutar con Lune 0.11.2. `npm test` también los incluye.

| Comando | Situación |
| --- | --- |
| `lune run tools/test-vigils` | Entrar por un lado, perder el paso, contestar y reintentar |
| `lune run tools/test-seams` | Los tres recorridos de la tabla |
| `lune run tools/test-chapter 151 0 solo` | Elegir las ocho fotos, regresar a cada sala y terminar en solitario |
| `lune run tools/test-chapter 67 1 photos` | Conseguir señales por las fotos en pareja |
| `lune run tools/test-chapter 32 1 friends` | Seis llegadas, una vuelta compartida y la firma de quien se va |
| `lune run tools/test-album` | Pistas de pantalla, control con mando, visitas, última foto y dos encuadres de la casa |

## La próxima partida con personas

Deja que elijan el camino sin enseñarles las soluciones ni el corto. Observa qué prueban antes de leer la primera indicación y en qué momento dejan de saber qué hacer. Si juegan en grupo, pide a dos personas que se reúnan y deja que elijan cómo. Comprueba si quien llega tarde puede tomar una decisión propia.

Al día siguiente, antes de enseñar imágenes, pregunta **«¿Qué escena le contarías a alguien que nunca jugó?»** Apunta sus palabras. Si recuerdan lugares distintos, pregunta qué hicieron allí y con quién. La [prueba en Studio](pruebas-capitulo-1.md) permite investigar después si una pista se perdió por el tamaño de pantalla, el audio o la conexión.
