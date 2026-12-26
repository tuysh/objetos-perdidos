# Cómo pensar en este proyecto

Este documento recoge el criterio con que se toman las decisiones en el juego, para que cualquier agente decida como lo haría quien lo diseñó y no según su gusto. Las restricciones duras están en `RULES.md` y el cómo se trabaja, en `AGENTS.md`.

---

## 1. Qué es este juego

Para la [nueva versión del capítulo 1 en Blender](../mapas/capitulo-1/README.md), piensa primero en lo que puede descubrir alguien a pie. Las vallas llevan la mirada a la casa y las huellas desvían el paso. Comprueba en cámara qué oculta cada loma antes de añadir detalle. La [dirección dreamcore](direccion-dreamcore-decisiones.md) recoge las decisiones de esta versión.

### Versión de Roblox

**Objetos Perdidos** es un juego de Roblox de terror liminal y dreamcore. Lo conocido se vuelve extraño. En el [capítulo 1](mundo-de-los-suenos.md), un sonido, una sombra o una raya blanca invitan a explorar. El mapa recuerda los pasos del grupo y siempre permite volver. Las ocho cosas de Sol abren la casa.

En supervivencia se cava, se vende y se mejora el refugio mientras el hijo caza de noche. En difícil, cada ataque se anuncia, cada nuevo hábito que aprende el hijo se comunica y siempre queda una salida.

Lo que importa, en este orden:
1. **Que la mecánica funcione y sea justa** (`docs/diseno-loop.md` §1, pilar 3 «El azar se siente justo», y `docs/modo-dificil.md` §13 «Justicia y anti-trucos»).
2. **Que el código se pueda leer y mantener por años sin IA**, en estilo Go, explícito y aburrido.
3. **Que se vea y suene coherente** con `docs/direccion-arte.md`, siempre con lo mínimo: es un MVP, con ~90 % de código y casi nada visual.

## 2. Cómo se aborda una tarea

1. **Entender antes de escribir.** Lee la sección del documento de diseño, luego el código que la toca y sigue el flujo completo: quién dispara el evento, quién lo escucha y qué ve el jugador. La mitad de los errores de este repo vinieron de suponer cómo funcionaba un sistema sin leerlo.
2. **Busca si ya existe.** Este repo ya tiene velas, vendas, grietas, bultos, votaciones, diálogos, notas, mapa con iconos, condiciones de noche y un mazo. Antes de crear algo, haz grep. Reusar es mejor que duplicar, y duplicar es mejor que una abstracción ingeniosa.
3. **El cambio más pequeño, en el lugar correcto.** Un gancho tipado en el sistema existente y la lógica nueva en su propio archivo. Si una regla cambia por modo, va en `Rules.ts`; no metas `if (hard)` repartidos por todos lados.
4. **Verifica en serio.** Compila, revisa ciclos y luego **recorre el camino a mano**: ¿quién llama la función nueva? ¿Se limpia al reiniciar? ¿El modo normal sigue igual? Lee tu propio diff como si fuera de otro.
5. **Deja el estado claro.** Di qué probaste, qué no y qué quedó a medias. Actualiza la bitácora.

## 3. Cuando el documento y el código no coinciden

- **El documento manda en el qué** (reglas y números). **El código manda en el cómo** (qué APIs existen y dónde vive cada cosa).
- Si el documento dice algo imposible o ambiguo, no lo arregles a tu manera: escoge la lectura literal, impleméntala y apúntala como "a confirmar" en el archivo de decisiones.
- Si un plan (de otro agente o tuyo) choca con el código real, **confía en el código** y corrige el plan.

## 4. Principios de diseño de juego que se respetan

En los dos modos:
- **El azar se siente justo** y **nada se pierde para siempre**: las mejoras se agrietan y se reparan, y los bultos se recuperan.
- **Contra las espirales:** si mueres dos noches seguidas, el juego afloja (en el normal, el día siguiente se vende +50 %).
- **Cooperación:** en coop la partida es compartida (una por servidor) y las decisiones de grupo pasan por `Vote`.

En el modo difícil (`docs/modo-dificil.md`), además:
- **Toda amenaza se anuncia.** Antes de un golpe hay al menos 1 s de señal (sonido, parpadeo o pasto). Un ataque sin aviso es un bug, no dificultad.
- **Información antes que castigo.** La lámpara, la entrada al refugio y las condiciones se anuncian al atardecer, con la tienda todavía abierta.
- **Lo que aprende el hijo se avisa, tiene tope y caduca.** Hay un mapa de calor por servidor.
- **Sol** es una cosa, el hijo es "el hijo" y Eco es el compañero. Los textos son cortos, secos y un poco raros, nunca chistosos ni épicos.

## 5. Estilo de código que se espera

- Una clase por sistema y un archivo por pieza. Los nombres siguen al código que ya existe: la mayoría de los identificadores van en inglés (`refuge`, `start`, `onServer`), algunos conceptos del juego en español (`grietas`, `Cartero`) y los textos siempre en español.
- Los comentarios explican el **por qué** y la regla de diseño (con sección del documento), no el qué.
- Constantes con nombre arriba del archivo y números de diseño en `Config`.
- Si dudas entre dos formas, elige **la más fácil de leer para alguien que no sabe nada**.

## 6. Señales de que vas por mal camino

- Escribes más de ~300 líneas sin compilar.
- Necesitas importar algo de `hard/` desde fuera de `hard/`.
- Agregas un `if (Run.isHard())` (o `isHardMode()` en el cliente) en un sistema normal para la tercera regla seguida: lo que necesitas es un campo en `Rules.ts` o un gancho.
- Escribes una función que todavía nadie llama "para la siguiente rebanada".
- Vas a decir "funciona" y no abriste Studio.
- Estás cambiando algo que el usuario no pidió, como reformatear, renombrar, "mejorar" otro sistema o tocar el audio.
