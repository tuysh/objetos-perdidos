---
name: lunarc-network
description: Diseñar o revisar comunicación multijugador de Roblox. Usar con RemoteEvent, RemoteFunction, replicación, latencia, validación del servidor o recompensas duplicadas.
---

# Definir quién decide cada cambio

Traza el mensaje desde el botón hasta la escritura del estado. Para cada sentido anota emisor, receptor, tipos, tamaño máximo, frecuencia esperada y qué hacer si se repite o llega tarde.

1. El cliente comunica una intención. El servidor obtiene la identidad del jugador de la conexión y consulta sus propios precios, inventario, posición pertinente y reglas. No acepta premios calculados en el cliente.
2. Antes de trabajo costoso, limita la frecuencia por jugador y acción. Valida tipos, números finitos, longitudes, identificadores permitidos, propiedad, distancia y estado de la ronda. Rechaza sin mutar estado. Libera los contadores cuando el jugador se va.
3. Separa los efectos efímeros de las transacciones. Usa eventos no fiables solo cuando perder un mensaje sea aceptable. Para cobros o premios evita aplicar dos veces la misma operación y conserva la decisión en el servidor.
4. Prueba el validador puro con entradas válidas, caducadas, repetidas y fuera de límites. En Studio usa dos clientes y verifica que solo los destinatarios previstos ven el cambio y que el estado final converge.

Entrega el esquema mínimo del mensaje, una prueba que compruebe el estado tras un rechazo y cualquier caso pendiente en Studio. [Frontera cliente-servidor](https://create.roblox.com/docs/scripting/security/client-server-boundary).
