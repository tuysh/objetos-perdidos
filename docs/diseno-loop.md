# **Cazadores de Objetos Perdidos — Documento de diseño de juego**

## _Loop, eventos, dificultad y finales_

Para Tuysh (desarrollo) y Paco (historia) · Plan final · 19 de octubre de 2026

Cómo leer este documento: los nombres en MAYÚSCULAS\_CON\_GUION son claves para `src/game/shared/Config.ts` (mismo nombre siempre que se pueda; ver AGENTS.md §2) y el anexo final junta todos los valores. Este documento no cambia la historia: la historia de Paco manda sobre docs/lore.md, y aquí solo se decide cómo se juega.

Regla de escritura que se respeta en todo el documento y en cualquier texto del juego: Sol es una cosa. Nunca «él» ni «ella» y sin adjetivos con género.

# **0\. Resumen de decisiones**

- La meta principal es sobrevivir noches. «Noche N» grande en pantalla y récord persistente. Los 8 objetos son el gran premio, no la única forma de ganar.
- Una partida dura \~3 horas con ciclos de \~9.5 minutos (día 6 min \+ noche 2.5–4 min). A las 3 horas el jugador promedio va en la Noche 18–20 y acaba de devolver los 8 objetos.
- Nada es lineal. Cada día sale una carta de un mazo de eventos con pesos que dependen de la noche; los eventos fuertes se desbloquean tarde y no se repite ninguno hasta que salgan los demás.
- Sistema de piedad: cada día sin objeto sube la probabilidad en secreto. No hay tope duro: pueden pasar 3, 4 o más días sin objeto, aunque cada día seco hace más probable el siguiente hallazgo.
- La historia es una capa de colección: fragmentos que se guardan entre partidas y desbloquean los finales en cualquier orden. Quien solo quiere sobrevivir puede ignorarla.
- La muerte ya no te hunde: lo que llevabas cae en un bulto que puedes recuperar, los objetos ya entregados a Sol nunca se pierden y la mejora perdida se vuelve «agrietada» y se puede reparar. Tres muertes sin recuperarte terminan la partida.
- El riesgo paga: las condiciones de noche, la alcantarilla y los eventos peligrosos dan más dinero o destellos más claros.

# **1\. Pilares de diseño**

Cinco reglas para decidir cualquier cosa nueva. Si una idea rompe un pilar, no entra o se cambia.
1. Sobrevivir es el juego. El ciclo día/noche tiene que ser divertido por sí solo, como en 99 Nights in the Forest o Dead Rails. Si quitamos todas las notas y fragmentos, el juego debe seguir aguantando 3 horas.
2. Siempre hay algo que hacer antes de que oscurezca. En cada día hay al menos una compra al alcance, un lugar raro que visitar y un misterio (¿qué marca el destello?).
3. El azar se siente justo. Los eventos y los objetos son aleatorios, pero con límites: piedad, mazo sin repetidos y recompensas que crecen con el riesgo. Nadie pierde una partida por mala suerte pura.
4. El riesgo es una decisión. Salir de noche, bajar a la alcantarilla, quedarse en el nido: todo es opcional y todo paga más. El jugador prudente avanza; el jugador valiente avanza más rápido.
5. La historia se encuentra, no se impone. Nada de la historia bloquea el avance de supervivencia. La historia vive en fragmentos coleccionables, se insinúa y nunca se explica (regla de Paco). Los finales premian a quien la junta.

# **2\. Meta de sesión y ritmo**

Objetivo: una partida completa de \~3 horas que se pueda jugar en 2 o 3 sesiones, y que dé ganas de empezar otra. Los momentos de abajo son metas de ritmo para el jugador promedio, no una historia fija: ningún momento exige un evento concreto. Se logran con los números (piedad, precios, mazo), no con guion.

### **Minuto 0–10: el gancho (Día 1 y Noche 1\)**

- Primer minuto: la primera nota de Sol en la mesa y un punto brillante visible desde el refugio. Los primeros 3 hoyos siempre dan un objeto común: el jugador aprende «tres golpes \= algo» sin leer nada.
- Minuto 2–3: Eco trae algo con R por primera vez (un objeto suelto colocado cerca a propósito).
- Minuto 4–6: primera venta y primera compra: la Puerta del refugio (80). Es la primera «meta chiquita».
- Minuto 7: aviso de atardecer. La música cambia y el cielo se oscurece 45 s antes de la noche.
- Minuto 8–10: Noche 1 corta (2 min). El hijo se ve lejos, camina, no entra. Un destello muy claro apunta al primer objeto perdido. Al amanecer: «NOCHE 1» grande, bono por sobrevivir y la pregunta: ¿qué marcaba el destello?

### **Los siguientes momentos**

- \~30 min (Noche 3): primer objeto perdido devuelto a Sol (en \~4 de cada 5 partidas ya apareció al terminar el Día 2). Ya vivió una condición de noche (desde la Noche 2), el refugio tiene 2 o 3 partes y apareció al menos un NPC (Cartero, Oculista) o una puerta. Primer «¿y si bajo a la alcantarilla?».
- \~60 min (Noche 6–7): 3 objetos devueltos, refugio básico completo (Cerca, Puerta, Luces, Paredes), 6–8 mejoras compradas. Probablemente su primera muerte: recupera su bulto y entiende que morir duele pero no hunde. Llegan los primeros eventos fuertes (Nido, Robo del hijo). Las notas de Sol entran al Acto II (grietas).
- \~120 min (Noche 12–13): 5–6 objetos. Ya hay noches con doble condición. El hijo es más rápido que el jugador sin mejoras de velocidad: el refugio y las rutas importan. Pasillo, Piscina llena y Vigilia en el mazo. Notas en Acto III (castigo).
- \~180 min (Noche 18–20): 8 objetos devueltos, Final 1 (o Final 2 si el jugador juntó la Carta y el Ojo). Pantalla de récord y de fragmentos que faltan (siluetas). Opción «El bucle sigue»: la cuenta de noches no se reinicia y aparecen 8 objetos nuevos para quien quiere seguir sobreviviendo.

Regla: si un jugador se adelanta o se atrasa no pasa nada. Los actos de Sol (I piedad, II grietas, III castigo) se miden por objetos devueltos (0–2, 3–5, 6–8), no por noches, para que el tono de las notas siempre vaya con el progreso real.

# **3\. Loops principales en cuatro escalas**

| Escala                        | Qué hace el jugador                                                                                                                                                                                     | Qué lo jala a seguir                                                                                                                        |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------ |
| Minuto (30–90 s)              | Cavar (3 golpes), levantar objetos sueltos, mandar a Eco a traer (R) u olfatear (F), seguir el pitido del detector. Con la bolsa llena, regresar al refugio a vender.                                   | Cada tercer golpe es una tirada de suerte; los puntos brillantes siempre dan algo; la bolsa llena obliga a decidir: ¿un hoyo más o regreso? |
| Ciclo día/noche (\~9.5 min)   | Día: juntar, vender, comprar 1–2 cosas, resolver el evento del día. Atardecer: regresar. Noche: quedarse en el refugio (seguro) o salir a seguir destellos (riesgo que paga). Amanecer: bono y resumen. | «Noche N» crece; siempre hay algo que comprar antes de que oscurezca; el destello de anoche deja una pista para mañana.                     |
| Partida (\~3 h, 18–20 noches) | Devolver los 8 objetos, completar el refugio, mejorar todo y sobrevivir condiciones cada vez más duras. Termina con un final o con 3 grietas (ver Muerte).                                              | Récord de noches, contador de objetos 1/8 → 8/8, eventos nuevos que se desbloquean por noche, notas de Sol que cambian de tono.             |
| Meta (entre partidas)         | Juntar fragmentos de historia, logros, cosméticos y modificadores; perseguir los Finales 2 y 3; superar el récord de noches.                                                                            | Siluetas de los fragmentos que faltan, finales bloqueados con pistas, modificadores que multiplican el récord.                              |

# **4\. Ciclo día/noche**

El día es para juntar y decidir; la noche es corta e intensa. La noche crece poco a poco para que las noches tardías pesen más sin alargar demasiado la sesión.

| Fase               | Duración                                    | Clave y nota                                                                                                                        |
| :----------------- | :------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------- |
| Día 1              | 480 s (8 min)                               | DAY1\_LENGTH. Más largo para aprender sin presión y comprar la Puerta antes de la Noche 1\.                                         |
| Día normal         | 360 s (6 min)                               | DAY\_LENGTH. Alcanza para 2–3 viajes con la bolsa llena y para resolver el evento del día.                                          |
| Aviso de atardecer | últimos 45 s del día                        | DUSK\_WARNING. Cambia la música, el cielo se tiñe y Eco jala hacia el refugio. La tienda sigue abierta.                             |
| Noche 1            | 120 s                                       | NIGHT1\_LENGTH. Sin condición. El hijo aparece a los 40 s, camina lejos y no entra al refugio.                                      |
| Noche N (N ≥ 2\)   | 150 \+ 6 × N s, tope 240 s                  | NIGHT\_BASE \= 150, NIGHT\_PER\_NIGHT \= 6, NIGHT\_MAX \= 240\. Noche 2 \= 162 s, Noche 10 \= 210 s, Noche 15 en adelante \= 240 s. |
| Amanecer (resumen) | 12 s                                        | DAWN\_SUMMARY. «NOCHE N» grande, bono por sobrevivir, racha, objetos 3/8. Saltable con un botón.                                    |
| Ciclo completo     | \~9 min (Noche 2\) a \~10.2 min (Noche 15+) | 3 horas ≈ 19 ciclos → el jugador promedio termina la sesión larga cerca de la Noche 19\.                                            |

Reloj del juego: la noche va de las 21:00 a las 6:00 en un reloj visible en el refugio. Las 3:17 caen al \~70 % de la noche; ahí se disparan los eventos de noche que dependen de la hora (Llamada de las 3:17, picos de la Noche Roja). Así el número aparece siempre en el mismo momento del ritmo, sin explicarse.

Regla de «quedarse en el refugio»: estar dentro con el refugio completo es seguro (desde la Noche 10 el hijo intenta romper una parte; el Refuerzo lo evita) y da el bono base de supervivencia. Salir paga: destellos, objetos sueltos nocturnos (valor ×1.5) y el multiplicador de condiciones. Esa es la decisión de cada noche.

# **5\. Curva de dificultad noche por noche**

Escalan cuatro cosas: el hijo (velocidad, detección y comportamiento), cuántas condiciones se juntan, qué tan claros son los destellos y cuánto vale lo que vendes. La velocidad base del jugador en Roblox es 16 y con 4 niveles de Velocidad llega a 22\. El hijo empieza más lento que el jugador, lo iguala en la Noche 6 y lo supera sin mejoras en la Noche 8; a partir de la Noche 20 supera incluso al jugador con todo mejorado, así que ahí se sobrevive con refugio y rutas, no corriendo.

| Noche | Hijo: velocidad · detección (studs)  | Comportamiento nuevo                                                                                                       | Condiciones                                      | Destellos: cada · error | Venta × y eventos que entran al mazo                                                                   |
| :---- | :----------------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------- | :---------------------- | :----------------------------------------------------------------------------------------------------- |
| 1     | 13 · 40                              | Aparece a los 40 s, camina lejos, no persigue ni entra.                                                                    | Ninguna                                          | 35 s · ±10°             | ×1.00. Sin evento (tutorial)                                                                           |
| 2     | 14 · 45                              | Persigue si te ve; pierde interés a los 15 s. No entra al refugio todavía.                                                 | 1 al azar (sin De Muchos todavía)                | 40 s · ±12°             | ×1.05. Alcantarilla, Carteles SE BUSCA, Día de pago, Lluvia de cosas                                   |
| 3     | 14.5 · 50                            | Primera noche en que puede entrar si al refugio le faltan partes (ver Economía).                                           | 1                                                | 40 s · ±14°             | ×1.10. Cartero, Oculista, Visitante de la manta, Televisores                                           |
| 4–5   | 15–15.5 · 55                         | Rodea el refugio y golpea las paredes (solo susto si está completo).                                                       | 1 (ya puede salir De Muchos)                     | 45 s · ±16°             | ×1.15–1.20. Pasillo, Mesa para tres, Estática (4); Lugar verde, Llamada de las 3:17, Eco se pierde (5) |
| 6–7   | 16 · 60                              | Iguala la velocidad base del jugador. Pierde interés a los 20 s (antes 15 s).                                              | 1                                                | 45 s · ±18°             | ×1.25–1.30. Nido, Robo del hijo, Búsqueda con Los Otros (6), Piscina llena (7)                         |
| 8–9   | 16.5–17 · 65                         | Va al último lugar donde te vio. Supera al jugador sin mejoras de Velocidad.                                               | 1\+ 20 % de doble                                | 50 s · ±20°             | ×1.35–1.40. Vigilia de velas, El hijo madruga (8), La pala (9)                                         |
| 10–12 | 17.5–18.5 · 70                       | Intenta romper 1 parte del refugio por noche aunque esté completo (el Refuerzo lo evita). Reparar cuesta 30 % de la parte. | 1\+ 35 % de doble                                | 55 s · ±24°             | ×1.45–1.55. El día que no termina (10), El cuerpo con tu ropa (12)                                     |
| 13–15 | 19–20 · 75                           | Pierde interés a los 30 s (antes 20 s). Supera al jugador con 2 niveles de Velocidad.                                      | 1\+ 50 % de doble                                | 60 s · ±28°             | ×1.60–1.70. Pesos tardíos en todo el mazo                                                              |
| 16–19 | 20.5–22 · 85                         | Supera al jugador con 3 niveles de Velocidad. Corta camino hacia el refugio.                                               | 1\+ 75 % de doble                                | 65 s · ±32°             | ×1.75–1.90. Todo el mazo activo con pesos tardíos                                                      |
| 20+   | 22 \+ 0.25 por noche (tope 24\) · 90 | Predice tu ruta (apunta 2 s adelante). Más rápido que el jugador al máximo.                                                | Siempre doble; desde la Noche 25, 20 % de triple | 70 s · ±35°             | ×2.00 (tope). Bucle: 8 objetos nuevos si ya hubo final                                                 |

## **Condiciones de noche y cómo se apilan**

Los efectos de cada condición son los que ya están en el juego. Aquí se define cuánto paga cada una y cómo cambia los destellos, para que «el riesgo paga» se note:
- Roja: \+40 % al bono del amanecer. Es la única que puede cargar el Final 3 (ver Finales).
- Ciega: \+30 %. Los destellos duran el doble, porque es lo único que se ve.
- De Muchos: \+50 %. Destellos normales.
- Silenciosa: \+30 %. Los destellos suenan (una nota de la nana) además de verse.
- De Ecos: \+30 %. Un destello falso por cada dos reales; el real siempre es más brillante.

Reglas de apilamiento: la doble condición se tira al anochecer con la probabilidad de la tabla; nunca se juntan Ciega \+ Silenciosa (se vuelve injugable); los bonos se suman (Roja \+ De Muchos \= \+90 %). Cada condición activa resta 4° al error de los destellos: más peligro, mejor pista. Las condiciones se anuncian al empezar el atardecer para que el jugador decida si sale esa noche.

Bono del amanecer: bono \= (40 \+ 10 × N) × (1 \+ suma de bonos de condición) × (1 \+ 0.1 × racha, tope \+50 %) × (1.5 si pasaste al menos 60 s fuera del refugio). Racha \= noches seguidas sin morir. Ejemplo: Noche 10, Roja, racha 4, salió a buscar destellos → 140 × 1.4 × 1.4 × 1.5 ≈ 412\.

# **6\. Mazo de eventos**

El mazo es lo que hace que ninguna partida sea igual y que el juego no sea lineal. Reglas:
- Una carta por día. Al amanecer, desde el Día 2, se roba una carta de día. Al atardecer, desde la Noche 3, hay 50 % de probabilidad de robar además una carta de noche (las marcadas «Noche») de su propio mazo.
- Peso según la noche. Cada carta tiene peso temprano y peso tardío. Peso efectivo \= lerp(temprano, tardío, clamp((N − 4\) / 8, 0, 1)): igual al temprano hasta la Noche 4, igual al tardío desde la Noche 12\. Una carta con peso temprano 0 es un evento fuerte que solo crece tarde.
- Mínimo de noche. Una carta no entra al mazo antes de su noche mínima.
- Sin repetidos (bolsa). Una carta robada sale de la bolsa hasta que se roben todas las elegibles; entonces se rebaraja. Además, cada carta tiene un enfriamiento en días que se respeta incluso después de rebarajar.
- No dos fuertes seguidos. Si ayer salió una carta con noche mínima ≥ 8, hoy esas cartas pesan la mitad.
- Enlace con la piedad. Si el jugador lleva 2 o más días sin objeto, las cartas que pueden dar objetos (Lugar verde, Piscina llena, Nido, Televisores) pesan el doble.
- Se anuncia. Al amanecer aparece una tarjeta con el nombre del evento. Los de historia se anuncian como rumor («Alguien puso la mesa»), nunca con su explicación.

Los eventos del juego base y los sistemas que ya existen van en la primera tabla; los eventos de historia de Paco, en la segunda. La columna «Alimenta» indica qué fragmento de historia da o qué mueve en el medidor Verdad/Víctima. Tipo: Juego \= solo jugabilidad; Historia \= solo historia; Ambos \= las dos cosas.

## **6.1 Eventos de juego y sistemas existentes**

| Evento (tipo)                                      | Noche mín. · peso temprano→tardío · enfriamiento | Efecto                                                                                                                             | Recompensa                                                                                                                           | Alimenta (fragmento / medidor)                                   |
| :------------------------------------------------- | :----------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------- |
| Día tranquilo (Juego)                              | 2 · 6→2 · 0                                      | Nada especial; Eco habla un poco más.                                                                                              | Ninguna. Es un respiro para que el ritmo no canse.                                                                                   | —                                                                |
| Lluvia de cosas (Juego)                            | 2 · 10→6 · 1 día                                 | El doble de objetos sueltos en el campo.                                                                                           | Dinero rápido; día ideal para comprar una parte del refugio.                                                                         | —                                                                |
| Día de pago (Juego)                                | 2 · 8→6 · 3 días                                 | Todo se vende a \+50 % solo hoy.                                                                                                   | Dinero; empuja a vaciar la bolsa varias veces.                                                                                       | —                                                                |
| Puerta a la Habitación amarilla (Ambos; existente) | 2 · 10→6 · 2 días                                | Un marco de puerta lleva a la Habitación amarilla (Nivel 0). Dentro, el tiempo de afuera corre ×1.5: hay que salir a tiempo.       | 3–5 objetos poco comunes o raros.                                                                                                    | Fragmento «SOL ESTUVO AQUÍ. O ESTARÁ».                           |
| Alcantarilla (Ambos; existente)                    | 2 · 10→10 · 3 días                               | Aparece la entrada. Laberinto con la mejora gratis al fondo; al tomarla sale el Ahogado, que sigue tu rastro exacto.               | Mejora gratis (+1 nivel, eliges entre 2). Esa noche, destellos con −10° de error. Si el Ahogado te alcanza, pierdes lo ganado abajo. | Eco se deforma (etapa \+1); fragmento «Lo que late»; Verdad \+5. |
| El Cartero (Ambos; existente)                      | 3 · 9→6 · 2 días                                 | Aparece el Cartero con un encargo: llevar un sobre a un marco de puerta antes del atardecer. Advierte sobre el hijo.               | 60–120 por encargo. Con la Estampilla del Pasillo te da la Carta y el hijo se lo lleva.                                              | Carta del Cartero (Final 2).                                     |
| La Oculista (Ambos; existente)                     | 3 · 9→6 · 2 días                                 | Aparece la Oculista con su prueba de la vista: leer la tabla en 20 s. Advierte sobre el hijo.                                      | Si aciertas: destellos con −8° de error esa noche. Si le traes su ojo del Nido: Ojo de la Luna (destellos ×2) y el hijo se la lleva. | Ojo de la Oculista (Final 2).                                    |
| Visitante de la manta (Historia; existente; Noche) | 3 · 7→7 · 2 noches                               | Noche. Alguien envuelto en una manta solloza junto a la mesa: «¿no la oyes?». Respuesta Sí / No. Al amanecer ya no está.           | Si dices que sí, esa noche el hijo va 10 % más lento (la Luna te cuida… por ahora).                                                  | Contador «le creíste» y peticiones silenciosas (Final 3).        |
| Puerta al Pasillo (Ambos; existente)               | 4 · 8→6 · 3 días                                 | Una puerta del campo lleva al Pasillo: puertas 204 y el cuadro «¿ERES TÚ?». Detrás de una puerta al azar hay algo que corre.       | Botín raro detrás de algunas puertas. Al final del pasillo, la Estampilla (una vez por partida).                                     | Estampilla → Carta del Cartero (Final 2); fragmento «204».       |
| Estática (Juego)                                   | 4 · 6→6 · 2 días                                 | El detector no funciona en todo el día; los televisores y la pantalla tienen estática.                                             | \+3 puntos brillantes en el campo (siempre tienen algo).                                                                             | —                                                                |
| Lugar verde (Ambos)                                | 5 · 5→6 · 4 días                                 | Un parche de pasto demasiado verde. Cavar ahí toma 6 golpes y se oye una respiración bajo la tierra.                               | Con 1 o más días sin objeto: objeto perdido garantizado. Si no: un raro.                                                             | Fragmento «El pasto más verde»; Verdad \+5.                      |
| Eco se pierde (Ambos)                              | 5 · 5→4 · 4 días                                 | Eco no está al amanecer; se le oye repetir lo que hiciste. Sin Eco no hay R ni F hasta encontrarlo.                                | Al encontrarlo, su siguiente olfateo (F) marca un objeto perdido si hay uno a 100 studs.                                             | Fragmento «Lo que Eco repite».                                   |
| El Nido se abre (Ambos; lugar del lore)            | 6 · 4→6 · 4 días                                 | Se abre el cráter de pasto negro. La respiración sube cada 20 s; si sigues dentro a los 90 s, el hijo despierta aunque sea de día. | Ropa y huesos de ciclos anteriores (se venden ×2). Si el encargo de la Oculista está activo, ahí está su ojo.                        | Fragmento «El nido»; el Ojo de la Oculista (Final 2).            |
| Robo del hijo (Juego)                              | 6 · 6→6 · 3 días                                 | Al atardecer falta una parte del refugio (Puerta o Luces). Está tirada en el campo, marcada con un destello.                       | Recuperarla antes de la noche es gratis; si no, repararla cuesta 30 % de su precio.                                                  | — (el hijo se lleva cosas para que Sol nunca deje de buscar)     |
| El hijo madruga (Juego)                            | 8 · 0→5 · 3 días                                 | La noche empieza 45 s antes; el aviso de atardecer dura solo 15 s.                                                                 | Bono del amanecer ×1.5.                                                                                                              | —                                                                |

## **6.2 Eventos de historia (Paco)**

Eventos de historia de Paco. Entran al mazo con las mismas reglas que los demás, dan fragmentos y mueven el medidor Verdad/Víctima.

| Evento (tipo)                      | Noche mín. · peso temprano→tardío · enfriamiento | Efecto                                                                                                                                                                                                                                                                                          | Recompensa                                                                                                      | Alimenta (fragmento / medidor)                                                            |
| :--------------------------------- | :----------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------- |
| Carteles SE BUSCA (Ambos)          | 2 · 9→5 · 3 días                                 | Seis carteles en postes por el campo con la foto familiar y una cara borrosa. Se pueden arrancar.                                                                                                                                                                                               | 15 por cartel; los 6 antes del atardecer: \+60 extra.                                                           | Fragmento «SE BUSCA»; quitar carteles \= Víctima \+2 cada uno.                            |
| Televisores con noticias (Ambos)   | 3 · 8→5 · 3 días                                 | Televisores encendidos en el campo con el noticiero de la desaparición. Verlo completo (40 s sin moverse) muestra un mapa borroso.                                                                                                                                                              | El mapa marca la zona de un objeto perdido durante 60 s.                                                        | Fragmento «Noticiero» (dos siluetas frente a un micrófono); verlo completo \= Verdad \+5. |
| Mesa para tres (Historia)          | 4 · 6→4 · 5 días                                 | La mesa del refugio amanece puesta para tres. Quitar el tercer plato o dejarlo.                                                                                                                                                                                                                 | Quitarlo: el plato se vende en 80\. Dejarlo: Eco trae un objeto raro a mediodía.                                | Fragmento «Mesa para tres»; quitar el plato \= Víctima \+10; dejarlo \= Verdad \+10.      |
| Llamada de las 3:17 (Ambos; Noche) | 5 · 6→6 · 4 noches                               | Noche. A las 3:17 suena el teléfono del refugio. Una operadora: «911, ¿cuál es su emergencia?». Colgar o quedarse en la línea sin hablar.                                                                                                                                                       | Quedarse: un destello perfecto (0° de error) hacia un objeto, pero el hijo viene al refugio 30 s. Colgar: nada. | Fragmento «La llamada»; quedarse \= Verdad \+15; colgar \= Víctima \+10.                  |
| Búsqueda con Los Otros (Ambos)     | 6 · 5→5 · 4 días                                 | Una fila de Los Otros barre el campo. Dejarlos cavar donde quieran, o distraerlos y llevarlos lejos del pasto más verde.                                                                                                                                                                        | Dejarlos: te dan 2–3 cosas que encuentren. Distraerlos: te donan 100 \+ 10 × N por lástima.                     | Fragmento «La batida»; dejarlos \= Verdad \+10; distraerlos \= Víctima \+10.              |
| Piscina llena al amanecer (Ambos)  | 7 · 4→5 · 5 días                                 | La piscina vacía amanece llena de agua oscura. Algo brilla al fondo; bajo el agua pierdes 5 de salud por segundo.                                                                                                                                                                               | Raro garantizado \+ 50 % de objeto perdido (cuenta para la piedad).                                             | Fragmento «La piscina»; bajar al fondo \= Verdad \+10.                                    |
| Vigilia de velas (Ambos; Noche)    | 8 · 0→5 · 4 noches                               | Noche. Cinco velas alrededor del refugio; el hijo las apaga al pasar. Volver a encenderlas exige salir.                                                                                                                                                                                         | Las 5 encendidas al amanecer: bono ×1.5 y esa noche el hijo no rompe partes del refugio.                        | Fragmento «Vigilia».                                                                      |
| La pala (Ambos)                    | 9 · 0→4 · 6 días                                 | Tu pala se cambia todo el día por «la pala del cobertizo»: cava en 1 golpe, pero cada hoyo suena a latido y Los Otros se detienen a mirarte.                                                                                                                                                    | Un día de cavado casi triple.                                                                                   | Fragmento «La pala»; Verdad \+10.                                                         |
| El día que no termina (Ambos)      | 10 · 0→4 · 6 días                                | No hay noche: el día dura el doble y la luz quema (2 de daño por segundo fuera de la sombra). Hay que ir de sombra en sombra.                                                                                                                                                                   | Cuenta como noche sobrevivida con bono ×1.5; venta ×1.25 ese día.                                               | Fragmento «La luz quema».                                                                 |
| El cuerpo con tu ropa (Ambos)      | 12 · 0→3 · 1 vez por partida                     | Un ciclo anterior. Solo aparece si ya terminaste al menos una partida. Solo se ve la ropa del avatar, boca abajo y acomodada como si alguien siguiera adentro. Debajo el pasto está más verde. Al tocarla se desinfla despacio. En el bolsillo está la nota del fragmento. Ni cuerpo ni sangre. | En su bolsa: 10 % del dinero de tu partida anterior (tope 500\) y 1 nivel gratis de una mejora.                 | Fragmento «Ciclo anterior»; Verdad \+15.                                                  |

## **6.3 Medidor oculto Verdad / Víctima**

Es un solo número por partida que el jugador nunca ve: VERDAD\_METER, de −100 (Víctima) a \+100 (Verdad), empieza en 0\. Las decisiones de los eventos lo mueven (columna «Alimenta»). Efectos:
- Víctima (≤ −30): el juego es más fácil. El hijo va 5 % más lento y Los Otros donan 20 % más. Las notas de Sol suenan más a lástima.
- Verdad (≥ \+30): el juego es más duro y más claro. La luz del día quema más (×1.5), pero los destellos tienen 30 % menos de error. Abre el Final 2 (ver Finales).
- Entre −30 y \+30: neutro.

Señales indirectas, nunca un número: con Verdad alta Eco te mira más tiempo y el cielo amanece más blanco; con Víctima alta Sol firma sus notas con más cariño. Así el sistema cumple la regla de Paco: se insinúa, no se explica.

# **7\. Sistema de piedad para los objetos perdidos**

Objetivo: que los objetos se sientan raros y valiosos (puede haber rachas secas de varios días, sin tope), pero que nadie se quede atorado. El jugador nunca ve el contador.
- D \= días completos sin encontrar un objeto perdido nuevo (PITY\_DAYS). Sube 1 en cada amanecer sin objeto y vuelve a 0 al levantar uno. Recuperar un objeto de tu bulto de muerte no lo reinicia.
- Probabilidad en cada hoyo (al tercer golpe): p\_hoyo \= min(0.10, 0.01 \+ 0.015 × D) × M\_det.
- Probabilidad en cada punto brillante: p\_brillo \= min(0.60, 0.08 \+ 0.10 × D) × M\_det.
- M\_det (nivel del detector) \= 1.00 / 1.10 / 1.20 / 1.25.
- Tope: máximo 2 objetos por día (PITY\_MAX\_PER\_DAY). Después del primero del día, las probabilidades se dividen entre 2\.
- Pista suave: el error de los destellos baja 5° por cada punto de D. El jugador siente que «ya está cerca» sin ver ningún número.

Con \~25 hoyos y \~3 puntos brillantes por día, la probabilidad de encontrar al menos un objeto en un día es de \~39 % con D \= 0, \~71 % con D \= 1, \~87 % con D \= 2, \~94 % con D \= 3 y \~98 % con D \= 4; nunca llega a 100 %. No hay garantía dura: la piedad solo sube la probabilidad poco a poco. Eso da \~1.8 días por objeto: los 8 objetos llegan entre la Noche 15 y la 19 para el jugador promedio. Una racha seca de 3 días sale en \~1 de cada 6 partidas, y una de 4 o más en \~1 de cada 100\. Si los playtests muestran que se llega antes de la Noche 14, baja 0.01 → 0.007 en p\_hoyo. Si se llega después de la 20, sube el paso de p\_brillo de 0.10 a 0.12.

# **8\. Economía y árbol de mejoras**

Meta: siempre hay algo que comprar antes de que oscurezca, y en 3 horas no alcanza para comprarlo todo (hay que elegir). Ingreso estimado: \~150–200 el Día 1, \~350 por día en la Noche 5 y \~600 por día en la Noche 10 (con multiplicador y mejoras). En 3 horas se juntan \~9,000–10,000; el árbol completo cuesta \~11,300.
- Valores de venta base: suelto 5–10, común 8–15, poco común 25–40, raro 70–100. Todo se multiplica por el multiplicador de venta de la noche (tabla de dificultad). Lo que se levanta de noche vale ×1.5.
- Al tercer golpe: nada 35 %, común 50 %, poco común 12 %, raro 3 %. La tirada de objeto perdido (piedad) va antes y, si sale, reemplaza el resultado.
- Devolver un objeto perdido a Sol paga 150 \+ 25 × (objetos ya devueltos), para que entregar se sienta como premio también en lo económico.
- Entrada del hijo al refugio: desde la Noche 3, a la mitad de la noche se tira una vez P(entra) \= 0.25 × partes básicas faltantes (Cerca, Puerta, Luces, Paredes). Sin ninguna, entra seguro; con las 4, nunca (salvo los intentos de romper de la Noche 10+). La Alarma avisa 5 s antes.

Árbol de mejoras y refugio por partes. El refugio sigue el orden del lore: postes rotos → cerca → luces fluorescentes → paredes amarillas de oficina.

| Mejora                                    | Niveles y costo                   | Efecto por nivel                                                                                                                      | Por qué importa                                                                           |
| :---------------------------------------- | :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------------------------------- |
| Pala                                      | 4 niveles: 120 / 300 / 650 / 1200 | Golpe 15 % más rápido por nivel; nivel 4: \+5 % de raros. Siempre son 3 golpes (es el ritmo del juego).                               | Más hoyos por día \= más dinero y más tiradas de objeto.                                  |
| Lámpara                                   | 3 niveles: 100 / 280 / 600        | Radio 20 → 35 → 50 studs. Nivel 3 resalta objetos sueltos.                                                                            | Hace viable salir de noche a seguir destellos.                                            |
| Detector                                  | 3 niveles: 150 / 400 / 850        | Pita a 15 → 25 → 40 studs. Desde el segundo nivel distingue rareza. Multiplica la probabilidad de objeto (M\_det 1.10 / 1.20 / 1.25). | El motor de la caza de objetos.                                                           |
| Velocidad                                 | 4 niveles: 100 / 250 / 500 / 900  | \+1.5 de velocidad por nivel (16 → 22).                                                                                               | Permite escapar del hijo hasta la Noche \~19; después solo salvan el refugio y las rutas. |
| Salud                                     | 3 niveles: 120 / 300 / 650        | 100 → 125 → 150 → 175\. El golpe del hijo quita 50\.                                                                                  | Un golpe más de margen antes de morir.                                                    |
| Mochila                                   | 3 niveles: 80 / 220 / 500         | 6 → 9 → 13 → 18 espacios.                                                                                                             | Menos viajes al refugio; más riesgo al morir (más cosas en el bulto).                     |
| Olfato de Eco                             | 3 niveles: 150 / 350 / 700        | Radio de F 30 → 50 → 75 → 100 studs; enfriamiento 90 → 70 → 50 → 35 s. Nivel 3: F también marca objetos perdidos.                     | Otra forma de encontrar objetos, además del detector, y razón para cuidar a Eco.          |
| Refugio: Cerca                            | 120                               | −0.25 a P(entra).                                                                                                                     | Convierte los postes rotos en un anillo. Segunda meta chiquita.                           |
| Refugio: Puerta                           | 80                                | −0.25 a P(entra).                                                                                                                     | Primera compra del juego (alcanza en el Día 1).                                           |
| Refugio: Luces fluorescentes              | 250                               | −0.25 a P(entra). El hijo no se acerca a menos de 10 studs de las luces.                                                              | Hace visible el refugio desde lejos: punto de regreso claro de noche.                     |
| Refugio: Paredes amarillas (con ventanas) | 450                               | −0.25 a P(entra). Con las 4 partes básicas, el refugio está completo.                                                                 | Cierra la «oficina amarilla»: la mentira más sólida, la que más protege.                  |
| Refugio: Alarma                           | 300                               | Suena 5 s antes de que el hijo entre o rompa algo.                                                                                    | Convierte la entrada del hijo en una huida justa en vez de una muerte sorpresa.           |
| Refugio: Refuerzo                         | 600                               | Bloquea el intento nocturno de romper una parte (Noche 10+). Se vende desde la Noche 8\.                                              | Sumidero de dinero tardío; hace que las noches 10+ sigan pidiendo compras.                |

Consumibles baratos para que siempre haya una compra pequeña: Vela (20) da 30 s de luz donde la dejes y sirve para la Vigilia; Venda (15) cura 25\. Orden de compra típico que buscamos: Puerta → Cerca → Mochila 1 → Luces → Detector 1 → Velocidad 1 → Paredes → Alarma → (lo que el jugador prefiera). Si en playtests todos compran lo mismo en el mismo orden, los precios están mal: subir el más popular 20 %.

# **9\. Muerte: castigo que duele pero no hunde**

En un juego de 3 horas, morir no debe crear espirales (mueres, quedas más débil, mueres otra vez y te sales). Por eso la muerte funciona así:
- La bolsa cae en un bulto en el lugar donde moriste, marcado con su propio destello. Dura hasta el siguiente atardecer. Solo existe un bulto: si mueres otra vez antes de recogerlo, el viejo se pierde.
- Si llevabas un objeto perdido sin entregar, cae en el bulto. Los objetos ya entregados a Sol nunca se pierden. Esa es la regla más importante contra la frustración.
- La mejora no se pierde: una mejora al azar (que no sea del refugio) queda «agrietada» (−1 nivel efectivo). Se arregla pagando 40 % del costo de su último nivel en el refugio, o sola tras sobrevivir 2 noches seguidas sin morir.
- Regreso: si mueres de noche, despiertas en el refugio al amanecer sin bono; si mueres de día, despiertas en el refugio enseguida con 50 % de salud.
- Grietas (lo que hace que «Noche N» importe): cada muerte abre una grieta (se ven en el HUD como grietas en la pantalla). Con 3 grietas abiertas, el hijo te lleva y la partida termina; se guarda tu récord. Una grieta se cierra cada 3 noches seguidas sin morir.
- Red contra espirales: si mueres dos noches seguidas, el siguiente día vende \+50 % y la piedad sube un punto extra.
- La racha (noches seguidas sin morir) vuelve a 0 al morir.
- El Ahogado no mata: si te alcanza en la alcantarilla, te quita lo que ganaste ahí abajo y te escupe en el campo (como en el lore: «la culpa cobra»).

# **10\. Finales como colección de piezas**

Los tres finales fijos de Paco no cambian. Lo que cambia es cómo se llega: con piezas que se guardan entre partidas (en Config.COLLECTION\_DATASTORE, junto a logros y coleccionables) y que se pueden juntar en cualquier orden y en cualquier partida. Nada de esto bloquea sobrevivir.

Catálogo de fragmentos del Nivel 1 (27; textos en la sección 16.2):
- Notas de Sol (8): una por cada objeto devuelto; el tono sigue el acto (piedad, grietas, castigo) y las firmas cambian hasta «— tú».
- Lugares (6): SOL ESTUVO AQUÍ. O ESTARÁ, 204, Lo que late, El nido, El pasto más verde, Lo que Eco repite.
- Eventos de Paco (10): SE BUSCA, Noticiero, Mesa para tres, La llamada, La batida, La piscina, Vigilia, La pala, La luz quema, Ciclo anterior.
- Personajes (3): la Carta (Cartero), el Ojo de la Luna (Oculista), La manta (visitante, al creerle 3 veces).
- Cada fragmento sale una sola vez y queda guardado para siempre.

En la mesa del refugio hay un álbum con siluetas de los fragmentos que faltan. Nunca dice para qué sirven.

Qué pide cada final:

| Final                                   | Requisitos (piezas y medidor)                                                                                                                                                                                                                            | Qué pasa                                                                                                                                                                          |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Final 1: «Lo que tú perdiste»           | Devolver los 8 objetos en la partida actual. Nada más.                                                                                                                                                                                                   | Mensaje fijo de Paco. Pantalla de récord y fragmentos que faltan. Opción «El bucle sigue»: la cuenta de noches no se reinicia y aparecen 8 objetos nuevos.                        |
| Final 2: «Ahora te toca que te busquen» | Los 8 objetos en esta partida \+ la Carta y el Ojo de la Luna en la colección (de esta partida o de cualquiera anterior, en cualquier orden). Además, Verdad ≥ \+30 en esta partida.                                                                     | Al entregar el 8.º objeto, la Carta y el Ojo aparecen en la mesa. El jugador decide si los pone (Final 2\) o no (Final 1). Si falta Verdad, la mesa los rechaza y deja una pista. |
| Final 3 (secreto): creerle a la Luna    | Se guarda entre partidas: decirle «sí» al visitante 3 veces (desbloquea sus peticiones) y cumplir 5 peticiones distintas. No pide los 8 objetos. Después: la siguiente Noche Roja con el visitante presente (al cumplir, el peso de Noche Roja sube ×3). | La Luna se pone roja, el refugio se apaga y el visitante te jala a la oscuridad. Se muestra una pantalla «continuará» y se dan un logro y un cosmético.                           |
| Después de cualquier final              | Nada: se guardan el récord, los fragmentos, la Carta y el Ojo.                                                                                                                                                                                           | La siguiente partida empieza en la Noche 1 con la colección completa: lo que juntó un ciclo anterior de Sol se queda en el campo.                                                 |

Peticiones del visitante. Las pide en un susurro y nunca dice por qué. Todas tratan de callar, esconder o apagar (el pecado de la Luna). Cada una cuenta una vez y se guarda entre partidas:
1. No entregar un objeto en todo un día: «No se lo des hoy. Que espere, como yo esperé.»
2. No leer la nota de Sol de un día: «No leas lo que escribe. Miente bonito.»
3. No usar el olfato de Eco (F) en un día: «No le preguntes a Eco. Repite todo.»
4. Dejar las luces del refugio apagadas una noche: «Apaga las luces. En lo oscuro no nos ve.»
5. No cavar en el Lugar verde: «Ahí no. Ahí no se cava.»
6. Colgar la Llamada de las 3:17: «Cuelga. No le digas nada a nadie.» Colgar también suma Víctima \+10 (a propósito: creerle a la Luna te aleja del Final 2).
7. Darle tu última Vela: «¿Me das tu luz? Tengo frío.»

Regla de diseño: cada petición cuesta algo jugable (dinero, seguridad o tiempo), así creerle a la Luna también es «el riesgo paga», pero al revés. El Final 3 y el Final 2 se pueden perseguir en la misma partida; si el Final 3 llega antes del 8.º objeto, la partida termina ahí y la colección se guarda.

# **11\. Progreso meta y ganchos para volver**

Lo que se guarda entre partidas (todo en COLLECTION\_DATASTORE). Nada de esto da poder de combate, para que el récord siga siendo justo:
- Récord de noches: el mejor y el de la semana, por modo. Se muestra en el lobby y en la pantalla de amanecer («Noche 14 — tu récord: 17»).
- Fragmentos (27) en el álbum con siluetas. Al conseguir uno nuevo hay un sonido único que no se usa en ningún otro lado.
- Logros: Noche 5 / 10 / 20 / 30; sobrevivir una Noche Roja afuera; 3 tipos de condición en una noche; vender 1,000 en un día; bajar a la alcantarilla 10 veces; los 3 finales; terminar sin morir.
- Cosméticos que no dan ventaja: etapas de deformación de Eco como skin (se desbloquean al verlas), colores de lámpara, papel tapiz del refugio (amarillo, verde y el de la Habitación amarilla), gorro de la batida.
- Modificadores de partida que se desbloquean con logros y multiplican el récord: Una grieta (×1.5), Siempre Roja (×1.4), Sin Eco (×1.3), Noches largas \+50 % (×1.25), Sin piedad (×1.3). Se pueden combinar; el récord con modificadores va en su propia tabla.
- Semilla del día: todos los servidores tienen el mismo mazo de eventos y el mismo mapa de hoyos ese día. Hay tabla diaria de noches sobrevividas. Es barato de hacer (la semilla es la fecha) y da una razón para volver cada día.
- Ganchos al morir o terminar: la pantalla final muestra «te faltaron 2 noches para tu récord», un fragmento en silueta con su pista y el modificador más cercano a desbloquearse. Siempre hay una meta que se ve.

# **12\. Multijugador / coop**

Servidores de 1 a 6 jugadores. Todo el diseño de arriba funciona solo; el coop solo escala números y agrega decisiones de grupo:
- Una sola partida por servidor: los objetos, la piedad (D), el mazo, el medidor y «Noche N» son compartidos. El récord se guarda para cada jugador que estuvo presente.
- El refugio es compartido y cualquiera puede comprar partes. El dinero de cada quien es suyo, pero se puede donar en la mesa del refugio (así el que vende más puede pagar las Paredes).
- Más jugadores, más amenaza: \+1 hijo cada 3 jugadores (1–2 \= 1, 3–5 \= 2, 6 \= 3). Los dobles de las noches 6+ se suman encima. La probabilidad de que «entre» sube 0.05 por jugador extra que esté afuera.
- Los destellos solo los ve quien los mira: hay que hablar para ubicar el objeto. Es el mejor momento social del juego.
- Muerte en coop: el que muere se vuelve espectador (puede ver la sombra de Eco) hasta el amanecer. Sus grietas son personales; si llega a 3 grietas, se queda como espectador hasta que termine la partida o el grupo la reinicie. La partida termina cuando todos tienen 3 grietas.
- Cualquier jugador puede levantar el bulto de otro y regresarlo en el refugio: \+25 % de su valor para quien lo rescata.
- Fragmentos: los ganan todos los que están en el servidor cuando se consiguen, aunque estén en el refugio.
- Decisiones de historia por voto (10 s; empate \= decide quien esté más cerca): dejarle entrar al visitante, poner la Carta y el Ojo en la mesa, contestar la llamada. Las peticiones del visitante se cumplen para todos los presentes.
- Eco: cada jugador tiene el suyo (su olfato F es personal); la deformación de Eco depende de lo que hizo cada quien.

# **13\. Checklist contra el aburrimiento**

Revisar antes de cada playtest. Si algo no se cumple, eso es lo que hay que arreglar primero:
- [ ] En los primeros 60 s el jugador ya cavó y ganó algo.
- [ ] Nunca pasan más de 90 s sin una decisión (cavar aquí o allá, vender o guardar, entrar o quedarse).
- [ ] Cada día hay al menos una compra posible al anochecer (aunque sea una Vela).
- [ ] Cada noche se siente distinta de la anterior: condición, evento nocturno, otro doble o una parte nueva del refugio.
- [ ] Ningún evento fuerte se repite antes de su enfriamiento ni dos fuertes salen seguidos.
- [ ] Quedarse en el refugio es seguro pero aburrido; salir siempre paga más (×1.5 de noche, bono de amanecer).
- [ ] La piedad no se nota: el jugador nunca ve el contador y las rachas secas largas son raras pero posibles.
- [ ] Morir duele pero no hunde: el bulto se puede recuperar y los objetos entregados nunca se pierden.
- [ ] Cada 30 min aparece algo nuevo: un evento, una zona, un enemigo o una mejora que no se había visto.
- [ ] A las 2 horas todavía hay mejoras por comprar (el árbol completo no se alcanza en 3 h).
- [ ] El jugador que ignora la historia tiene una partida completa; el que la sigue encuentra más.
- [ ] La pantalla final siempre muestra una meta siguiente (récord, fragmento, modificador).
- [ ] Sol nunca tiene género en ningún texto, nota, voz o UI.

# **14\. Métricas para playtests**

Registrar con AnalyticsService (eventos personalizados) o un log propio a un DataStore aparte. Metas:

| Métrica                                     | Meta                                                                                                               | Si falla, tocar                                      |
| :------------------------------------------ | :----------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------- |
| Tiempo a la primera venta                   | \< 3 min                                                                                                           | Valor de los 3 primeros hoyos; distancia a la tienda |
| Tiempo al primer objeto                     | 15–25 min (Día 2\)                                                                                                 | Piedad (sección 7\)                                  |
| Noche de la primera muerte                  | Noche 4–7                                                                                                          | Velocidad y detección del hijo en las noches 1–5     |
| Duración de sesión                          | Mediana ≥ 60 min; 25 % llega a 3 h                                                                                 | Ritmo de eventos; precios                            |
| Noches por sesión                           | Mediana de 10–12                                                                                                   | Duración del ciclo; grietas                          |
| Puntos de abandono                          | Ningún pico de más del 15 % en una misma noche o evento                                                            | El evento o la noche del pico                        |
| % que llega a Noche 5 / 10 / 20             | 80 % / 50 % / 15 %                                                                                                 | Curva de dificultad; red contra espirales            |
| Eventos completados                         | 40–70 % por evento                                                                                                 | Recompensa (si \< 40 %) o dificultad (si \> 90 %)    |
| Entrada a la alcantarilla                   | 30–50 % de las veces que aparece                                                                                   | Recompensa contra el riesgo de El Ahogado            |
| Partidas con una racha seca de 4 o más días | 1–5 %                                                                                                              | PITY\_HOLE\_STEP y PITY\_FLASH\_STEP (sección 7\)    |
| Dinero sin gastar al anochecer              | \< 30 % de lo ganado ese día                                                                                       | Precios; consumibles                                 |
| Tiempo afuera de noche                      | ≥ 50 % de la noche                                                                                                 | Bono de amanecer; botín ×1.5                         |
| Fragmentos y finales                        | 50 % tiene ≥ 10 fragmentos tras 3 h; Final 2 en menos del 25 % de los que ven el Final 1; Final 3 en menos del 5 % | Pistas del álbum; requisitos de los finales          |

# **15\. Orden de implementación**

Orden para construir, de lo que más mueve la diversión a lo que la pule. Cada paso se prueba antes de empezar el siguiente:
1. Mazo de eventos y piedad.
2. Refugio por partes.
3. Bulto, mejora agrietada y grietas.
4. Récord y pantalla de amanecer.
5. Fragmentos y álbum, con el medidor Verdad/Víctima y los tres finales.
6. Eventos de Paco, incluida la luz que quema de «El día que no termina».
7. Modificadores y semilla del día.

Todo esto entra al lanzamiento, junto con «El bucle sigue» después del Final 1 y el coop de hasta 6 jugadores (las pruebas de coop empiezan desde el paso 2, porque el refugio es compartido).

# **16\. Contenido de historia**

Textos y datos de historia de Paco para el Nivel 1\. Los textos entre comillas van tal cual en el juego.

## **16.1 Los 8 objetos**

Cada objeto tiene dos lecturas opuestas: la de Sol, para verse víctima, y la de la Luna, para verse buena. En el Nivel 1 las notas solo usan la lectura de Sol, pero aun así se cuela la acusación. Resumen del documento de lore (sección «Los 8 objetos»):

| Objeto                    | En el juego                                                | Lectura de Sol (verse víctima)                                                                                         | Lectura de la Luna (verse buena)                                                                                                           |
| :------------------------ | :--------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| El Reloj del Abuelo       | Se detuvo a las 3:17, «la hora en que el abuelo se fue».   | Se detuvo a las 3:17 de la tarde, cuando nadie miraba el agua: el tiempo se paró solo y nadie tuvo la culpa.           | Son las 3:17 de la madrugada, la hora en que Sol la calló: el monstruo es Sol. No menciona que a las 3:17 de la tarde ella tampoco miraba. |
| La Llave Perdida          | Abre una puerta que nadie recuerda haber visto.            | La llave de la reja de la piscina. Sol jura que la reja estaba cerrada y que alguien más la dejó abierta.              | La llave del cobertizo de la pala. Dice que Sol la sacó esa noche; la puerta que «nadie recuerda» es la que ella abrió primero.            |
| La Fotografía Desvanecida | Una familia sonríe; uno de los rostros ya no se distingue. | La foto de los carteles. El rostro del hijo se borró con el tiempo; nadie lo borró. En realidad, Sol nunca supo verlo. | El rostro borrado es el de Sol: «ya no reconozco lo que vivía conmigo». Ella sigue nítida, como la buena.                                  |
| El Anillo de Compromiso   | Grabado por dentro: «Siempre vuelvo».                      | La promesa de volver cada día a buscar. En realidad, el pacto de silencio que los ató.                                 | La promesa que Sol rompió, y una advertencia: ella siempre vuelve, cada noche.                                                             |
| El Diario de la Niña      | La última página dice: «Mañana lo encuentro».              | De una niña del pueblo que buscó al hijo todos los días: todos lo querían, y Sol buscaba más que nadie.                | La niña es ella misma, la que creía que mañana lo encontraría. Olvida que sabía exactamente dónde estaba.                                  |
| La Brújula Rota           | No apunta al norte, sino a casa.                           | «Casa» es el hogar lejano que Sol perdió: solo quiere volver a cuando todo estaba bien.                                | Apunta a donde Sol lo dejó, dice; pero apunta al nido, el lugar que ella eligió. Para el hijo, esa es su casa.                             |
| La Medalla del Soldado    | Nunca llegó a ser entregada.                               | Sol se la prometió al hijo para cuando aprendiera a nadar; la llora como prueba de amor.                               | Sol siempre exigió que el niño fuera valiente, y por eso se metió al agua sin nadie: la culpa fue de Sol.                                  |
| La Caja de Música         | Suena una nana aunque nadie le da cuerda.                  | Sonaba la tarde del descuido y por eso Sol no oyó nada: la culpa fue de la música.                                     | La puso para no oír el agua y después la pala; ahora suena sola porque nadie puede callarla.                                               |

Datos fijos de la historia:
- Las 3:17 son la hora de las dos muertes: el hijo a las 3:17 de la tarde, la Luna a las 3:17 de la madrugada. Nunca se dice cuál es cuál.
- La Llave abre la reja de la piscina (lectura de Sol) y el cobertizo de la pala (lectura de la Luna).
- La Medalla es la que Sol le prometió al hijo para cuando aprendiera a nadar.
- El Diario es de una niña del pueblo que buscó al hijo todos los días.
- El 204 es el número de la casa. La oficina amarilla es donde se levantó el reporte.
- El letrero dice CERRADO DESDE 1996 (año en que se ahogó el hijo y cerraron la piscina) y cuelga en la reja de la piscina vacía.
- Las notas de Sol cambian de tono por objetos devueltos (0–2, 3–5, 6–8), no por noche.
- La Carta y el Ojo se guardan entre partidas: lo que juntó un ciclo anterior de Sol se queda en el campo.

## **16.2 Los 27 fragmentos**

El texto aparece al conseguir el fragmento; antes, el álbum solo muestra la pista en silueta. Las notas de Sol salen una por objeto devuelto, en orden.

| Fragmento (Notas de Sol y Lugares) | Texto                                                                                                    | Pista en silueta                         |
| :--------------------------------- | :------------------------------------------------------------------------------------------------------- | :--------------------------------------- |
| 1 · Nota de Sol 1                  | «Lo encontraste. Descansa; Sol vigila el día por ti. — Sol»                                              | La primera vez que Sol dio las gracias.  |
| 2 · Nota de Sol 2                  | «Sol ya no llora tanto. Busca cerca del agua, pero no te acerques mucho. — Sol»                          | Un consejo sobre el agua.                |
| 3 · Nota de Sol 3                  | «Sol nunca dejó la reja abierta. Nunca. ¿Por qué lo preguntas? — S.»                                     | Una respuesta a algo que nadie preguntó. |
| 4 · Nota de Sol 4                  | «Sol buscó más que nadie. Todos los días. Hasta el 31 de febrero. — S.»                                  | Una fecha que no existe.                 |
| 5 · Nota de Sol 5                  | «No caves ahí. Sol no te pidió cavar ahí. Hay pasto verde en todas partes. — Sol (o lo que queda)»       | Un lugar prohibido.                      |
| 6 · Nota de Sol 6                  | «SOL NO PUEDE DORMIR. TÚ TAMPOCO VAS A DORMIR. — »                                                       | Una nota sin firma.                      |
| 7 · Nota de Sol 7                  | «TÚ ESTABAS AHÍ. A LAS 3:17. LAS DOS VECES. — »                                                          | Una hora que se repite.                  |
| 8 · Nota de Sol 8                  | «Ya encontré la Llave. ¿Por qué no me acuerdo? — tú»                                                     | Tu propia letra.                         |
| 9 · SOL ESTUVO AQUÍ. O ESTARÁ      | «En la pared amarilla, con la letra de Sol. Debajo, más chico: aquí se levantó el reporte.»              | Una pared que te recuerda.               |
| 10 · 204                           | «Todas las puertas dicen 204\. Era el número de la casa. Detrás de una, alguien sigue poniendo la mesa.» | Un número que se repite.                 |
| 11 · Lo que late                   | «Al fondo del agua roja algo late. No es un corazón. Es lo que nunca dijiste.»                           | Algo vivo bajo el agua.                  |
| 12 · El nido                       | «Raíces, ropa y huesos. Ropa de tu talla. Y ropa mucho más chica.»                                       | Donde alguien duerme.                    |
| 13 · El pasto más verde            | «El pasto crece mejor donde se removió la tierra. Alguien lo sembró encima, con cuidado.»                | Donde el campo es más verde.             |
| 14 · Lo que Eco repite             | «“Cavaste. Cavaste. Cavaste.” Eco no estaba ahí. ¿Cómo lo sabe?»                                         | Algo que Eco no debería saber.           |

Eventos y personajes:

| Fragmento (Eventos y Personajes) | Texto                                                                                                              | Pista en silueta               |
| :------------------------------- | :----------------------------------------------------------------------------------------------------------------- | :----------------------------- |
| 15 · SE BUSCA                    | «Visto por última vez: en casa. Llevaba: traje de baño. Informes al 204.»                                          | Un papel en un poste.          |
| 16 · Noticiero                   | «Dos siluetas frente a un micrófono. Una llora. La otra mira hacia el campo, a un punto exacto.»                   | Dos siluetas.                  |
| 17 · Mesa para tres              | «Tres platos. Uno nunca se ensucia. Alguien lo sigue sirviendo.»                                                   | Un plato de más.               |
| 18 · La llamada                  | «“911, ¿cuál es su emergencia?” Silencio. Al fondo, una nana.»                                                     | Un teléfono a deshoras.        |
| 19 · La batida                   | «El pueblo caminó en fila durante años. Sol siempre iba al frente, para decidir hacia dónde.»                      | Una fila de gente.             |
| 20 · La piscina                  | «La reja estaba abierta. El agua, quieta. En la orilla, una medalla de juguete.»                                   | Agua quieta.                   |
| 21 · Vigilia                     | «Cientos de velas por el niño. Sol prendió la primera. La Luna la sostuvo con las dos manos para que no temblara.» | Una luz pequeña.               |
| 22 · La pala                     | «La pala del cobertizo todavía tiene tierra. Tierra del campo, no del jardín.»                                     | Una herramienta.               |
| 23 · La luz quema                | «Sol quiso que fuera de día para siempre. De noche se oye todo.»                                                   | Un día demasiado largo.        |
| 24 · Ciclo anterior              | «La ropa está acomodada como si alguien siguiera adentro. En el bolsillo: “Esta vez no voy a olvidar. — tú”.»      | Alguien que llegó antes.       |
| 25 · La Carta                    | «Lo dejamos solo. Lo dejamos en el campo. A ella la dejé callada a las 3:17. Ya no tengo cara para firmar esto.»   | Algo que nunca llegó.          |
| 26 · El Ojo de la Luna           | «Llora cuando lo miras de noche. Ve lo que ella vio: dos sombras con una pala. Una era la suya.»                   | Algo que todavía ve.           |
| 27 · La manta                    | «Huele a tierra mojada y a jabón de bebé. Por dentro tiene bordado: “Siempre vuelvo”.»                             | Algo que abriga a quien llora. |

## **16.3 Etapas de deformación de Eco**

Eco tiene 5 etapas. Sube una cada vez que escapas de la alcantarilla con «lo que late»; si el Ahogado te alcanza, no cuenta. Las etapas se reinician cada partida, y cada una se desbloquea como skin la primera vez que la ves.

| Etapa | Cambio                                                  | Eco dice                                 |
| :---- | :------------------------------------------------------ | :--------------------------------------- |
| 1     | Cuello largo.                                           | «Volviste.»                              |
| 2     | Cabeza ladeada.                                         | «¿Así se ve mejor?»                      |
| 3     | Manchas de humedad, como de agua estancada.             | «Huelo a piscina.»                       |
| 4     | Extremidades de más.                                    | «Para cargar más cosas.»                 |
| 5     | Segunda cabeza con la cara borrosa, como la de la foto. | «¿Por qué me miras así? Así me hiciste.» |

# **Anexo: valores para Config.ts**

Todos los números de este documento, incluidos los de abajo, son valores de arranque para afinar en playtests.

`-- Ciclo (segundos)`

`DAY1_LENGTH = 480, DAY_LENGTH = 360, DUSK_WARNING = 45,`

`NIGHT1_LENGTH = 120, NIGHT_BASE = 150, NIGHT_PER_NIGHT = 6, NIGHT_MAX = 240,`

`DAWN_SUMMARY = 12, NIGHT_LOOT_MULT = 1.5,`

`-- Hijo`

`SON_SPEED_MIN = 13, SON_SPEED_MAX = 24, SON_DETECT_MIN = 40, SON_DETECT_MAX = 90,`

`SON_DAMAGE = 50, SON_EXTRA_PER_PLAYERS = 3,`

`-- Piedad (suave, sin tope duro de días secos)`

`PITY_HOLE_BASE = 0.01, PITY_HOLE_STEP = 0.015, PITY_HOLE_CAP = 0.10,`

`PITY_FLASH_BASE = 0.08, PITY_FLASH_STEP = 0.10, PITY_FLASH_CAP = 0.60,`

`PITY_MAX_PER_DAY = 2, PITY_FLASH_ERR_PER_DAY = 5,`

`-- Mazo`

`DECK_NIGHT_CARD_FROM = 3, DECK_NIGHT_CARD_CHANCE = 0.5, DECK_LERP_FROM = 4, DECK_LERP_SPAN = 8,`

`-- Muerte`

`BUNDLE_LIFETIME = "nextDusk", CRACK_REPAIR_COST = 0.40, CRACK_SELF_HEAL_NIGHTS = 2,`

`GRIETAS_MAX = 3, GRIETA_HEAL_NIGHTS = 3, SPIRAL_SELL_BONUS = 0.5, BUNDLE_RESCUE_BONUS = 0.25,`

`-- Economía`

`RETURN_REWARD_BASE = 150, RETURN_REWARD_STEP = 25, SON_ENTER_PER_MISSING_PART = 0.25,`

`DAWN_BONUS_BASE = 40, DAWN_BONUS_PER_NIGHT = 10, STREAK_BONUS_STEP = 0.10, STREAK_BONUS_CAP = 0.50,`

`-- Medidor Verdad/Víctima`

`VERDAD_METER_MIN = -100, VERDAD_METER_MAX = 100, VERDAD_THRESHOLD = 30,`

`-- Visitante y coop`

`VISITOR_BELIEVE_TO_UNLOCK = 3, VISITOR_REQUESTS_NEEDED = 5, MAX_PLAYERS = 6,`
