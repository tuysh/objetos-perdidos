# Parada 07 · Decisiones del vestíbulo

## Un minuto antes de la alarma

El jugador aparece en primera persona frente al paso de peatones. Al otro lado, el dormitorio de *Cinco minutos más* ocupa la marquesina de la parada 07. La manta a rayas, la lámpara y el reloj en 06:59 anticipan el despertar a las siete. El letrero del autobús repite el horario del capítulo. La parada y el dormitorio se construyen con piezas nativas para mantener la separación entre los dos lugares.

## Una cama, un billete

La tarjeta **Elegir destino** abre el billete personal. **Capítulo 1** empieza seleccionado. Al cambiar de pestaña, se conservan únicamente los modificadores compatibles y disponibles. En normal se comprueban los logros y en difícil las opciones del modo son libres. Cerrar el billete cancela la salida y conserva la última selección local.

**Jugar en solitario** es la única acción que inicia el viaje. Varias personas pueden visitar la parada y usar la misma cama a la vez. Cada confirmación válida reserva un servidor distinto para quien la envió. La partida del capítulo recibe una cama. El vestíbulo deja de formar grupos en los tres destinos. Los lectores de viajes antiguos y la lógica cooperativa del lugar de juego se conservan para pruebas y compatibilidad.

## Ajustes a confirmar en Studio

- La posición inicial y el alcance de 8 studs de [Config.ts](../src/lobby/shared/Config.ts) deben dejar ver el cartel, la cama y el aviso con avatares de distintas alturas.
- Revisar el contraste del reloj y la distancia de niebla con los bancos de vapor de [Morning.ts](../src/lobby/shared/appearances/Morning.ts) en calidad baja y alta.
- Comprobar el tamaño del billete en móvil y el fundido de 0,65 segundos entre el exterior y la marquesina con el audio publicado.
