"""EL OTRO LADO     /     Objetos perdidos, capítulo 1

Pon el cursor sobre este texto y pulsa Alt + P para empezar.
También puedes usar el triángulo de reproducción del editor de texto.

W sube la escalera. Después, usa W A S D para andar.
Mueve el ratón para mirar. También sirven las flechas.
Mayús acelera la marcha. Con R vuelves al inicio.
Las teclas del 1 al 8 saltan entre los puntos del recorrido.
Esc termina la exploración y deja la cámara en el lugar donde te detuviste.

La vista ligera de Blender permite moverte por el escenario.
Para ver la iluminación completa, pulsa Esc y luego F12.

Este texto es opcional y se ejecuta solo al iniciarlo a mano.
Usa las escenas 01 y 02 si prefieres explorar sin ejecutar código.
"""
import bpy
from math import radians, sin, cos, sqrt, hypot, ceil
from time import perf_counter
from bisect import bisect_right

def limita(x, a, b):
    return max(a, min(b, x))

def suave(x):
    x = limita(x, 0., 1.)
    return x*x*(3.-2.*x)

def avanzar(x, y, dx, dy):
    """Subpasos de 9 cm. La abertura queda entre los dos trozos de valla."""
    n = max(1, ceil(hypot(dx, dy) / .09))
    for _ in range(n):
        nx = limita(x + dx/n, -2.088, 321.46)
        ny = limita(y + dy/n, .762, 247.25 if nx < 3.15 else 305.)
        if not (82.63 <= ny <= 84.82):
            if x <= 2.088:
                nx = min(nx, 2.088)
            elif x >= 3.152:
                nx = max(nx, 3.152)
            else:
                ny = limita(ny, 82.63, 84.82)
        if nx >= 3.152:
            ny = max(8.4, ny)
        # El poste de la señal queda al lado del hueco.
        if (nx-2.184)**2 + (ny-86.83)**2 < .37**2:
            nx = min(nx, 2.184-sqrt(max(0, .37**2-(ny-86.83)**2)))
        x, y = nx, ny
    return x, y

# Posiciones en metros. Los ángulos se miden con respecto a la casa rosa.
PARADAS = (
    (.171, -1.198, -172.437, -83.48, 18.4),
    (0., 4.72, 0., 3.968, 36.),
    (-.231, 41., -55., 10.87, 35.),
    (.04, 62., 0., 4.39, 38.),
    (-.725, 79.49, 36., -9.87, 26.),
    (65., 109.014, 64., 5.1, 26.),
    (285., 145.42, 82., 24., 26.),
    (321.38, 151.11, 90., -33., 29.8),
)
class Paseante:
    def __init__(self, scene, terreno):
        self.scene = scene
        self.cam = scene.camera
        self.terreno = terreno
        self.malla = terreno.data.vertices
        self.lado = 1
        while self.lado < len(self.malla) and self.malla[self.lado].co.y == self.malla[0].co.y:
            self.lado += 1
        self.xs = [self.malla[i].co.x for i in range(self.lado)]
        self.ys = [self.malla[i].co.y for i in range(0,len(self.malla),self.lado)]
        self.figura = next(o for o in scene.objects if o.name.startswith("La presencia"))
        self.saltar(0)
    def saltar(self, index):
        self.x, self.y, self.az, self.el, self.lens = PARADAS[index]
        self.subida = 0. if index == 0 else 1.
        self.manual = False
        self.luz()
    def mirar(self, dx, dy):
        if abs(dx)+abs(dy) > 0.:
            self.manual = True
            self.az = (self.az+dx+180.)%360.-180.
            self.el = limita(self.el+dy, -89., 89.)
    def caminar(self, delante, lateral, paso):
        if self.subida < 1.:
            self.subida = limita(self.subida + paso*delante/15.1, 0., 1.)
            q = self.subida
            self.x = .171*(1.-suave(q/.52))
            self.y = -1.198 + 2.05*suave((q-.764)/.236)
            if not self.manual:
                self.az = -172.437*(1.-suave(q/.324))
                self.el = -83.48 + 125.*suave(q/.387) - 39.37*suave((q-.415)/.413)
            self.lens = 18.4+7.6*suave(q/.793)
        else:
            a = radians(self.az)
            factor = paso/max(1., hypot(delante,lateral))
            dx = factor*(delante*sin(a) + lateral*cos(a))
            dy = factor*(delante*cos(a) - lateral*sin(a))
            self.x, self.y = avanzar(self.x, self.y, dx, dy)
        self.luz()
    def luz(self):
        x,y = self.x,self.y
        if self.subida < 1.:
            z = -3.86 + 5.46*suave(self.subida/.84)
        else:
            # El terreno se consulta en la propia malla editable del .blend.
            a = limita(bisect_right(self.xs,x)-1,0,len(self.xs)-2)
            c = limita(bisect_right(self.ys,y)-1,0,len(self.ys)-2)
            u = (x-self.xs[a]) / (self.xs[a+1]-self.xs[a])
            v = (y-self.ys[c]) / (self.ys[c+1]-self.ys[c])
            i = c*self.lado+a
            j = i+self.lado
            h0 = (1.-u)*self.malla[i].co.z + u*self.malla[i+1].co.z
            h1 = (1.-u)*self.malla[j].co.z + u*self.malla[j+1].co.z
            z = h0*(1.-v)+h1*v+1.62
        state = (x,y,z,self.el,self.az,self.lens)
        if getattr(self, "ultimo", None) == state:
            return
        self.ultimo = state
        self.cam.location = (x, y, z)
        self.cam.rotation_euler = (radians(90.+self.el), 0., -radians(self.az))
        if abs(self.cam.data.lens-self.lens) > .0001:
            self.cam.data.lens = self.lens
        recorte = 157. if z < 0 and y < 0 else 15000.
        if self.cam.data.clip_end != recorte:
            self.cam.data.clip_end = recorte
        ocultar = not (47.5 < y < 159.2 and abs(x)<14.75)
        if self.figura.hide_viewport != ocultar:
            self.figura.hide_viewport = ocultar

class VIEW3D_OT_objetos_perdidos_pradera(bpy.types.Operator):
    bl_idname = 'view3d.objetos_perdidos_pradera'
    bl_label = 'Explorar El otro lado'
    bl_options = {'BLOCKING'}

    def invoke(self, context, event):
        self.window = context.window
        self.espacio = context.workspace
        self.zona = context.area
        self.anterior = self.zona.type
        scene = next(s for s in bpy.data.scenes if s.name.startswith('03   ·'))
        self.window.scene = scene
        self.zona.type = 'VIEW_3D'
        vista = self.zona.spaces.active
        vista.use_local_camera = False
        vista.camera = scene.camera
        vista.show_region_ui = False
        vista.show_region_toolbar = False
        vista.overlay.show_overlays = False
        vista.show_gizmo = False
        vista.shading.type = 'SOLID'
        vista.shading.color_type = 'VERTEX'
        vista.shading.light = 'FLAT'
        vista.shading.studio_light = 'outdoor.sl'
        vista.shading.background_type = 'WORLD'
        vista.shading.show_specular_highlight = False
        vista.shading.show_object_outline = False
        vista.clip_start = .036
        vista.clip_end = 15000.
        vista.region_3d.view_perspective = 'CAMERA'
        vista.region_3d.view_camera_zoom = 25.
        vista.region_3d.view_camera_offset = (0.,0.)
        terreno = next(o for o in scene.objects if o.name.startswith('Pradera   ·'))
        self.p = Paseante(scene, terreno)
        self.teclas = set()
        self.window.cursor_modal_set('NONE')
        self.centrar()
        self.t = perf_counter()
        self.timer = context.window_manager.event_timer_add(1./40., window=self.window)
        context.window_manager.modal_handler_add(self)
        self.espacio.status_text_set('W A S D    Moverse        Ratón o flechas    Mirar        Mayús    Correr        1 – 8    Paradas        Esc    Salir')
        return {'RUNNING_MODAL'}
    def centrar(self):
        a = self.zona
        self.cx,self.cy = a.x+a.width//2,a.y+a.height//2
        self.window.cursor_warp(self.cx,self.cy)
    def modal(self, context, event):
        if event.type in {'ESC','RIGHTMOUSE','WINDOW_DEACTIVATE'} or self.window.workspace != self.espacio:
            self.cancel(context)
            return {'FINISHED'}
        numeros = ('ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT')
        if event.type == 'MOUSEMOVE':
            if event.mouse_x!=self.cx or event.mouse_y!=self.cy:
                dx,dy = event.mouse_x-self.cx,event.mouse_y-self.cy
                if abs(dx)<self.zona.width*.39 and abs(dy)<self.zona.height*.42:
                    self.p.mirar(dx*.123,dy*.123)
                self.centrar()
        elif event.value == 'PRESS':
            if event.type in numeros:
                self.p.saltar(numeros.index(event.type))
            elif event.type == 'R':
                self.p.saltar(0)
            self.teclas.add(event.type)
        elif event.value == 'RELEASE':
            self.teclas.discard(event.type)
        if event.type == 'TIMER':
            now = perf_counter()
            dt = min(now - self.t, .239)
            self.t = now
            keys = self.teclas
            self.p.mirar((('RIGHT_ARROW' in keys)-('LEFT_ARROW' in keys))*dt*76.,
                         (('UP_ARROW' in keys)-('DOWN_ARROW' in keys))*dt*61.)
            velocidad = 6.1 if keys & {'LEFT_SHIFT','RIGHT_SHIFT'} else 2.14
            self.p.caminar(('W' in keys)-('S' in keys),('D' in keys)-('A' in keys),velocidad*dt)
            if keys:
                self.zona.tag_redraw()
        return {'RUNNING_MODAL'}
    def cancel(self, context):
        if getattr(self,'timer',None):
            context.window_manager.event_timer_remove(self.timer)
            self.timer = None
        self.window.cursor_modal_restore()
        self.espacio.status_text_set(None)
        self.zona.type = self.anterior

def iniciar():
    anterior = getattr(bpy.types,'VIEW3D_OT_objetos_perdidos_pradera',None)
    if anterior is not None:
        bpy.utils.unregister_class(anterior)
    bpy.utils.register_class(VIEW3D_OT_objetos_perdidos_pradera)
    bpy.ops.view3d.objetos_perdidos_pradera('INVOKE_DEFAULT')

if __name__ == '__main__':
    iniciar()
