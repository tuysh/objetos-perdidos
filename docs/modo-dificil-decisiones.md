# Modo difícil: decisiones que corrigen el plan

`docs/modo-dificil-plan.json` es el plan por rebanadas, y la clave `critics` de ese archivo trae lo que encontraron los críticos. **Este archivo manda sobre el plan** donde los dos choquen. Lo que dice "a confirmar" es un valor por defecto que el diseñador puede cambiar después.

## Arquitectura

1. **El modo es fijo por servidor; no se cambia en vivo.** No hay `_G.forceMode` ni `Run.forceMode`, y ningún sistema necesita ser idempotente para cambiar de modo.
   - El modo sale del TeleportData del primer jugador (`mode`, con lista blanca `normal`/`hard`), con el mismo seguro que ya tienen los modificadores en `Run.ts`.
   - **Studio** (sin TeleportData): se usa `workspace:GetAttribute("StudioMode")`. Se pone en modo edición desde la barra de comandos con `workspace:SetAttribute("StudioMode", "hard")` y queda guardado en el place. Si no hay atributo, la constante `STUDIO_MODE` de `common/shared/GameMode.ts` (`'normal'`).
   - `main.server.ts` arranca los sistemas comunes, luego espera el modo con `Run.waitForMode()` y después arranca los que dependen del modo, **cada uno dentro de `startSafely`/pcall** para que un fallo no deje el juego sin días. Esos sistemas son Creature (normal) o HardServer (difícil), Deck con su catálogo, Endings con el modo, y DayNight al final, para que el día 1 ya use la duración del modo.
   - No hay `markReady`. En el modo normal, el día 1 empieza al llegar el primer jugador en vez de antes; se acepta y se deja escrito.
   - `main.client.ts`: un vigilante de `readWorld('Mode')` arranca `startHardClient()` una sola vez.
2. **`game/shared/Rules.ts` se crea en la rebanada 1**, como `NORMAL_RULES` y `HARD_RULES` mínimos; las rebanadas siguientes le agregan campos. Sin esto, la rebanada 1 no compila.
3. **Capas:** nada fuera de `hard/` importa de `hard/`, salvo `main.server.ts` y `main.client.ts`. Cuando un sistema normal tiene que avisar o preguntar algo al modo difícil, expone un gancho tipado (una `Signal` o una función que se asigna, como `Death.crackHook`, `Death.captionHook`, `Endings.finalHook` o el manejador del ladrido de `Companion`/`Eco`), y `HardServer` lo conecta. Se permite un `Run.isHard()` puntual dentro de un gancho mínimo, pero lo preferido es el gancho.
4. **Sin ciclos dentro de `hard/`:**
   - `hard/hunt/Hazards.ts` es un registro hoja, solo con datos (bengalas, trampas, señuelos activos: posición, radio, vencimiento) y una `Signal` `stunned`. Las herramientas escriben ahí y HardSon lee de ahí; **las herramientas nunca importan HardSon**.
   - `Hideouts` expone las señales `used` y `broken`; `Learning` se suscribe y llama `Hideouts.breakHideout(id)`. La regla del escondite vive en la rebanada hideouts-intel.
5. **Cada sistema duro se reinicia solo con su propio `Run.restarted`** (para el botón "Otra vez").
6. **Remotes:** `FinalScreen` y `FinalChoice` toman su forma definitiva en la rebanada phases-sol-death-retry (campos opcionales del modo difícil); capture-notes solo los llena. La métrica de abandono de "Sol murió" se mide **solo en el servidor**, sin remote nuevo.
7. **Rutas reales** (algunas del plan están mal): `src/game/client/hud/cards/ScreenOverlay.ts` y `src/game/client/hud/Alarm.ts`. Cada implementador verifica las rutas y líneas leyendo el código antes de usarlas, y ancla las ediciones de `Config.ts` por contenido, no por número de línea.

## Reglas del juego

8. **Ruido:** caminar = `NOISE_WALK` (10), correr = `NOISE_RUN` (25), agachado = `NOISE_CROUCH` (3), quieto = 0. No existe "sigilo". En el modo difícil se agregan **correr** (LeftShift / ButtonL3) y **agacharse** (C o LeftControl / ButtonR3); la lámpara va en **L** (y ButtonSelect). DPadUp ya está ocupado. Los multiplicadores de velocidad van en el bloque "(no está en el anexo)": `SPRINT_SPEED_MULT = 1.35`, `CROUCH_SPEED_MULT = 0.5`.
9. **Noche 1:** sin embestida y con ruido a la mitad. Embestida y ruido completo desde la Noche 2. No se aprende nada antes de `HEAT_MIN_NIGHT` (3).
10. **Velocidad y detección del hijo:** solo las fórmulas del documento, con los modificadores que el documento nombra (lámpara ×2 de vista, niebla, variantes, Cielo rojo). No se heredan los de `Son.currentSpeed` del modo normal (Roja, Víctima, sonSlow, redPeak).
11. **Respiros:** la "pérdida de rastro" cuenta como respiro para `noBreathers` y `SinRespiros`. En la Noche 10, `noBreathers` se apaga cuando `DayNight.progress() >= 0.5`.
12. **El Hijo Mayor encadena 3 embestidas**, cada una con su carga de 1 s (la señal), sin aturdimiento entre ellas. Un fallo corta la cadena y lo aturde; un golpe corta la cadena y lo hace retirarse.
13. **Aparición:** nunca a menos de 40 studs de un jugador ni a su espalda. Si no hay un punto válido, reintenta cada segundo; no hay punto de respaldo. **Guardia de golpe por jugador y para todos los cazadores:** un jugador golpeado no puede recibir otro golpe de nadie durante `HUNT_HIT_RETREAT`.
14. **Mapa de calor:** las capas de excavación, ruta y escondite pierden `HEAT_DECAY` al amanecer; la de regreso guarda horas del reloj (no conteos), así que no decae: cada noche sobrescribe la anterior. Para «30 golpes en un día» hay un contador extra `digToday` que se borra al amanecer. Los aprendizajes de excavación, escondite, regreso, lugar alto y señuelo se evalúan **en vivo** al cambiar su capa; los de ruta y encierro, al amanecer, sobre las 2 últimas noches. La "franja de ruta" se calcula con una ventana de 3×3 celdas que suma todas sus celdas; el top 5 queda solo para las consultas del hijo. La rejilla es de 96×96 celdas (`MAP_SIZE` 768).
15. **Siempre queda algo sin aprender:** nunca se rompe ni se aprende el último escondite libre, y dentro del refugio siempre queda 1 escondite y 1 salida (§13).
16. **La trampa** se rodea por una regla fija y no es uno de los 7 aprendizajes: no cuenta para el tope y no lleva mensaje.
17. **Escondite a los 45 s:** límite blando. A los 45 s el hijo empieza a olfatear cerca y a los 60 s lo revisa.
18. **Zonas frías:** se calculan bajo demanda por celda de 16 studs, con caché, al entrar un jugador a esa celda; no se precalcula todo el mapa.
19. **Mazo duro:** misma regla que el normal (si ayer salió una carta fuerte, la de hoy pesa ×0.5; no se prohíbe). Las cartas base que entran al modo difícil se listan con un comentario por carta que diga por qué no dependen de la historia. "Mapa borrado" solo llama `Learning.forgetStrongest()`.
20. **Cartero y Oculista:** las misiones de historia (carta, ojo, coleccionables, logros) se apagan en el modo difícil con `Run.rules()`. Si el Cartero comercia, ese trato hace ruido `NOISE_TRADE`.
21. **Modificadores del modo difícil:** sin desbloqueo; se eligen libremente (a confirmar). La única fuente de los multiplicadores es `Catalog` (`recordMultiplier`), porque `common/` no puede leer `Config` del juego; desviación anotada. SinEco ya vale ×1.3.
22. **Textos** (`story/hard/` es copy compartida: también la leen `Shop`, `FinalUi` y `StatsCard`, sin ciclos; no se mueve a otro sitio): `HardMode.Texts` del anexo va en `story/hard/` (regla de AGENTS §4), con las cadenas tal cual el documento y con tildes: «Sol murió.», «Récord: N noches», «Presa difícil». Las claves técnicas que no están en el anexo van en un bloque final `(no está en el anexo)`.
23. **Venda:** no se cancela al recibir daño (el documento no lo pide). Se reusan las vendas y velas que ya existen en `economy/Consumables.ts`, y se agrega `give()` para la Caja de bengalas.
24. **Lanzable:** el id interno es `LataTiro`, porque `Lata` ya es un objeto vendible; en pantalla dice "Lata".
25. **Lugar alto en el mapa:** se agrega la clave `escalera` a `src/game/shared/MapIcons.ts`.
26. **Escondites del refugio:** sus posiciones quedan dentro de `REFUGE_RADIUS` (30).
27. **Productores que el mazo necesita:** hunt-core crea `lastNightTrail` (un punto del hijo cada 2 s) y heatmap-learning crea `forgetStrongest`.
28. **Métricas:** se agrega `hard_fase2_noche`.
29. **Reparar partes del refugio en duro** cuesta `CRACK_REPAIR_COST` (0.40); en el modo normal sigue `REPAIR_COST`.
30. **Logros `hard_noche10`/`15`/`20`:** se declaran en `Catalog` desde la rebanada rules-cycle, para que no se pierdan.
31. **Título del jugador (`common/shared/PlayerTitle.ts`):** excepción anotada a la regla de `WorldState` de AGENTS §4. El atributo `Title` del Player lo usan los dos places y `common/` no puede importar de `game/`; por eso tiene su propio accesor tipado (`readTitle`/`writeTitle`/`onTitleChanged`) y ningún otro módulo usa `GetAttribute` suelto para él.
32. **Pasos en el refugio:** `Presence.stepNoise` no emite pasos dentro del refugio (sí la puerta al cruzar el borde, los golpes de pala y el comercio). Así el refugio no llena el bus de ruido con gente moviéndose y el contrajuego de la Fase 2 son los escondites, no el sonido. Desviación del §5 del documento, a confirmar con el dueño; para quitarla basta borrar `state.inRefuge ||` en `stepNoise`.
33. **Atributo `Posture` del personaje:** excepción anotada a la regla de `WorldState` de AGENTS §4, igual que `Title` (31). `common/client/animation/PlayerAnimation.ts` no puede importar de `game/`, así que lo lee con `GetAttribute` como ya lee `DigAt` y `Dreamer`; el servidor lo escribe con `writeCharacter` (`WorldState`).
34. **Aprendizajes múltiples y noche tardía:** puede haber varios aprendizajes del mismo tipo (otro escondite, otra zona de excavación, otro lugar alto, otro señuelo); ruta, encierro y regreso son uno solo. El tope cuenta aprendizajes activos y cada uno avisa al nacer. Los aprendizajes en vivo cuentan el Día N como Noche N; los del amanecer usan la noche que acaba de pasar. Desde la Noche 21 (`HEAT_LATE_*`) los umbrales de ruta y excavación valen ×0,75 y los hábitos caducan a las 4 noches en vez de 3.
35. **Notas, captura y fantasma** (a confirmar):
    - La nota diaria de hábitos es el prompt de la mesa (`OpenNote`), no el fragmento `SolNote` (ese sigue apagado con `storyOn`).
    - El minimapa de «cómo te encontró» dibuja la ruta reciente del hijo (`HardHunt.recentTrail`). Si no hay, usa el historial del jugador. Los tres puntos son celdas del dibujo, no un campo nuevo del remote.
    - El fantasma son dos partes locales, no un rig. Se guarda en `Collection` como `noche:x,z|…` (no JSON).
    - Las plantillas 10, 13 y 14 existen y no se eligen solas: no hay calor de lluvia, trampa ni trato al amanecer.
    - `hard_captura_sin_senal` se imprime en `_G.hardInvariants` y no se manda a analíticas en 0.
    - No se generaron sonidos nuevos; se reusan los del atlas.
36. **El acecho termina en persecución** (§3: «Acecho… 15–30 s», y la fase siguiente es Persecución). Al agotarse `STALK_TIME`, el hijo persigue a la presa que venía siguiendo; solo pasa a buscar si no tiene presa (todos escondidos o en el refugio). El reloj del acecho no corre mientras el hijo todavía se acerca desde lejos: empieza a contar cuando llega a su distancia de acecho (`STALK_DISTANCE` ± `STALK_SLACK`). Antes el acecho se agotaba mientras el hijo venía desde el borde del mapa y pasaba a buscar al azar, así que en la Noche 1 casi nunca perseguía ni golpeaba.
