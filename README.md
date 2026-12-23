# Objetos Perdidos

La [nueva dirección de exploración](docs/exploracion.md) parte de espacios liminales diseñados a mano. En cada partida cambian las conexiones y las anomalías del sueño.

## Versión jugable actual

Juego de Roblox de exploración y supervivencia ambientado en un **espacio liminal / dreamcore**: un campo de pasto demasiado verde, una casa que siempre está lejos y algo que camina de noche.

Sol (una cosa, nunca "él" ni "ella") perdió 8 objetos y te deja notas pidiéndote que los encuentres. La meta es **sobrevivir noches**: cada una es peor que la anterior, y el récord se guarda. Los 8 objetos son el gran premio, no la única forma de ganar.

El diseño completo (loop, eventos, dificultad y finales) está en [`docs/diseno-loop.md`](docs/diseno-loop.md). La historia, en [`docs/lore.md`](docs/lore.md).

## Cómo se juega

**El ciclo** (~9.5 min): día de 6 min (el primero de 8), 45 s de atardecer, noche de 2 a 4 min y un resumen al amanecer.
- **Día:** cava (tres golpes = algo), recoge, vende en la caja amarilla, compra mejoras y partes del refugio, resuelve el evento del día.
- **Atardecer:** se anuncian las condiciones de la noche. Eco te jala hacia el refugio.
- **Noche:** quédate en el refugio (seguro si está completo) o sal a seguir los destellos (afuera todo paga más).
- **Amanecer:** «NOCHE N», bono por sobrevivir, racha, objetos de Sol y tu récord.

**Lo que no se repite:** cada día sale una carta de un **mazo de 25 eventos** (Día de pago, la Alcantarilla, el Cartero, el Nido, la Llamada de las 3:17, El día que no termina…), con pesos que cambian por noche y sin repetirse hasta que salgan todos. Las condiciones de noche (Roja, Ciega, De Muchos, Silenciosa, De Ecos) se apilan desde la Noche 8 y cada una paga más.

**Los objetos de Sol:** salen de los hoyos y de los puntos brillantes por una **piedad** que nunca se ve (cada día seco hace más probable el siguiente), del lugar que señalan los destellos y de algunos eventos. Se cargan y se **entregan a Sol en la mesa** del refugio: cada entrega paga y deja una nota.

**El refugio** se compra por partes, para todos: Puerta, Cerca, Luces, Paredes, Alarma y Refuerzo. Desde la Noche 3 el hijo puede entrar si faltan partes; desde la 10 intenta romper una.

**Morir duele pero no hunde:** lo que cargabas cae en un **bulto** que puedes recuperar (o rescatar el de otro), una mejora queda **agrietada** y se abre una **grieta**. Con 3 grietas, el hijo te lleva y la partida termina para ti. Lo ya entregado a Sol nunca se pierde.

**Entre partidas se guarda:** récords (mejor, semanal y con modificadores), una tabla diaria (todos juegan el mismo campo ese día), logros, coleccionables, cosméticos y los **27 fragmentos de historia**, que abren los tres finales en cualquier orden. Los modificadores (Una grieta, Siempre Roja, Sin Eco, Noches largas, Sin piedad) se eligen en el lobby y multiplican el récord.

**Coop de 1 a 6:** una partida por servidor, refugio y objetos compartidos, bote en la mesa para pagar partes entre todos, más hijos con más jugadores y votos para las decisiones de historia.

### Controles

| Acción | PC | Mando (Xbox) | Móvil |
| --- | --- | --- | --- |
| Cambiar herramienta | `1` `2` `3` | LB / RB | Toca la ranura |
| Usar herramienta (cavar, vela, venda) | Clic o `E` | RT | Botón de usar |
| Hablar, abrir, recoger, comprar | `E` (cuando aparece el globo) | X | Toca el globo |
| Que Eco traiga un objeto suelto | `R` | Y | Toca el globo |
| Pedir a Eco que olfatee | `F` | B | Toca el globo |
| Colección / álbum | `C` | ↑ en la cruceta | Botón |
| Mapa (y marcar en él) | `M` (clic para marcar) | ↓ en la cruceta (stick + A para marcar) | Toca el minimapa |
| Votar | `1` `2` `3` | ← / → en la cruceta | Toca la opción |
| Cerrar un panel | `X` / Retroceso | B | X |
| Pestañas de un panel | Clic | LB / RB | Toca |

Con mando nada necesita cursor: los paneles eligen solo su primer botón y B siempre cierra. La tabla completa está en [`docs/direccion-arte.md`](docs/direccion-arte.md#controles).

## Desarrollo

Proyecto [Rojo](https://rojo.space) 7.7.1. Casi todo es código: el terreno, los modelos, la UI y los efectos se crean desde scripts con `Instance.new`, sin modelos importados. El estilo (low-poly + dreamcore, paleta, fuentes, animación, sonido, mando) está en [`docs/direccion-arte.md`](docs/direccion-arte.md).

La experiencia tiene **dos places**, cada uno con su archivo de proyecto:

| Place | Proyecto | Qué es |
| --- | --- | --- |
| Lobby | `lobby.project.json` | Una casa con cuatro cuartos: para 1, 2, 4 y 6 jugadores (una cama por jugador). Quien entra en un cuarto se une a su grupo y, tras una cuenta atrás (2 s el de 1; más corta si el cuarto se llena), viajan juntos a un servidor reservado del juego. También se ve la colección. |
| Juego | `game.project.json` | El juego completo. |

```bash
rojo build lobby.project.json -o lobby.rbxlx   # construye el lobby
rojo build game.project.json -o game.rbxlx     # construye el juego

rojo serve lobby.project.json                  # sincroniza el lobby con Studio (puerto 34872)
rojo serve game.project.json --port 34873      # sincroniza el juego a la vez, en otro puerto
```

Abre el `.rbxlx` en Roblox Studio, conecta el plugin de Rojo (con el puerto que corresponda) y pulsa Play.

**Para que los cuartos del lobby funcionen** hay que publicar los dos places dentro de la **misma experiencia** y pegar sus IDs en `src/common/shared/Places.luau`. El viaje entre places no funciona en Studio; ahí los cuartos solo muestran un aviso.

La Luna y las nubes usan **EditableMesh / EditableImage**. En la experiencia publicada (y en Studio si quieres verlas) activa *Game Settings → Security → Allow Mesh / Image APIs*. Sin eso, `LunaConOjos` / `NubeConOjos` avisan en Output y el resto del juego sigue.

### Estructura

```
src/
  common/        código que usan los dos places
    shared/      → ReplicatedStorage.Common      Catalog, Fragments (los 27), Daily (semilla del día), Places, Net,
                                                 CollectionRemotes, CollectionUi (álbum y colección), Boot,
                                                 Theme (colores y fuentes), Ui (paneles, botones, mando), Input (glifos),
                                                 PromptUi, Shell (quita la UI de Roblox), NameTags, Sfx + Sounds +
                                                 SoundAtlas (audio), LowPoly, Rig + Animator (esqueletos y animación)
    server/      → ServerScriptService.Common    Avatar (el personaje propio), Collection (lo que se guarda),
                                                 Records (tabla diaria), TemplateCleanup
    first/       → ReplicatedFirst               Loading: la pantalla de carga
    character/   → anulan Animate y los sonidos de personaje de Roblox
  game/          el juego
    shared/      → ReplicatedStorage.Shared      Config, Remotes, Ground (alturas del terreno), Story/ (textos),
                                                 Appearances/ (modelos low-poly: criaturas, Eco, NPCs, campamento, objetos, pala)
    server/      → ServerScriptService.Server    Run (la partida), DayNight, Deck + Events/ (el mazo), Nights (condiciones
                                                 y amanecer), Digging (piedad), World (refugio por partes), Shop, Death,
                                                 Creature (el hijo), Npcs/, Sewer, Liminal, Endings, Vote, Metrics…
    client/      → StarterPlayerScripts.Client   Hud, Hotbar, DialogueUi, Speech, DawnUi, EventCardUi, ShopUi, MapUi, VoteUi,
                                                 FinalUi, SpectateUi, Ambience, efectos, VHS; FarRing / Scenery (lo lejano);
                                                 LunaConOjos / NubeConOjos (meshes) + Moon / Clouds
  lobby/         la casa de los cuartos
    shared/      → ReplicatedStorage.Shared      Config, Remotes, Story, Appearances/ (muebles y temas low-poly)
    server/      → ServerScriptService.Server    Room (la casa), Boards (récords de hoy y modificadores), Queue (una cola
                                                 por cuarto y viaje al juego)
    client/      → StarterPlayerScripts.Client   QueueUi, ModsUi
tools/           gen_audio.py: genera los sonidos del juego
assets/audio/    los 7 atlas de sonido y las 6 piezas de música (.ogg), listos para subir a Roblox
docs/            diseño de juego (diseno-loop.md), lore (lore.md), dirección de arte (direccion-arte.md) y
                 arquitectura (arquitectura.md)
```

Cada place mapea su propia carpeta a `ReplicatedStorage.Shared` y `ServerScriptService.Server`, así que el código de un place nunca ve el del otro. Lo compartido vive solo en `Common`.

### Audio

Los efectos (voces de cada personaje, llantos, risas, pasos, interfaz y ambientes) se generan por código con `python3 tools/gen_audio.py` en **7 atlas**. La música son 5 grabaciones en dominio público o CC0 (Satie, Chopin, una cajita de música y gramófonos de 1913–1915) que el mismo generador descarga de Wikimedia Commons y vuelve dreamcore, más la *Gymnopédie* tocada aquí en caja de música desde su partitura. Roblox no carga archivos locales, así que hay que:

1. Subir los 13 `.ogg` de `assets/audio/` en el Creator Hub de Roblox.
2. Pegar el número de cada uno en `src/common/shared/Sounds.luau`.

Mientras un archivo no tenga ID, sus sonidos no suenan (los ambientes de siempre usan un respaldo de Roblox). Los detalles y los créditos de la música están en [`assets/audio/README.md`](assets/audio/README.md).

### Guardado

La partida no se guarda. Entre partidas se guardan récords, logros, coleccionables, fragmentos, cosméticos, las peticiones del visitante y algunos contadores, en el DataStore `Catalog.COLLECTION_DATASTORE` (`src/common/server/Collection.luau`; al guardar se une con lo que había, nunca se pierde nada). La tabla diaria usa un OrderedDataStore por fecha (`src/common/server/Records.luau`). Los dos places lo comparten porque están en la misma experiencia. Para probarlo en Studio activa *Game Settings → Security → Enable Studio Access to API Services*.

### Probar eventos en Studio

En la consola del servidor (Studio → *View → Command Bar*, modo servidor): `_G.forceEvent("Nido")` fuerza una carta del mazo ahora mismo (cualquier id de `Config.CARDS`).
