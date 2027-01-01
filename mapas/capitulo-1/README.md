# Objetos Perdidos · Capítulo 1 en 3D

La alarma marca las siete. Más adelante, una carretera atraviesa las nubes y termina frente a una escalera. Cuando llegas arriba, todavía falta todo el campo.

| [01 · Cinco minutos más](01-cinco-minutos-mas/Cinco_minutos_mas_V2.blend) | [02 · El otro lado](02-el-otro-lado/El_otro_lado.blend) |
|---|---|
| [![Dormitorio a las siete](01-cinco-minutos-mas/Vistas/01.png)](01-cinco-minutos-mas/Vistas/01.png) | [![Paso entre las dos vallas hacia la casa rosa](02-el-otro-lado/Vistas/03.png)](02-el-otro-lado/Vistas/03.png) |
| Dormitorio, sedán, carretera, parada, accidente, puente, persecución y muro. | Últimos peldaños, casa rosa, barrio, presencia, huellas, colinas y mirador. |

**Para ver el nuevo final directamente**, abre [El_otro_lado.blend](02-el-otro-lado/El_otro_lado.blend). En el selector de escenas elige **02 · Recorrido a pie** y pulsa **Espacio** con el cursor en el visor. Dura 4 min 10 s a 24 fps y se reproduce sin ejecutar scripts.

## Abrir desde el repositorio

Usa Blender 4.3 con Cycles y OpenVDB. Si los archivos ya abren, puedes empezar. Si solo ves punteros de texto, recupera los binarios con Git LFS desde la raíz del repositorio.

```bash
git lfs install --local
git lfs checkout 'mapas/capitulo-1/**'
```

Si el contenido está publicado en tu remoto y falta en tu copia, ejecuta `git lfs pull --include='mapas/capitulo-1/**' --exclude=''`. El primer tramo necesita [Nubes/](01-cinco-minutos-mas/Nubes/) junto al archivo. El segundo lleva los mapas de cielo integrados. Ambos incluyen una pestaña **Guía** y un **Álbum** de imágenes.

Las flechas izquierda y derecha cambian de foto en la escena 01. El **0 numérico** recupera la cámara. Usa **F12** para ver los materiales, las nubes y las sombras completas. Si tu versión de Cycles carece de OpenImageDenoise, desactiva la reducción de ruido. El modo sólido aligera el trabajo en el visor.

### Comprobar el recorrido y las animaciones

Desde la raíz, con Blender 4.3, Node, Git LFS y `zstd` disponibles, ejecuta lo siguiente. Si Blender no está en el PATH, define la variable `BLENDER` con la ruta al ejecutable.

```bash
git lfs pull --include='mapas/capitulo-1/**,assets/animation/Persecucion.blend' --exclude=''
npm ci
npm run check:chapter-art
```

La prueba recorre ambos tramos y compara ocho exportaciones con los datos que usa Roblox. Incluye los letreros y las cámaras, el despertar, el intento de encender el carro, la espera en la banca, la persecución, el ascenso, la pradera y Vigilia. Mantiene desactivados los scripts incrustados y no guarda cambios en los originales ni en `src/`.

Para aislar una diferencia, repite solo la comprobación que falló. Por ejemplo, para la parada usa `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/export-stop.py -- --check`. Conserva la opción `--check` mientras revisas. Sin ella, el exportador actualiza el archivo de la animación.

## 01 · Del dormitorio a la escalera

En [Cinco_minutos_mas_V2.blend](01-cinco-minutos-mas/Cinco_minutos_mas_V2.blend), la primera escena empieza en el dormitorio. Los números siguientes corresponden a fotogramas de esa escena. Cada enlace abre una foto de referencia.

| Vistas | Zona |
|---|---|
| 01–04 | [Las siete](01-cinco-minutos-mas/Vistas/01.png) |
| 05–06 | [El sedán](01-cinco-minutos-mas/Vistas/05.png) y [las llaves](01-cinco-minutos-mas/Vistas/06.png) |
| 07–09 | [Carretera](01-cinco-minutos-mas/Vistas/07.png), [parada](01-cinco-minutos-mas/Vistas/08.png) y [regreso](01-cinco-minutos-mas/Vistas/09.png) |
| 10–12 | [Área de descanso](01-cinco-minutos-mas/Vistas/10.png), [mesa tres](01-cinco-minutos-mas/Vistas/11.png) y [ventanilla](01-cinco-minutos-mas/Vistas/12.png) |
| 13–15, 23–24 | [Accidente](01-cinco-minutos-mas/Vistas/13.png), [puente](01-cinco-minutos-mas/Vistas/15.png), [paso de servicio](01-cinco-minutos-mas/Vistas/23.png) y [autobús](01-cinco-minutos-mas/Vistas/24.png) |
| 16–17 | [Persecución](01-cinco-minutos-mas/Vistas/16.png) y [mirada atrás](01-cinco-minutos-mas/Vistas/17.png) |
| 18–19, 34–35, 38–41 | [Muro y escalera](01-cinco-minutos-mas/Vistas/34.png), descansos, veta de la madera y última nube |

**El sedán en movimiento.** Abre [El último intento](01-cinco-minutos-mas/El_ultimo_intento.blend) y pulsa Espacio sobre el visor. La escena independiente dura 23 segundos a 24 fps. Los marcadores señalan la entrada, la búsqueda, el parpadeo de ejemplo, el contacto y la salida. Puedes editar la cámara, los controles de las manos, la bisagra y el llavero en la colección «Interpretación». La toma usa manos de referencia. Roblox sigue estos movimientos con el avatar de cada participante.

Las vistas 25–33 son plantas y un mapa del exterior. Para ver el viento usa las escenas 02, 03 y 06. La escena 04 reúne las cámaras verticales y la 05 las doce panorámicas de 360°.

**Animación de la escalera.** [Ascenso.blend](01-cinco-minutos-mas/Ascenso.blend) reúne los movimientos jugables en primera persona. La cámara Mirada sigue el agarre. Los marcadores separan ciclo, rotura, esfuerzo, recuperación y llegada. La transición del fotograma 201 al 202 omite la repetición de peldaños. En Roblox, cada avatar recorre esa distancia. [Fotogramas y exportación](../../docs/cinco-minutos-decisiones.md#el-último-esfuerzo).

**Cambio de archivo en la escalera.** Después del segundo descanso (38) y la última nube (41), abre el tramo 02 en su primer fotograma. En Blender la unión se hace a mano. En Roblox el cambio de mapa ocurre automáticamente a media escalera, con la misma cámara y sin cambiar de servidor. [Adaptación jugable](../../docs/cinco-minutos-decisiones.md#del-muro-al-mirador). Las tomas 20–22 y 36–37 del primer archivo conservan el estudio de la casa junto al borde. El camino actual parte de los últimos peldaños y termina en el mirador.

## 02 · De la escalera al mirador

En [Vigilia.blend](02-el-otro-lado/Vigilia.blend) se puede editar la marcha que recorre las calles en la versión de Roblox. La textura de 512 × 512 está empaquetada. Los fotogramas 0 a 359 cubren un ciclo de doce segundos. El último fotograma de enlace es el 360. El avance corresponde al montaje del juego. [Revisar la animación y su integración](../../docs/cinco-minutos-decisiones.md#vigilia-entre-las-casas).

[![Plano topográfico y perfil del paseo](02-el-otro-lado/Recorrido.svg)](02-el-otro-lado/Recorrido.svg)

En [El_otro_lado.blend](02-el-otro-lado/El_otro_lado.blend) las tres escenas comparten el escenario. **01** permite comparar fotos, **02** sigue el paseo y **03** permite explorar.

| Foto de la escena 01 | Momento de la escena 02 | Qué buscar |
|---|---|---|
| [01](02-el-otro-lado/Vistas/01.png) · [02](02-el-otro-lado/Vistas/02.png) | 1, 116, 265 | Mirar abajo y salir de la escalera |
| [03](02-el-otro-lado/Vistas/03.png) | 395 | Casa rosa en el eje de las vallas |
| [04](02-el-otro-lado/Vistas/04.png) | 913 | Barrio inaccesible y torre a la izquierda |
| [05](02-el-otro-lado/Vistas/05.png) | 1027, 1028, 1225 | Aparición de la censura a lo lejos |
| [06](02-el-otro-lado/Vistas/06.png) · [07](02-el-otro-lado/Vistas/07.png) | 1528, 1621 | Giro hacia el hueco y primera pisada |
| [08](02-el-otro-lado/Vistas/08.png) | 1804, 1805, 2329 | Desaparición de la presencia y campo abierto |
| [09](02-el-otro-lado/Vistas/09.png) | 3829, 5521 | Ascenso y última cuesta |
| [10](02-el-otro-lado/Vistas/10.png) · [11](02-el-otro-lado/Vistas/11.png) | 5689, 5785, 5977 | Primeras casas, panorama y ciudad hundida |

### Caminar por tu cuenta

Abre la pestaña **Explorar**. El código opcional de [Caminar.py](02-el-otro-lado/Caminar.py) está integrado en el archivo. Una vez revisado, coloca el ratón sobre el texto y pulsa **Alt + P**. Mantén **W** para subir. Usa **WASD** para moverte, ratón o flechas para mirar y **Mayús** para acelerar. Las teclas **1–8** saltan a ocho puntos del recorrido. **R** reinicia y **Esc** sale dejando la cámara en su sitio.

## Para continuar el trabajo

Lee las [decisiones de diseño](../../docs/direccion-dreamcore-decisiones.md) y la [bitácora](../../docs/direccion-dreamcore-progreso.md). Las guías cubren el [diseño del recorrido](../../.agents/skills/direccion-dreamcore/SKILL.md), el [modelado](../../.agents/skills/modelar-escenarios-blender/SKILL.md) y la [validación en Blender](../../.agents/skills/validar-mapa-blender/SKILL.md).

El mapa se edita en Blender. La compilación de los places de Roblox sigue leyendo `src/`. Las fuentes tipográficas empaquetadas en el primer tramo conservan la [licencia de Liberation](01-cinco-minutos-mas/LICENCIA-Liberation.txt).
