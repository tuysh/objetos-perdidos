# Parada 07 · Avance y pruebas

- [x] Montar la parada.
  - `server/Room.ts` monta la carretera, la marquesina y una cama. `server/Boards.ts` conserva la tabla diaria y las cinco clasificaciones del modo difícil.
  - `client/Morning.ts` añade nubes y vegetación. Se revisó la geometría generada con Lune desde la entrada y junto a la cama mediante vistas aproximadas en Blender.
- [x] Iniciar viajes individuales.
  - `client/TicketUi.ts` reúne el destino, los modificadores y la confirmación. `client/RoomAudio.ts` y `client/TravelUi.ts` usan los recursos de audio existentes.
  - `server/Departure.ts` comprueba al jugador y sus opciones, evita confirmaciones duplicadas y permite reintentar si falla el viaje.
- [x] Simular los dos lados en Lune.
  - `tests/world/ticket.test.luau` recorre el billete, el mando, la selección y el cierre. `tests/chapter/road-audio.test.luau` comprueba el cambio de ambiente.
  - `tests/world/trips.test.luau` comprueba dos viajes simultáneos, distancia, datos inválidos, modificadores, fallos y el aviso de Studio. También ejecuta el arranque de cada destino.
- [ ] Probar en Roblox Studio y en una experiencia publicada.
  - En `lobby.rbxlx`, pulsar **Play** y cruzar hasta la cama. Abrir el billete con E, X en mando o tocando la tarjeta. Cerrar y volver a abrir. Probar las tres pestañas, las vitrinas y la colección. En Studio la confirmación debe mostrar el aviso de publicación.
  - En Roblox, abrir dos billetes en la misma parada. Elegir distintos destinos y comprobar que cada visitante llega a un servidor reservado distinto, con una sola persona. Volver al vestíbulo y repetir con el mismo destino en ambos billetes.

## Cómo retomar

Desde el worktree de `feat/lobby-individual`, ejecutar `npm run build && npm run check` y `npm run verify -- --timeout 180`. Las pruebas de Lune simulan el teletransporte. Consultar las [decisiones del vestíbulo](lobby-individual-decisiones.md) antes de ajustar la escala o la iluminación.
