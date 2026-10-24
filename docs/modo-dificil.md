# **Cazadores de Objetos Perdidos — Modo difícil**

## _El hijo que aprende: supervivencia sin final_

Para Tuysh (desarrollo) y Paco (texto) · Diseño del modo difícil · 23 de octubre de 2026

Todos los números de este documento, incluidos los del anexo, son valores de arranque para afinar en playtests.

Cómo leer este documento: es un modo aparte y no canon. Usa el mapa, la tienda, el refugio, Eco, los objetos y las claves del documento de diseño principal; aquí solo se describe lo que cambia. Los nombres en MAYÚSCULAS\_CON\_GUION son claves que van dentro de Config.HardMode (anexo final).

Regla de escritura que se respeta en todo el documento y en cualquier texto del modo: Sol es una cosa. Nunca «él» ni «ella» y sin adjetivos con género.

# **0\. Resumen**

- Dos fases en una sola partida. Primero se juega como el modo normal (devolver los 8 objetos a Sol); al entregar el 8.º, Sol muere y la meta cambia a sobrevivir. El récord son las noches sobrevividas.
- La noche ocupa del 60 % al 75 % del ciclo, y el hijo, ahora en cuatro patas, caza todo el tiempo en cinco fases con respiros cortos.
- El hijo aprende tus hábitos con un mapa de calor por partida (dónde cavas, por dónde vas, dónde te escondes y a qué hora vuelves) y lo avisa con un mensaje. El aprendizaje tiene tope.
- El ruido delata y el silencio esconde. Para responder hay señuelos, bengalas, trampas y lugares altos.
- En la fase de supervivencia el hijo puede entrar al refugio el 80 % de las noches (30 % con el refugio al máximo), la lámpara falla y el dinero se gasta en vendas, velas y reparaciones.
- Cada \~3 noches entra una regla nueva, hay mini-jefes en las noches 10, 15 y 20, y cada captura explica cómo te encontró, para que reintentar se sienta justo.

# **1\. Estructura de la partida**

Fase 1 · Caza de objetos. Se ve y se juega como el modo normal: cavar, vender, mejorar y devolver los 8 objetos perdidos a Sol, pero con el hijo y las reglas de este documento. La piedad del modo normal se multiplica ×1.5 (HARD\_PITY\_MULT) para compensar los días más cortos; la meta es que el 8.º objeto llegue entre la Noche 10 y la 14\. En este modo no hay fragmentos, Carta, Ojo ni finales del modo normal.

El momento del 8.º objeto. El Final 1 del modo normal no se usa aquí: entregar el 8.º objeto es el inicio de la fase de supervivencia. Sale esta pantalla, en este orden:
1. «Sol murió.» en grande, sobre negro, con la mesa vacía al fondo.
2. «Gracias por devolver todo. Ya no queda nada que buscar.»
3. «Ahora la meta es otra: sobrevive todas las noches que puedas.»

Las tres líneas están en HardMode.Texts.SolDeath (anexo). La noche siguiente ya es de la Fase 2, y el HUD cambia «Objetos 8/8» por «Récord: N noches».

Fase 2 · Supervivencia. Ya no hay objetos perdidos ni final. Se juega hasta tener las 3 grietas abiertas. El récord cuenta todas las noches sobrevividas de la partida, incluidas las de la Fase 1\.

# **2\. Ciclo día/noche**

La noche crece en las primeras noches, no desde el inicio: la Noche 1 enseña y desde la Noche 6 ya aprieta. Desde el Día 2 el ciclo completo dura 540 s (HARD\_CYCLE\_LENGTH).
- Día 1: 300 s fijos (HARD\_DAY1\_LENGTH), para aprender y comprar la Puerta.
- Parte de noche del ciclo: min(0.75, 0.60 \+ 0.03 × (N − 1)). Noche 1 \= 60 % (324 s), Noche 3 \= 66 % (356 s), Noche 6 en adelante \= 75 % (405 s de noche y 135 s de día).
- Aviso de atardecer: 30 s. Anuncia las condiciones de la noche, el estado de la lámpara y, en la Fase 2, si el hijo puede entrar al refugio. La tienda sigue abierta durante el aviso.
- Amanecer: 8 s de resumen (noche, racha y lo que aprendió el hijo). Se puede saltar.

# **3\. El hijo en cuatro patas**

Es el mismo hijo con otra forma: camina y corre en cuatro patas (animación nueva) y su caja de colisión es más baja (1.8 studs de alto en vez de 5). Pasa por huecos bajos, pero no sube escaleras ni lugares altos. Nunca «pierde interés»: siempre está en una de las fases de caza.
- Velocidad: 15 \+ 0.4 × N, tope 25 (Noche 1 \= 15.4, Noche 10 \= 19, Noche 20 \= 23). El jugador va de 16 a 22 con mejoras, así que desde la Noche 18 lo salvan el silencio, los escondites y las herramientas, no correr.
- Detección por vista: 50 \+ 2 × N studs, tope 100\. Con la lámpara encendida te ve al doble de distancia.
- Embestida: se agacha 0.6 s (gruñe y el pasto se aplana), corre en línea recta al doble de su velocidad durante 1.2 s y golpea por 50\. Si falla (te mueves de lado o choca con algo), queda aturdido 2.5 s: es la ventana para huir. Enfriamiento de 8 s.
- Después de golpearte se aleja 6 s (HUNT\_HIT\_RETREAT): un golpe nunca se encadena con otro. La salud del jugador es la del modo normal (100 a 175).

## **Fases de caza**

| Fase              | Qué hace                                                                                                         | Duración y salida                                                                       |
| :---------------- | :--------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| Acecho            | Te sigue a 30–50 studs sin atacar. Se oye la respiración y se mueve el pasto.                                    | 15–30 s. Pasa a persecución si te ve a menos de 30 studs o si haces ruido fuerte cerca. |
| Persecución       | Corre hacia ti y usa la embestida.                                                                               | Hasta que te pierde de vista y de oído 4 s seguidos.                                    |
| Pérdida de rastro | Se detiene, olfatea y aúlla. Es el primer respiro corto.                                                         | 4 s.                                                                                    |
| Búsqueda          | Va a tu último punto visto y luego revisa lo que aprendió: último escondite, rutas comunes y puerta del refugio. | 25–35 s. Si te encuentra, persecución; si no, respiro.                                  |
| Respiro           | Se va al borde del mapa y no caza; se oye lejos.                                                                 | 12–20 s; luego vuelve al acecho.                                                        |

# **4\. El hijo aprende: mapa de calor**

Cada partida guarda un mapa de calor sencillo: una cuadrícula de celdas de 8 × 8 studs con cuatro capas. Se borra al empezar una partida nueva. En coop hay un solo mapa por servidor, así que el hijo aprende los hábitos del grupo.
- Excavación: \+1 por cada golpe de pala en la celda.
- Rutas: \+1 por cada segundo que un jugador pasa caminando o corriendo por la celda.
- Escondites: \+1 cada vez que alguien queda oculto en ese escondite (cada escondite tiene un id).
- Regreso: la hora del reloj del juego a la que cada jugador entra al refugio, por noche.

Al amanecer todas las capas pierden 15 % (HEAT\_DECAY): los hábitos viejos se olvidan y cambiar de rutina funciona. El hijo aprende algo cuando una capa pasa un umbral, y lo avisa en ese momento con un mensaje en el centro de la pantalla (3 s, con sonido). El efecto empieza en la siguiente fase de búsqueda, nunca en medio de una persecución.

| Mensaje                       | Se aprende cuando                                                      | Qué hace después                                                                                            |
| :---------------------------- | :--------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- |
| «Aprendió tu ruta»            | Una franja de celdas suma 60 s de paso en las últimas 2 noches.        | Patrulla esa ruta durante el acecho y la búsqueda.                                                          |
| «Aprendió tu escondite»       | Usas el mismo escondite 2 veces.                                       | Lo revisa primero en cada búsqueda. A la 3.ª vez lo rompe y deja de servir en esa partida.                  |
| «Aprendió a qué hora vuelves» | Entras al refugio dentro de la misma hora del reloj 2 noches seguidas. | La noche siguiente espera en la puerta del refugio a esa hora (máximo 30 s).                                |
| «Aprendió dónde cavas»        | Una zona suma 30 golpes de pala en un día.                             | Pasa por ahí al empezar cada noche.                                                                         |
| «Aprendió a esperar abajo»    | Te subes al mismo lugar alto 2 veces.                                  | Espera debajo 20 s y luego se va a buscar en otro lado.                                                     |
| «Ya no cree en el ladrido»    | Usas el mismo tipo de señuelo 3 veces en una noche.                    | Ese señuelo solo lo atrae el 50 % de las veces hasta el amanecer.                                           |
| «Aprendió que te encierras»   | Pasas más del 70 % de la noche en el refugio 2 noches seguidas.        | Fase 1: intenta romper una parte del refugio esa noche. Fase 2: \+15 puntos a la probabilidad de que entre. |

Tope de aprendizaje: hay como máximo 2 \+ floor(N / 6\) aprendizajes activos (tope 5, HEAT\_MAX\_ACTIVE) y cada uno caduca si no se refuerza en 3 noches. Ninguno se activa antes de la Noche 3\. Así las noches tardías son difíciles pero no imposibles: siempre queda una ruta, un escondite y una hora que el hijo no conoce.

# **5\. Sonido y señales**

Todo lo que hace ruido crea un evento de sonido con un radio. Si el hijo está dentro del radio, va hacia ahí (en acecho o búsqueda) o te ubica (en persecución).
- Mucho ruido: cavar (40 studs por golpe), comerciar en la tienda o con el Cartero (35, suena la campana), encender una bengala (60) y correr (25).
- Poco ruido: caminar (10) y abrir la puerta del refugio (20).
- Para esconderse: agacharse (3), quedarse quieto (0) y apagar la lámpara. Agachado, quieto 2 s, con la lámpara apagada, a más de 8 studs y sin línea de vista, el hijo no te detecta aunque pase cerca.
- Señales del hijo: respiración (se oye a 40 studs, más fuerte en acecho), pasos de cuatro patas (ritmo de galope en persecución), pasto que se mueve (se ve a 30 studs) y parpadeo de la lámpara cuando está a menos de 20 studs. Antes de cualquier ataque hay al menos una de estas señales con 1 s o más de anticipación.

# **6\. Herramientas contra el hijo**

| Herramienta              | Cómo funciona                                                                                                              | Límite y costo                                                                                                      |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| Ladrido de Eco           | Mantén R: Eco corre a donde apuntas y ladra. Atrae al hijo 8 s.                                                            | Gratis. Enfriamiento de 60 s. Cuenta como señuelo.                                                                  |
| Radio                    | Se coloca en el suelo y suena 15 s. Atrae al hijo desde 50 studs.                                                          | 60\. 3 cargas.                                                                                                      |
| Lanzables (lata, piedra) | Hacen ruido de 30 studs donde caen.                                                                                        | Lata: 5 en la tienda. Piedras: sueltas en el campo. Máximo 5 en la bolsa.                                           |
| Bengala                  | Luz roja de 10 s: el hijo no se acerca a menos de 12 studs. Si le pega, lo aturde 1.5 s. Hace ruido (60).                  | 40\. Máximo 3 en la bolsa.                                                                                          |
| Trampa (cepo)            | Lo inmoviliza 3 s. Después aprende dónde está y la rodea.                                                                  | 80\. Máximo 2 colocadas a la vez.                                                                                   |
| Lugares altos            | Torre con escalera junto al refugio y 3 lugares altos fijos en el mapa, marcados con una escalera. El hijo no puede subir. | Torre: 300\. Aguantan 40 s; luego crujen y a los 60 s te tiran. Con 2 usos del mismo lugar aprende a esperar abajo. |

# **7\. Fase 2: supervivencia**

## **El refugio ya no es seguro**

Al atardecer se tira si el hijo puede entrar esa noche, con probabilidad base de 80 % (SHELTER\_BREACH\_BASE). Si sale, suena una sirena, las luces del refugio parpadean 3 veces y aparece «Esta noche puede entrar». Entra en un momento al azar entre el 30 % y el 80 % de la noche, y la Alarma avisa 5 s antes. Estas mejoras del refugio bajan la probabilidad y se venden desde la Fase 1:
- Puerta de metal (400): −15 puntos.
- Tablones en las ventanas (300): −10 puntos.
- Cerca reforzada (350): −10 puntos.
- Generador propio (500): −15 puntos. Además evita el apagón del refugio (Noche 14 en adelante).

Con las cuatro, la probabilidad queda en 30 % (SHELTER\_BREACH\_MIN). Adentro siempre hay contrajuego: 3 escondites (armario, bajo el escritorio y el ducto) y 2 salidas (ventana trasera y trampilla a la alcantarilla). Los escondites del refugio también entran al mapa de calor, y cada salida se usa una vez por noche.

## **Economía: vendas y velas**

Ya no hay objetos perdidos que buscar: se cava y se vende para tres cosas, que son vendas, velas y reparar mejoras agrietadas. Las mejoras de la Fase 1 se quedan; la tienda deja de vender Pala, Detector y Mochila.
- Venda: 25\. Cura 35 en 3 s, y te deja quieto mientras te curas.
- Vela: 20\. Dura \~90 s (CANDLE\_BURN\_TIME), alumbra 15 studs y no hace ruido. Se lleva en la mano o se deja en el suelo.
- Reparar una mejora agrietada: 40 % del costo de su último nivel.
- Venta: usa el multiplicador del modo normal hasta la Noche 12; desde la Noche 13 baja 5 % por noche, con tope de −40 % (sección 8).

## **La lámpara falla**

La lámpara tiene un estado por noche, que se anuncia en el aviso de atardecer («Lámpara: estable», «Lámpara: falla» o «Lámpara: muerta») para que el jugador compre velas antes de que cierre la tienda. Cada apagón avisa con 2 s de parpadeo y zumbido; el parpadeo que avisa que el hijo está cerca no zumba, así no se confunden.
- Estable (50 %): se apaga 5 s cada 90–120 s.
- Falla (35 %): se apaga 10–15 s cada 40–60 s.
- Muerta (15 %): no prende en toda la noche. Desde la Noche 20 sube a 25 % y Estable baja a 40 %.

## **Captura**

Ser atrapado cuesta una vida y una mejora, con el sistema de grietas del modo normal como regla. Aplica en las dos fases:
- Cada captura abre una grieta. Con 3 grietas abiertas termina la partida y se guarda el récord.
- Una mejora al azar (incluidas las del refugio) queda agrietada: pierde un nivel efectivo o, si es del refugio, la mitad de su reducción. Nunca se pierde para siempre: se repara con dinero (40 % de su último nivel) o sola tras 3 noches seguidas sin captura.
- Una grieta se cierra cada 4 noches seguidas sin captura (GRIETA\_HEAL\_NIGHTS\_HARD).
- Red contra espirales: después de dos capturas seguidas, al día siguiente vendas y velas cuestan la mitad y el hijo no aprende nada nuevo esa noche.
- Despiertas en el refugio al amanecer con 50 % de salud. Lo que llevabas cae en un bulto, como en el modo normal.

# **8\. Escalada noche por noche**

Contra la monotonía: cada \~3 noches entra una regla nueva y se queda. Las condiciones de noche del modo normal (Roja, Ciega, De Muchos, Silenciosa, De Ecos) también se juntan. Todo aplica en las dos fases, salvo lo que toca la entrada del hijo al refugio, que es de la Fase 2\.

| Noche | Qué entra                                | Cómo se juega                                                                                                                                                       |
| :---- | :--------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1     | El hijo en cuatro patas, siempre cazando | Noche al 60 %. Sin condiciones. El mapa de calor ya graba, pero todavía no aprende.                                                                                 |
| 2     | Embestida y sonido completo              | El hijo usa la embestida y todo el ruido cuenta.                                                                                                                    |
| 3     | Primer aprendizaje                       | Hasta 2 aprendizajes activos. Empiezan las notas de Sol sobre tus hábitos.                                                                                          |
| 4–5   | Condiciones apiladas                     | Siempre hay 1 condición de noche; desde la Noche 5, 30 % de doble.                                                                                                  |
| 6     | Niebla                                   | La noche llega al 75 %. Una de cada dos noches hay niebla: ves a 30 studs y el hijo se guía más por el oído.                                                        |
| 7–8   | Rastro de olor                           | Con la bolsa a más de la mitad dejas un rastro que el hijo sigue durante 20 s. Vender borra el rastro.                                                              |
| 9     | Manada                                   | Aparece un segundo hijo, más chico: 20 % más lento, daño 25, huye de la luz y no entra al refugio.                                                                  |
| 10    | Mini-jefe: El que no duerme              | En la primera mitad de la noche no hay respiros. Sobrevivir da 200 y el título de la Noche 10\.                                                                     |
| 11–12 | Falso amanecer                           | 20 % por noche: al 85 % de la noche el cielo aclara y suena el amanecer, pero el sol sale del lado equivocado. Quien sale del refugio se encuentra al hijo.         |
| 13    | Menos dinero                             | La venta baja 5 % por noche, con tope de −40 %.                                                                                                                     |
| 14    | Apagón del refugio                       | Una de cada 3 noches el refugio se queda sin luz. Se arregla con 3 golpes al generador de afuera, a oscuras y con ruido de pala (40). El Generador propio lo evita. |
| 15    | Mini-jefe: El Imitador                   | Imita el ladrido de Eco, la puerta del refugio y tus pasos. Sobrevivir da el título de la Noche 15\. Desde la Noche 16, 25 % de que imite cada noche.               |
| 16–17 | Eco falso y puerta falsa                 | Un Eco falso ladra lejos (el real lleva la luz del collar). Una segunda puerta del refugio aparece en la niebla a 40 studs (sin luz fluorescente).                  |
| 18–19 | Escasez de velas y pacto                 | La tienda vende máximo 3 velas por día. Al atardecer se ofrece el pacto: \+300 ahora a cambio de que esa noche la lámpara esté muerta.                              |
| 20    | Mini-jefe: El Hijo Mayor                 | Doble de tamaño, embiste 3 veces seguidas y rompe un lugar alto por noche. Sobrevivir da el título de la Noche 20\.                                                 |
| 21–24 | Cazadores rotativos y aprende más        | Cada noche el hijo es una variante (lista abajo). Los aprendizajes caducan en 4 noches y sus umbrales bajan 25 %.                                                   |
| 25+   | Todo junto                               | Cada noche suma una regla al azar de las anteriores (nunca la misma dos noches seguidas). Un mini-jefe al azar cada 5 noches.                                       |

Variantes de cazador (Noche 21 en adelante, una por noche, anunciada al atardecer):
- Rastreador: sigue el rastro de olor con cualquier peso de bolsa y oye ×1.5.
- Acechador: no se ve a más de 20 studs, pero su respiración se oye el doble de lejos.
- Embestidor: embiste cada 4 s, pero queda aturdido 3 s cada vez que falla.
- Paciente: sus búsquedas duran 60 s y espera en la puerta del refugio aunque no lo haya aprendido.

# **9\. Mazo de eventos del modo difícil**

Usa las reglas del mazo del modo normal: una carta por día, bolsa sin repetidos, enfriamiento en días y no dos fuertes seguidos. Estas cartas solo existen en este modo y se mezclan con las del juego base que no dependen de la historia.

| Evento              | Noche mín. | Peso | Enfriamiento (días) | Efecto                                                                                               | Recompensa                                  |
| :------------------ | :--------- | :--- | :------------------ | :--------------------------------------------------------------------------------------------------- | :------------------------------------------ |
| Huellas frescas     | 3          | 8    | 3                   | Al amanecer se ven las huellas que dejó el hijo anoche: muestran su ruta.                            | Información: ves qué rutas tuyas ya conoce. |
| Escondite nuevo     | 3          | 7    | 3                   | Aparece en el campo un escondite sin historial.                                                      | Un escondite que el hijo no conoce.         |
| Caja de bengalas    | 4          | 6    | 5                   | Una caja con 3 bengalas cae en la zona con más calor del mapa.                                       | 3 bengalas gratis si te arriesgas.          |
| Lluvia ruidosa      | 4          | 7    | 3                   | Todo el ruido baja 50 %, pero tampoco oyes la respiración del hijo.                                  | Venta ×1.2 ese día.                         |
| Cacería al mediodía | 5          | 5    | 4                   | El hijo sale 60 s a mitad del día.                                                                   | 150 si nadie es atrapado.                   |
| Mapa borrado        | 6          | 4    | 6                   | El hijo olvida su aprendizaje más fuerte.                                                            | Un respiro de hábitos.                      |
| Ofrenda             | 6          | 5    | 5                   | Si dejas 100 en la mesa, esa noche el hijo no entra al refugio.                                      | Una noche segura a cambio de dinero.        |
| Silencio total      | 8          | 5    | 4                   | Sin sonido ambiente: tus pasos suenan 50 % más, pero las señales del hijo se oyen el doble de lejos. | Bono del amanecer ×1.3.                     |
| Vendedor nocturno   | 9          | 5    | 5                   | A mitad de la noche abre 60 s una tienda lejos del refugio.                                          | Velas y vendas a mitad de precio.           |
| Nido de crías       | 11         | 4    | 6                   | Esa noche hay 2 hijos chicos de manada en vez de 1\.                                                 | Bono del amanecer ×1.5.                     |
| La noche larga      | 14         | 4    | 6                   | La noche dura 60 s más.                                                                              | Bono del amanecer ×1.5.                     |
| Cielo rojo          | 16         | 3    | 7                   | El hijo va 10 % más rápido y no hay respiros, pero la luz roja deja ver todo el mapa.                | Venta ×1.5 al día siguiente.                |

# **10\. Notas de Sol sobre tus hábitos**

Cada amanecer, desde la Noche 3, aparece en la mesa una nota de Sol que se burla de un hábito que detectó el mapa de calor. Después de que Sol muere, las notas siguen apareciendo con la misma letra. Son plantillas: el juego llena los campos con datos de la partida, así que dos partidas nunca se leen igual. No cargan historia.

Campos: {zona} (la zona con más calor de la capa elegida), {zona\_fria} (la que menos pisas), {escondite}, {lugar\_alto}, {hora} (reloj del juego), {veces}, {segundos}, {noche}, {record} y {velas}.

Reglas: se elige el hábito con más calor relativo; una línea no se repite en 5 noches; si no hay datos suficientes sale una línea general (la 9 o la 18). Líneas de muestra:
1. «Otra vez en {zona}. Ya cavaste ahí {veces} veces. Ya lo sabe.»
2. «Te escondes en {escondite} como si fuera tuyo. Ya no lo es.»
3. «Vuelves al refugio a las {hora}. Siempre a las {hora}. Alguien te espera en la puerta.»
4. «El camino de {zona} ya está gastado de tanto que lo pisas.»
5. «{veces} veces en {escondite}. Busca otro lugar para tener miedo.»
6. «Cuando te asustas, corres hacia {zona}. Lo vi. Lo vio.»
7. «Subes a {lugar\_alto} y esperas. Abajo también se puede esperar.»
8. «Eco ladró {veces} veces anoche. Ya no le cree.»
9. «Noche {noche}. Sigues aquí. Qué terquedad.»
10. «Cavas más cuando llueve. Lo anotó.»
11. «Tu bolsa pesa. Huele a todo lo que juntaste.»
12. «Siempre prendes la lámpara en {zona}. Ahí te encuentra.»
13. «Otra vez la trampa en {zona}. Ya camina alrededor.»
14. «Vendes y sales corriendo. La campana de la tienda se oye lejos.»
15. «Nunca vas a {zona\_fria}. Por eso ahí no hay nada que aprender. Todavía.»
16. «Te quedan {velas} velas. Cuéntalas otra vez.»
17. «Siempre la misma salida del refugio. Hoy la miró mucho tiempo.»
18. «Récord: {record}. Esta noche no lo vas a romper. O sí.»
19. «Anoche te quedaste {segundos} segundos sin moverte en {escondite}. Contó cada uno.»
20. «Te agachas cuando pasa cerca. Ya aprendió a mirar abajo.»

# **11\. Bucle de reintento**

- Reinicio rápido: en la pantalla final, el botón «Otra vez» empieza una partida nueva en la Noche 1, en el mismo servidor, en menos de 10 s.
- Cómo te encontró: cada captura y la pantalla final lo explican en una línea («Oyó tu pala en {zona}», «Revisó tu escondite: {escondite}», «Te esperó en la puerta a las {hora}», «Te vio por la lámpara»), con un minimapa de su ruta en los últimos 20 s y la lista de lo que había aprendido.
- Fantasma de tu mejor partida: una silueta translúcida repite tu ruta de esa misma noche en tu mejor partida. Se puede apagar.
- Títulos y marcas: Noche 10 «Insomnio», Noche 15 «Presa difícil» y Noche 20 «Noche eterna». Se ven junto al nombre y en el lobby.
- Tablas de récord: noches sobrevividas (global, amigos y semanal), y una tabla aparte de puntaje para partidas con modificadores.
- Modificadores opcionales: se eligen antes de empezar y multiplican el puntaje (puntaje \= noches × producto de modificadores). Sin lámpara ×1.5, Sin Eco ×1.3 y Sin respiros ×1.4. Se pueden juntar: con los tres, ×2.73.

# **12\. Reglas contra el campeo**

- Refugio: pasar más del 70 % de la noche adentro dos noches seguidas activa «Aprendió que te encierras» (sección 4).
- Lugares altos: aguantan 40 s, crujen y a los 60 s te tiran. El mismo lugar alto no se puede usar dos noches seguidas.
- Escondites: el tercer uso en una partida lo rompe. Dentro de uno no se puede estar más de 45 s seguidos: el hijo empieza a olfatear cerca y a los 60 s lo revisa.
- Zonas que el hijo no alcanza: todo punto al que su ruta no llega se marca como zona fría. Quedarse ahí más de 10 s quita 5 de salud por segundo, con aviso en pantalla (escarcha).
- Inactividad: 90 s sin ninguna acción fuera del refugio marcan al jugador como ausente, y esa partida no entra a las tablas.
- Coop: si varios jugadores están escondidos, el hijo va primero por el que hizo más ruido en los últimos 30 s.

# **13\. Justicia y anti-trucos**

Revisiones que cada cambio de números tiene que seguir cumpliendo:
- Todo ataque tiene antes al menos una señal de 1 s o más (sección 5).
- La embestida siempre se puede esquivar de lado: va en línea recta y su cono es de 15°.
- El hijo nunca aparece a menos de 40 studs de un jugador ni a su espalda fuera de su vista.
- Después de un golpe se aleja 6 s: nunca hay dos golpes seguidos.
- Lo que aprende se avisa en pantalla, aplica desde la siguiente búsqueda, tiene tope y caduca (sección 4).
- El estado de la lámpara y si el hijo puede entrar se anuncian al atardecer, con la tienda todavía abierta.
- Dentro del refugio siempre queda al menos 1 escondite sin romper y 1 salida libre.
- Si el hijo se atora más de 3 s en la geometría, reaparece en el borde del mapa, nunca junto a un jugador.
- El servidor manda: velocidad, posición, uso de herramientas y noches sobrevividas se validan en el servidor, y las tablas solo aceptan partidas validadas.
- Topes de herramientas para que no se apilen: 2 trampas, 3 bengalas, 5 lanzables y 1 señuelo activo por jugador.

# **14\. Rendimiento**

- Mapa de calor como cuadrícula: celdas de 8 studs. Un mapa de 512 × 512 studs son 64 × 64 \= 4,096 celdas × 4 capas de 1 byte \= 16 KB en un buffer de Luau. Hay uno por servidor y vive solo en el servidor.
- Muestreo: la posición de cada jugador se registra una vez por segundo; los golpes de pala y los escondites se registran como eventos.
- Consultas baratas: al atardecer y al empezar cada búsqueda se calculan y se guardan las 5 celdas más calientes de cada capa. El hijo nunca recorre la cuadrícula en cada frame.
- Ruta del hijo: PathfindingService cada 0.5 s en persecución y cada 2 s en las demás fases. La manada usa movimiento simple hacia su objetivo.
- Sonido: los eventos de ruido van a una cola que el hijo revisa 5 veces por segundo.
- Red: al cliente solo le llegan los mensajes de aprendizaje y, en la pantalla final, las 3 celdas clave y la ruta de 20 s.
- Fantasma: 1 muestra cada 2 s por noche de la mejor partida, guardada en el DataStore del jugador.

# **15\. Métricas para playtests**

| Métrica                                            | Meta                    | Si sale mal                                                           |
| :------------------------------------------------- | :---------------------- | :-------------------------------------------------------------------- |
| Noche promedio en que termina la partida           | Noche 14–18             | Ajustar HARD\_SON\_SPEED\_STEP o mover filas de la escalada.          |
| Partidas que llegan a la Fase 2                    | 50–70 %                 | Ajustar HARD\_PITY\_MULT.                                             |
| Abandono en la pantalla «Sol murió»                | \< 10 %                 | Acortar la pantalla o el tiempo antes de poder seguir.                |
| Capturas por «te esperó en la puerta»              | \< 25 % de las capturas | Subir el umbral de la hora de regreso o bajar DOOR\_WAIT\_MAX.        |
| Capturas sin señal previa (reportes o grabaciones) | 0                       | Revisar las señales de esa fase de caza.                              |
| Escondites distintos usados por noche              | ≥ 2 por jugador         | Sumar escondites o bajar HEAT\_HIDE\_BREAK.                           |
| Compra de velas en noches con lámpara muerta       | \> 70 %                 | Hacer más visible el aviso del atardecer.                             |
| Dos capturas seguidas                              | \< 15 % de las partidas | Reforzar la red contra espirales (precios o días sin aprendizaje).    |
| Jugadores que pulsan «Otra vez» al terminar        | \> 60 %                 | Hacer más clara la línea de «cómo te encontró» y acortar el reinicio. |
| Partidas con al menos un modificador               | 10–25 %                 | Revisar los multiplicadores de los modificadores.                     |

# **Anexo: valores para Config.luau**

Todo va dentro de Config.HardMode. Las claves que no aparecen aquí usan el valor del modo normal.

`HardMode = {`

`-- Ciclo (segundos)`

`HARD_DAY1_LENGTH = 300, HARD_CYCLE_LENGTH = 540,`

`NIGHT_SHARE_START = 0.60, NIGHT_SHARE_STEP = 0.03, NIGHT_SHARE_MAX = 0.75,`

`HARD_DUSK_WARNING = 30, HARD_DAWN_SUMMARY = 8,`

`-- Hijo`

`HARD_SON_SPEED_BASE = 15, HARD_SON_SPEED_STEP = 0.4, HARD_SON_SPEED_MAX = 25,`

`HARD_SON_DETECT_BASE = 50, HARD_SON_DETECT_STEP = 2, HARD_SON_DETECT_MAX = 100,`

`HARD_SON_DAMAGE = 50, HARD_SON_HITBOX_HEIGHT = 1.8, HUNT_HIT_RETREAT = 6, STUCK_RESPAWN_TIME = 3,`

`CHARGE_WINDUP = 0.6, CHARGE_DURATION = 1.2, CHARGE_SPEED_MULT = 2, CHARGE_STUN = 2.5, CHARGE_COOLDOWN = 8, CHARGE_CONE = 15,`

`-- Fases de caza (segundos)`

`STALK_TIME = {15, 30}, STALK_DISTANCE = {30, 50}, CHASE_LOSE_TIME = 4,`

`TRACK_LOST_TIME = 4, SEARCH_TIME = {25, 35}, BREATHER_TIME = {12, 20},`

`-- Mapa de calor`

`HEAT_CELL_SIZE = 8, HEAT_DECAY = 0.15, HEAT_MIN_NIGHT = 3,`

`HEAT_MAX_ACTIVE_BASE = 2, HEAT_MAX_ACTIVE_EVERY = 6, HEAT_MAX_ACTIVE = 5, HEAT_EXPIRE_NIGHTS = 3,`

`HEAT_ROUTE_SECONDS = 60, HEAT_HIDE_REPEAT = 2, HEAT_HIDE_BREAK = 3, HEAT_RETURN_WINDOW_H = 1,`

`HEAT_DIG_HITS = 30, HEAT_HIGH_REPEAT = 2, HEAT_DECOY_REPEAT = 3, HEAT_CAMP_SHARE = 0.70,`

`DOOR_WAIT_MAX = 30, HIGH_WAIT_TIME = 20, DECOY_FATIGUE_CHANCE = 0.50,`

`-- Sonido (radio en studs)`

`NOISE_DIG = 40, NOISE_TRADE = 35, NOISE_FLARE = 60, NOISE_RUN = 25,`

`NOISE_WALK = 10, NOISE_DOOR = 20, NOISE_CROUCH = 3, NOISE_THROWABLE = 30,`

`HIDE_STILL_TIME = 2, HIDE_MIN_DIST = 8, BREATH_HEAR_DIST = 40, LAMP_FLICKER_DIST = 20,`

`-- Herramientas`

`ECO_BARK_COOLDOWN = 60, DECOY_LURE_TIME = 8, RADIO_COST = 60, RADIO_CHARGES = 3, RADIO_TIME = 15, RADIO_RANGE = 50,`

`CAN_COST = 5, THROWABLES_MAX = 5, FLARE_COST = 40, FLARE_TIME = 10, FLARE_RADIUS = 12, FLARE_STUN = 1.5, FLARES_MAX = 3,`

`TRAP_COST = 80, TRAP_STUN = 3, TRAPS_MAX = 2, LADDER_COST = 300, HIGH_HOLD_TIME = 40, HIGH_FALL_TIME = 60,`

`-- Fase 1`

`HARD_PITY_MULT = 1.5,`

`-- Fase 2: refugio`

`SHELTER_BREACH_BASE = 0.80, SHELTER_BREACH_MIN = 0.30, BREACH_WINDOW = {0.30, 0.80}, CAMP_BREACH_BONUS = 0.15,`

`SHELTER_UPGRADES = { MetalDoor = {400, 0.15}, WindowBoards = {300, 0.10}, StrongFence = {350, 0.10}, Generator = {500, 0.15} },`

`-- Fase 2: economía y lámpara`

`BANDAGE_COST = 25, BANDAGE_HEAL = 35, BANDAGE_TIME = 3, CANDLE_COST = 20, CANDLE_BURN_TIME = 90, CANDLE_RADIUS = 15,`

`LAMP_STATE_ODDS = { stable = 0.50, failing = 0.35, dead = 0.15 }, LAMP_STATE_ODDS_LATE = { stable = 0.40, failing = 0.35, dead = 0.25 },`

`LAMP_LATE_FROM = 20, LAMP_FLICKER_WARN = 2,`

`-- Captura`

`GRIETAS_MAX = 3, GRIETA_HEAL_NIGHTS_HARD = 4, CRACK_REPAIR_COST = 0.40, CRACK_SELF_HEAL_NIGHTS = 3,`

`-- Escalada`

`SELL_DROP_FROM = 13, SELL_DROP_STEP = 0.05, SELL_DROP_MAX = 0.40, FALSE_DAWN_CHANCE = 0.20, MIMIC_CHANCE = 0.25,`

`PACK_FROM = 9, PACK_SPEED_MULT = 0.80, PACK_DAMAGE = 25, BOSS_NIGHTS = {10, 15, 20}, BOSS_EVERY_LATE = 5,`

`BLACKOUT_FROM = 14, BLACKOUT_EVERY = 3, GENERATOR_HITS = 3, PACT_MONEY = 300, CANDLES_PER_DAY_LATE = 3,`

`-- Reintento y anti-campeo`

`MOD_NO_LAMP = 1.5, MOD_NO_ECO = 1.3, MOD_NO_BREATHERS = 1.4, AFK_TIME = 90,`

`HIDE_MAX_TIME = 45, HIDE_CHECK_TIME = 60, COLD_ZONE_TIME = 10, COLD_ZONE_DAMAGE = 5,`

`-- Textos`

`Texts = {`

    `SolDeath = "Sol murió.\nGracias por devolver todo. Ya no queda nada que buscar.\nAhora la meta es otra: sobrevive todas las noches que puedas.",`

`},`

`}`
