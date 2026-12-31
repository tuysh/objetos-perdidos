# Paisaje sonoro de Objetos Perdidos

## Alcance

Se conserva la música, las voces y los avisos de interfaz ya publicados. Las nuevas tomas de Audiogen se agrupan en un solo archivo adicional. Esto permite conservar los tiempos y los 13 identificadores anteriores. Los WAV editados son las fuentes para reconstruir el banco.

La precarga se inicia una vez en cada cliente. Si falta el ID o el permiso, siguen disponibles los pasos por capas y las interacciones con recursos previos. Algunos detalles opcionales, como el canto de las aves, esperan a que la precarga tenga éxito. El sonido no envía eventos ni altera la detección de los jugadores por el servidor.

## Criterios de mezcla a confirmar en Studio

- **Apoyos.** La marcha determina el instante de cada pisada. El material de la superficie elige una variante sin repetir la anterior. En el capítulo, la carrera aumenta el volumen hasta un 22 %. La franja de mantenimiento suena a metal, los descansos a madera y el puente conserva el asfalto con una capa hueca. En supervivencia se usa el multiplicador de pasos de Silencio total que ya define la configuración.
- **Escalera.** `Climb.ts` elige la toma de madera cuando la animación cruza un peldaño de `ROAD.rung` (1,2 studs). Se conserva el apoyo al parar. El crujido y los golpes de madera acompañan la rotura. Los agarres posteriores suenan al recibir la confirmación del servidor. El avión lleva el sonido en el pliegue central.
- **Escenarios.** El viento, el zumbido, el grave y las campanillas cambian con un fundido en los nueve escenarios. Cerrar los ojos reduce el fondo al 25 % y entrar al coche al 33 %. Los detalles secundarios se espacian entre 8 y 17 segundos en el capítulo y entre 14 y 29 en el campo. El perseguidor se oye en su posición en la carretera. Durante la tregua cesan sus pasos y vuelve el viento. En El otro lado se apagan las campanillas antes de llegar al mirador y se conservan los contactos de Vigilia.
- **Transporte.** El sedán tiene dos intentos de arranque distintos, en los fotogramas 367 y 391. Si la llave ya está puesta, se omiten la inserción y el interruptor. En la parada, la toma `foley.bus` combina motor, vibración de metal, roce y resonancias. Ahora se reproduce en el eje del sedán que pasa, con el máximo junto al contacto del fotograma 72. El claxon, el acúfeno y el restablecimiento progresivo del ambiente siguen el reloj de la cámara.
- **Vestíbulo.** Al abrir el billete, el ambiente de carretera da paso al zumbido de los tubos con un fundido de 0,65 segundos y un roce de manta. Al cerrar, se recupera el ambiente exterior. Solo lo oye quien usa la cama.

Los volúmenes, alcances, intervalos y variaciones de tono son ajustes de escucha. Los valores iniciales están en `Soundscape.ts`, `Audio.ts`, `Driver.ts`, `RoomAudio.ts`, `Ambience.ts` y los módulos de pisadas. La [prueba de escucha](paisaje-sonoro-progreso.md) permite afinarlos en el motor.
