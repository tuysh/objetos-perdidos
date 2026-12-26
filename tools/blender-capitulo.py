"""Revisa el capítulo 1 sin guardar cambios en los .blend. Usa Blender 4.3.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/blender-capitulo.py
Añade -- --tramo 2 --foto 6 para un render de prueba, o -- --pasos para probar el paseo.
"""

import argparse
import math
from pathlib import Path
import runpy
import struct
import sys

import bpy


MAPAS = Path(__file__).resolve().parents[1] / "mapas"
CAPITULO = MAPAS / "capitulo-1"
ARCHIVOS = {
    1: CAPITULO / "01-cinco-minutos-mas" / "Cinco_minutos_mas_V2.blend",
    2: CAPITULO / "02-el-otro-lado" / "El_otro_lado.blend",
}
# Referencias de la edición direccion-dreamcore-v1. Son pruebas del mapa, no parámetros del juego.
FOTOS = {1: (1, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 23, 24, 34), 2: range(1, 12)}
CAMARAS = {1: range(1, 42), 2: range(1, 12)}
TOMAS_VERTICALES = (7, 18, 22, 34, 35, 38)
MARCAS_PASEO = (1, 116, 265, 395, 913, 1028, 1225, 1528, 1621, 2329, 3829, 5521, 5689, 5785, 5977)
VISIBLE = {1027: False, 1028: True, 1804: True, 1805: False}
NUM_VOLUMENES = 17
CASAS_BARRIO = 15
CASAS_CIUDAD = 12770
NUM_PISADAS = 521
ALTURA_OJOS = 1.62
TOLERANCIA_METROS = 0.05
ALTURA_TRAVESANO = 0.711
SEPARACION_PRUEBA = 10
TECHO_PRADERA = 200
INICIO_ESTATICO = {1: 1, 2: 3}


def comprobar(condicion, mensaje):
    if not condicion:
        raise RuntimeError(mensaje)


def cabecera(ruta):
    comprobar(ruta.is_file(), f"Falta {ruta}. Comprueba la carpeta y Git LFS.")
    with ruta.open("rb") as archivo:
        inicio = archivo.read(64)
    comprobar(not inicio.startswith(b"version https://git-lfs.github.com/"),
              f"{ruta} es un puntero. Ejecuta git lfs pull --include='mapas/capitulo-1/**' --exclude=''")
    return inicio


def dimensiones(ruta):
    datos = cabecera(ruta)
    comprobar(datos.startswith(b"\x89PNG\r\n\x1a\n") and datos[12:16] == b"IHDR", f"PNG incorrecto en {ruta}")
    return struct.unpack(">II", datos[16:24])


def abrir(tramo):
    ruta = ARCHIVOS[tramo]
    cabecera(ruta)
    for foto in FOTOS[tramo]:
        dimensiones(ruta.parent / "Vistas" / f"{foto:02}.png")
    bpy.ops.wm.open_mainfile(filepath=str(ruta), load_ui=True, use_scripts=False)
    escenas = {int(s.name[:2]): s for s in bpy.data.scenes if s.name[:2].isdigit()}
    esperadas = {1, 2, 3, 4, 5, 6} if tramo == 1 else {1, 2, 3}
    comprobar(esperadas <= escenas.keys(), f"Faltan escenas en {ruta.name}")
    comprobar(bpy.context.scene == escenas[1] and escenas[1].frame_current == INICIO_ESTATICO[tramo],
              f"Revisa la escena y la vista que aparecen al abrir {ruta.name}")
    for s in escenas.values():
        comprobar(s.camera and s.camera.name in s.objects, f"Falta la cámara de {s.name}")
        comprobar(s.unit_settings.system == "METRIC" and s.unit_settings.scale_length == 1,
                  f"Revisa la escala de {s.name}")
        comprobar(s.world and s.render.engine == "CYCLES", f"Revisa el mundo y el motor de {s.name}")
    fotos = escenas[1].timeline_markers
    comprobar({m.frame for m in fotos if m.camera} == set(CAMARAS[tramo]), f"Revisa las tomas de {ruta.name}")
    comprobar(not bpy.data.libraries, "Hay dependencias de otras bibliotecas de Blender")
    for imagen in bpy.data.images:
        if imagen.type == "IMAGE":
            comprobar(imagen.packed_file, f"Empaqueta la imagen {imagen.name}")
    return escenas


def revisar_carretera(escenas):
    archivos = set(bpy.utils.blend_paths(packed=False))
    fuentes = {v.filepath for v in bpy.data.volumes}
    comprobar(archivos == fuentes and len(fuentes) == NUM_VOLUMENES, "Revisa las fuentes de vapor y los enlaces")
    for volumen in bpy.data.volumes:
        ruta = Path(bpy.path.abspath(volumen.filepath)).resolve()
        comprobar(volumen.filepath.startswith("//Nubes/") and ruta.parent == ARCHIVOS[1].parent / "Nubes",
                  f"Volumen fuera de Nubes/ en {volumen.name}")
        cabecera(ruta)
        comprobar(volumen.grids.load(), f"No se puede leer {ruta.name}, revisa OpenVDB")
        comprobar({"density", "claridad"} <= set(volumen.grids.keys()), f"Faltan campos en {ruta.name}")
    for i in (2, 3, 6):
        escena = escenas[i]
        activar(escena, 1)
        nubes = [o for o in escena.objects if o.type == "VOLUME"]
        inicio = [o.matrix_world.translation.copy() for o in nubes]
        activar(escena, 361)
        comprobar(any((o.matrix_world.translation - p).length > 0.001 for o, p in zip(nubes, inicio)),
                  f"Las nubes de {escena.name} no se mueven")
    comprobar({m.frame for m in escenas[4].timeline_markers if m.camera} == set(TOMAS_VERTICALES),
              "Faltan las cámaras verticales")
    comprobar(len([m for m in escenas[5].timeline_markers if m.camera]) == 12, "Revisa las vistas esféricas")
    print(f"Carretera y muro · {len(fuentes)} nubes con densidad y luz · 41 cámaras", flush=True)


def activar(escena, fotograma):
    bpy.context.window.scene = escena
    bpy.context.view_layer.update()
    escena.frame_set(fotograma)
    bpy.context.view_layer.update()


def objeto(escena, inicio):
    coincidencias = [o for o in escena.objects if o.name.startswith(inicio)]
    comprobar(len(coincidencias) == 1, f"Se esperaba un objeto «{inicio}» en {escena.name}")
    return coincidencias[0]


def altura(pradera, x, y):
    # La navegación libre usa la cuadrícula XY en coordenadas de mundo.
    toca, punto, _, _ = pradera.ray_cast((x, y, TECHO_PRADERA), (0, 0, -1))
    comprobar(toca, f"Falta suelo en ({x:.2f}, {y:.2f})")
    return punto.z


def revisar_relieve(escena, pradera):
    comprobar(pradera.matrix_world.is_identity, "La navegación espera una pradera sin transformación")
    for nombre in ("Último peldaño", "Centro de la casa", "Valla rota", "Aparición", "Mirador"):
        x, y, z = escena.objects[nombre].location
        comprobar(abs(altura(pradera, x, y) - z) < TOLERANCIA_METROS, f"Revisa el apoyo de {nombre}")
    hueco = escena.objects["Valla rota"].location
    for lado, prefijo in ((-1, "Oeste   ·"), (1, "Este   ·")):
        grupo = next(c for c in bpy.data.collections if c.name.startswith(prefijo))
        barras = objeto(grupo, "Travesaños")
        for delta in (-SEPARACION_PRUEBA, 0, SEPARACION_PRUEBA):
            y = hueco.y + delta
            z = altura(pradera, lado * hueco.x, y) + ALTURA_TRAVESANO
            bloqueado = barras.ray_cast((0, y, z), (lado, 0, 0))[0]
            comprobar(bloqueado == (lado < 0 or delta != 0), f"Revisa los travesaños en {grupo.name}, Y={y:.2f}")


def revisar_animacion(paseo):
    comprobar(paseo.frame_end == 6000 and paseo.render.fps == 24, "Revisa la duración del recorrido")
    comprobar(set(MARCAS_PASEO) <= {m.frame for m in paseo.timeline_markers}, "Faltan marcas del recorrido")
    mascara = objeto(paseo, "La presencia")
    for fotograma, visible in VISIBLE.items():
        activar(paseo, fotograma)
        comprobar(mascara.hide_viewport != visible, f"Visibilidad de la censura en {fotograma}")
    activar(paseo, MARCAS_PASEO[-1])
    ojo = paseo.camera.matrix_world.translation
    cima = paseo.objects["Mirador"].location
    comprobar(math.dist((ojo.x, ojo.y, ojo.z - ALTURA_OJOS), cima) < TOLERANCIA_METROS,
              "La cámara final ha dejado el mirador")


def revisar_pradera(escenas):
    comprobar(not bpy.utils.blend_paths(packed=False), "El segundo tramo tiene recursos sin empaquetar")
    pradera = objeto(escenas[1], "Pradera   ·")
    revisar_relieve(escenas[1], pradera)
    for escena in escenas.values():
        comprobar(pradera.name in escena.objects and escena.objects[pradera.name] == pradera,
                  f"La pradera dejó de compartirse en {escena.name}")
        casas = [o for o in escena.objects if o.name.startswith("Casa blanca   ·")]
        comprobar(len(casas) == CASAS_BARRIO and all(o.location.x < 0 for o in casas), "Revisa el barrio oeste")
        puntos = [o for o in escena.objects if o.name.startswith("Viviendas   ·")]
        comprobar(sum(len(o.data.vertices) for o in puntos) == CASAS_CIUDAD, "Revisa las hileras del hundimiento")
        for o in puntos:
            comprobar(any(m.type == "NODES" and m.node_group and m.show_render for m in o.modifiers),
                      f"Sin instancias activas en {o.name}")
        comprobar(objeto(escena, "Huellas en el césped").get("Pasos") == NUM_PISADAS, "Revisa las pisadas")
    caminar = bpy.data.texts.get("Caminar.py")
    fuente = ARCHIVOS[2].with_name("Caminar.py").read_text(encoding="utf-8")
    comprobar(caminar and not caminar.use_module, "Caminar.py debe seguir siendo opcional")
    comprobar(caminar.as_string().strip() == fuente.strip(), "Sincroniza Caminar.py con el texto interno")
    revisar_animacion(escenas[2])
    print(f"Pradera y mirador · {NUM_PISADAS} pisadas · {CASAS_CIUDAD} viviendas · 15 marcas", flush=True)


def probar_pasos(escenas):
    # Solo con --pasos. Se usa la fuente legible del repositorio, sin invocar el operador de la interfaz.
    codigo = runpy.run_path(str(ARCHIVOS[2].with_name("Caminar.py")))
    avanzar = codigo["avanzar"]
    libre = escenas[3]
    activar(libre, 1)
    persona = codigo["Paseante"](libre, objeto(libre, "Pradera   ·"))
    for i in range(len(codigo["PARADAS"])):
        persona.saltar(i)
        comprobar(all(math.isfinite(c) for c in persona.cam.location), f"Parada {i + 1} inválida")
    persona.saltar(0)
    persona.caminar(1, 0, 20)
    comprobar(persona.y > 0 and persona.cam.location.z > 0, "No se puede subir la escalera")
    valla = libre.objects["Valla rota"].location
    for delta in (-SEPARACION_PRUEBA, 0, SEPARACION_PRUEBA):
        y = valla.y + delta
        comprobar(avanzar(0, y, -SEPARACION_PRUEBA, 0)[0] > -valla.x, "Se puede salir por la izquierda")
        pasa = avanzar(0, y, SEPARACION_PRUEBA, 0)[0] > valla.x
        comprobar(pasa == (delta == 0), f"Revisa la valla en Y={y}")
    curvas = escenas[2].camera.animation_data.action.fcurves
    x, y = [curvas.find("location", index=i) for i in (0, 1)]
    # La cinemática debe poderse recorrer con los mismos límites que el paseo libre.
    inicio = MARCAS_PASEO[3]
    anterior = x.evaluate(inicio), y.evaluate(inicio)
    for f in range(inicio + 1, escenas[2].frame_end + 1):
        punto = x.evaluate(f), y.evaluate(f)
        real = avanzar(*anterior, punto[0] - anterior[0], punto[1] - anterior[1])
        comprobar(math.dist(punto, real) < 0.001, f"La cámara atraviesa un límite en {f}")
        anterior = punto
    print("Paseo libre · ascenso, barreras y desvío transitables según el recorrido", flush=True)


def renderizar(tramo, escenas, args):
    numero = args.escena
    comprobar(numero in escenas, "Escena inexistente")
    escena = escenas[numero]
    comprobar(escena.frame_start <= args.foto <= escena.frame_end, "Fotograma fuera del intervalo")
    activar(escena, args.foto)
    salida = MAPAS / "pruebas" / f"tramo-{tramo}-escena-{numero:02}-{args.foto:04}.png"
    salida.parent.mkdir(exist_ok=True)
    r = escena.render
    ancho, alto = r.resolution_x, r.resolution_y
    if numero == 1:
        referencia = ARCHIVOS[tramo].parent / "Vistas" / f"{args.foto:02}.png"
        if referencia.exists():
            ancho, alto = dimensiones(referencia)
        elif tramo == 1 and args.foto in TOMAS_VERTICALES:
            ancho, alto = escenas[4].render.resolution_x, escenas[4].render.resolution_y
    r.resolution_x, r.resolution_y = args.ancho, round(args.ancho * alto / ancho)
    r.resolution_percentage = 100
    r.image_settings.file_format = "PNG"
    r.filepath = str(salida)
    escena.cycles.samples = args.muestras
    escena.cycles.use_denoising = False
    comprobar("FINISHED" in bpy.ops.render.render(write_still=True), "Falló Cycles")
    comprobar(dimensiones(salida) == (r.resolution_x, r.resolution_y), "Dimensiones de salida incorrectas")
    print(f"Prueba de cámara · {salida}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--tramo", type=int, choices=ARCHIVOS, help="1 para la carretera, 2 para la pradera")
    parser.add_argument("--pasos", action="store_true", help="Ejecuta la prueba de Caminar.py en el tramo 2")
    parser.add_argument("--escena", type=int, default=1)
    parser.add_argument("--foto", type=int, help="Renderiza el fotograma indicado en mapas/pruebas/")
    parser.add_argument("--ancho", type=int, default=512)
    parser.add_argument("--muestras", type=int, default=3)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    if args.foto is not None and (not args.tramo or args.ancho < 4 or args.muestras < 1):
        parser.error("Indica --tramo, un ancho de al menos 4 y muestras positivas")
    if args.pasos and args.tramo == 1:
        parser.error("--pasos solo se aplica a la pradera")
    for tramo in [args.tramo] if args.tramo else ARCHIVOS:
        escenas = abrir(tramo)
        if tramo == 1:
            revisar_carretera(escenas)
        else:
            revisar_pradera(escenas)
            if args.pasos:
                probar_pasos(escenas)
        if args.foto is not None:
            renderizar(tramo, escenas, args)
    print("Capítulo 1 · comprobaciones superadas", flush=True)


if __name__ == "__main__":
    main()
