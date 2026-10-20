# Cazadores de Objetos Perdidos

Juego de Roblox de exploración y supervivencia ambientado en un **espacio liminal / dreamcore**: un campo de pasto demasiado verde, una casa que siempre está lejos y algo que camina de noche.

Sol (una cosa, nunca "él" ni "ella") perdió 8 objetos y te deja notas pidiéndote que los encuentres. De día excavas, recoges y comercias. De noche te refugias y buscas destellos en el horizonte que señalan dónde están las cosas de Sol. Cada noche es peor que la anterior.

La historia completa está en [`docs/lore.md`](docs/lore.md).

## Cómo se juega

**Ciclo:**
- **Día:** excava, recoge objetos tirados, vende y compra mejoras.
- **Noche:** refúgiate, observa los destellos y sobrevive. Al amanecer, repite.

**Objetivo:** devolver los 8 objetos perdidos de Sol. Al conseguirlo, la partida se reinicia.

**De día:**
- Excava con la pala. Al tercer golpe sale lo que hubiera enterrado ahí: un objeto común, uno de los 8 perdidos o nada.
- Los puntos que brillan en el suelo siempre tienen algo. También hay objetos tirados que se recogen sin cavar.
- Vende en el refugio y mejora pala, lámpara, detector, velocidad, vida, bolsa, el olfato de Eco y el propio refugio.
- Eco, tu acompañante, te sigue. Puedes enviarlo a buscar o pedirle que olfatee, aunque tenerlo cerca no es cómodo.
- Puedes hablar con el Cartero, la Oculista y Los Otros. Las puertas en medio del campo llevan a otros lugares.
- Algunos días aparece la entrada a la alcantarilla. Al fondo del laberinto hay una mejora gratis, pero después algo te persigue.

**De noche:**
- El hijo de Sol y la Luna caza a quien esté fuera del refugio.
- Si el refugio no está completo, puede entrar. Suena una alarma y hay que correr.
- Destellos breves, como estrellas, señalan la dirección de los objetos perdidos.
- Desde la noche 2 cada noche tiene una condición al azar: Roja, Ciega, De Muchos, Silenciosa o De Ecos.
- Sobrevivir sin morir da un bono de dinero al amanecer.

**Morir** te cuesta lo que llevas en la bolsa y una mejora o uno de los objetos perdidos.

**Progreso:** no se guarda; cada sesión empieza de cero. Lo único que persiste son los **logros** y **coleccionables**.

### Controles

| Acción | PC | Móvil |
| --- | --- | --- |
| Equipar la pala | `1` | Toca la herramienta |
| Excavar | Clic con la pala o `E` | Botón "Cavar" |
| Hablar, abrir, recoger, comprar | `E` (cuando aparece el aviso) | Toca el aviso |
| Enviar a Eco a buscar | `R` | Toca el aviso |
| Pedir a Eco que olfatee | `F` | Toca el aviso |

## Desarrollo

Proyecto [Rojo](https://rojo.space) 7.7.1. Casi todo es código: el terreno, los modelos, la UI y los efectos se crean desde scripts con `Instance.new`, sin modelos importados.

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
    shared/      → ReplicatedStorage.Common      Catalog, Places, Net, CollectionRemotes, Ui, CollectionUi
    server/      → ServerScriptService.Common    Collection (logros y coleccionables, DataStore)
  game/          el juego
    shared/      → ReplicatedStorage.Shared      Config, Remotes, Story/ (textos), Appearances/ (modelos low-poly: criaturas, Eco, NPCs, campamento, objetos, pala)
    server/      → ServerScriptService.Server    terreno, día/noche, excavación, criatura, NPCs, alcantarilla…
    client/      → StarterPlayerScripts.Client   UI, efectos, VHS; LunaConOjos / NubeConOjos (meshes) + Moon / Clouds
  lobby/         la casa de los cuartos
    shared/      → ReplicatedStorage.Shared      Config, Remotes, Story, Appearances/ (muebles y temas low-poly)
    server/      → ServerScriptService.Server    Room (la casa), Queue (una cola por cuarto y viaje al juego)
    client/      → StarterPlayerScripts.Client   QueueUi
tools/           gen_audio.py: genera los sonidos del juego
assets/audio/    sonidos generados (.ogg) listos para subir a Roblox
docs/            lore (lore.md) y arquitectura (arquitectura.md)
```

Cada place mapea su propia carpeta a `ReplicatedStorage.Shared` y `ServerScriptService.Server`, así que el código de un place nunca ve el del otro. Lo compartido vive solo en `Common`.

### Audio

Todos los sonidos se generan por código con `python3 tools/gen_audio.py`, sin problemas de licencia. Roblox no carga archivos locales, así que hay que:

1. Subir los `.ogg` de `assets/audio/` en el Creator Hub de Roblox.
2. Pegar cada ID como `"rbxassetid://<id>"` en `Config.SOUNDS` dentro de `src/game/shared/Config.luau`.

Mientras un ID esté vacío, el juego usa un sonido de respaldo de Roblox distorsionado. Los detalles están en [`assets/audio/README.md`](assets/audio/README.md).

### Guardado

Solo se guardan los logros y coleccionables, en el DataStore `Catalog.COLLECTION_DATASTORE` (`src/common/shared/Catalog.luau`). Los dos places lo comparten porque están en la misma experiencia. Para probarlo en Studio activa *Game Settings → Security → Enable Studio Access to API Services*.
