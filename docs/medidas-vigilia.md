# Tamaño de los diez lugares

La superficie en planta pasa de **117 828 a 195 858 studs²** al sumar la pradera, los ocho desvíos y el cuarto oscuro. Son 78 030 studs² más, un 66,2 %. La ruta entre salas cambia en cada plano. Las ampliaciones se mantienen disponibles.

| Lugar | Base en `a342af5` | Ampliación | Suelo añadido | Extensión en Vigilia | Superficie en studs² |
| --- | ---: | --- | ---: | ---: | ---: |
| Campo | 220 × 220 | Pradera | 150 × 220 | 370 × 220 | 81 400 |
| Pasillo | 18 × 112 | Lavandería | 54 × 76 | 72 × 112 | 6 120 |
| Piscina | 80 × 96 | Vestuarios | 66 × 72 | 146 × 96 | 12 432 |
| Escuela | 74 × 92 | Biblioteca | 56 × 76 | 130 × 92 | 11 064 |
| Parque | 96 × 96 | Invernadero | 86 × 80 | 182 × 96 | 16 096 |
| Galería | 70 × 116 | Novias | 66 × 66 | 136 × 116 | 12 476 |
| Salón | 74 × 94 | Teatro | 55 × 74 | 129 × 94 | 11 026 |
| Terminal | 86 × 120 | Equipajes | 64 × 104 | 150 × 120 | 16 976 |
| Playa | 124 × 140 | Marea baja | 84 × 108 | 208 × 140 | 26 432 |
| Cuarto | 28 × 34 | Cuarto oscuro | 26 × 34 | 36,38 × 68 | 1 836 |

Las dimensiones están en studs, en los ejes X y Z de cada sala. La extensión es la caja que contiene ambos suelos. En el Cuarto, el suelo nuevo empieza en Z = 17 y está desplazado 9,38 studs hacia la derecha. En los demás lugares se ensancha el eje X.

Para calcular la superficie sumamos los dos rectángulos de cada fila. Así se evitan los huecos a ambos lados de los desvíos. Es una estimación geométrica que incluye el mobiliario, las paredes y el agua. Se excluyen el camino final a la casa, el mirador oculto y los decorados fuera del perímetro. Las pendientes se miden proyectadas sobre la horizontal.

El Campo se extiende de X = −260 a X = 110. La senda del Vigía ocupa 92 studs y la marca de descanso está a mitad de camino. La referencia de entrada sigue siendo la mesa de Sol.

## Cómo comprobarlo

- Revisar los suelos de [cada sala](../src/game/shared/appearances/dream). En `SideRoom.extend` el giro de 90 grados hace que `depth` aumente X y `width` ocupe una parte de Z. El invernadero y el cuarto oscuro se construyen por separado en `Glasshouse.ts` y `Darkroom.ts`.
- Ejecutar `npm run build` y `lune run tools/test-scenes` para revisar las llegadas y las cámaras de seis planos.
- En Studio, comparar las distancias desde la mesa, entrar por las dos bocas de cada desvío y comprobar las pendientes con el avatar real. El área útil y el tiempo de recorrido dependen del camino elegido y de las colisiones.
