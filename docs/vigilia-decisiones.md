# Vigilia · decisiones de diseño del capítulo 1

El alcance es el capítulo de sueños en la rama de prueba. Se conserva la identidad de 1999. El contraste entre espacios de formas sencillas y apariciones de detalle fino sustituye la exigencia de facetar cada cosa. La guía visual está en [dirección de arte](direccion-arte.md) y el recorrido en [mundo de los sueños](mundo-de-los-suenos.md).

## Decisiones a confirmar al jugar

- Los dos encuentros y el camino de los negativos confluyen en la cama. Las dos señales pueden completarse en paralelo y duran lo mismo que el álbum. La ruta fotográfica permite evitar una prueba o ambas. Siguen existiendo ocho entregas, ocho notas y un final personal.
- Objetivo de la ampliación. Añadir suelo transitable y escenas con una segunda lectura, manteniendo las distancias de interacción, las conexiones originales y los 192 planos. Las zonas lejanas se ocultan localmente hasta confirmar la llegada a su sala. Las vistas construidas dentro de la sala, como la maqueta del Campo, se conservan.
- El filtro se puede reducir o apagar para cada jugador. El color, el sonido y el texto se complementan. Todo usa primitivas y audios ya disponibles en el juego.

## Anexo de ajuste · a confirmar

| Valor en Config | Valor inicial | Sentido |
| --- | --- | --- |
| west | −260 | Valla oeste del Campo en studs |
| distance, halfWidth | 92, 9 | Longitud y semiancho de la senda del Vigía |
| walk, warning, watch | 3, 1.25, 2 | Segundos de paso, aviso y vigilancia |
| tolerance | 1.1 | Desplazamiento acumulado admitido desde que el ojo se abre, en studs |
| stepTime | 1.05 | Segundos por nota de la Jardinera |
| melodySize | 4 | Notas a repetir, entre tres setas numeradas |
| film | 1 | Filtro completo de inicio, con opciones suave y apagado |

Ajustes técnicos a confirmar. `lead` de 0,52 s antes de empezar a cantar para que el cliente reciba el mensaje, `pace` de 28 studs por segundo y `slack` de 4 studs por muestra para tolerar paquetes irregulares al caminar.

El descanso de la senda está a mitad del trayecto. Se puede volver a intentar enseguida. Validar los tiempos con mando, teléfono y latencia real antes de publicar.
