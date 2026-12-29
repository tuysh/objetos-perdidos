---
name: lunarc-feel
description: Ajustar la sensación de movimiento, salto, golpes o interacción en Roblox mediante cámara, animación, sonido y efectos. Usar al pulir una mecánica existente.
---

# Hacer que una acción se entienda

Elige una acción. Graba o describe su secuencia actual desde la entrada hasta que se puede volver a actuar. Separa el instante en que se recibe la entrada del momento en que el servidor confirma el resultado.

1. Distingue preparación, acción, contacto y recuperación. Anota la duración en milisegundos y la señal visual de cada fase. Prueba una variación cada vez, por ejemplo acortar solo la recuperación visual.
2. Da respuesta local reversible al pulsar. Reserva daño, objetos y premios al servidor. Si se rechaza la acción, revierte el efecto y muestra por qué, sin reproducir dos veces el impacto ante una confirmación tardía.
3. Comprueba el movimiento a distintas tasas de fotogramas. Calcula la duración por tiempo transcurrido y limpia conexiones y efectos al cancelar, morir o cambiar de personaje.
4. Prueba sin audio, con movimiento de cámara reducido y con latencia. Debe seguir siendo posible reconocer éxito y fallo. Limita destellos y vibraciones. Si se necesitan recursos, utiliza material original o autorizado.

Entrega una tabla breve con la acción, el cambio medido y su efecto sobre el control. Deja parámetros reversibles y explica qué prueba de juego decidirá entre variantes.
