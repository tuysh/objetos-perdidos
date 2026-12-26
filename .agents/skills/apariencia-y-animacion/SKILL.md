---
name: apariencia-y-animacion
description: Crear o cambiar un modelo, personaje, criatura, NPC o accesorio hecho solo con código (LowPoly, Rig, Animator), y agregar un rig o una animación nueva. Úsalo cuando pidan "crea un modelo", "cambia cómo se ve Eco / el hijo / el Cartero", "agrega un personaje", "nuevo NPC", "nueva animación", "esqueleto", "Motor6D", "atributo Rig", "WedgeParts" o "low-poly".
---

# Apariencia y animación (modelos solo con código)

Esta receta cubre Roblox. Para los escenarios del nuevo recorrido bajo `mapas/` lee [modelar-escenarios-blender](../modelar-escenarios-blender/SKILL.md).

El juego construye su geometría en `shared/appearances/` y la anima en el cliente. Para las formas básicas usa `src/common/shared/LowPoly.ts`. Para las superficies orgánicas de Vigilia y su edición en Blender consulta `docs/figuras-de-vigilia.md`. Reglas generales y worktree: `AGENTS.md` (§1, §4, §5). Estilo, paleta y tabla de rigs: `docs/direccion-arte.md` (§1, §2, §4, §5). Dónde vive cada cosa: `docs/arquitectura.md`.

## Apariciones fijas del capítulo 1

Aplica el detalle selectivo de `docs/direccion-arte.md` (apartado 4). Usa `Stage` y las formas lisas de Part allí donde ayuden a la anatomía, la óptica o la tela. Modela en `shared/appearances/dream`. Para una figura que solo ve el cliente local, agrupa las partes ancladas por pivotes, sin física ni consultas. Anima en `client/dream`, reduce las actualizaciones a distancia y destruye la figura al salir. El servidor conserva el control de la prueba y sus recompensas. El flujo de Rig que sigue es para personajes móviles replicados.

## Modelo mental

- **Apariencia** (`src/game/shared/appearances/*.ts`, `src/lobby/shared/appearances/`): geometría y huesos; las luces, partículas o sonido propios del cuerpo también se construyen aquí (como en `SewerChaser`). Nada de IA, misiones ni prosa. Es una función `create(...)` o una clase `...Builder` que devuelve un `Model` o un registro que lo contiene (`NpcFigure.create` devuelve `{ model, torso, head }`).
- **Esqueleto** (`src/common/shared/Rig.ts`): huesos = Parts invisibles unidas con `Motor6D`. La forma se suelda al hueso.
- **Animación** (`src/common/client/animation/`): corre en **cada cliente** y escribe `Motor6D.Transform` (no se replica). El **servidor solo mueve la raíz** (`PivotTo`, `MoveTo` o física); nunca anima huesos.
- El `Animator` busca en `Workspace` modelos con el atributo `Rig` y crea la clase de `RIG_CLASSES`. Los jugadores (`humanoid`) los maneja `PlayerAnimation` y su look sale de `src/common/server/avatar/` (`DreamerLook.ts`, `DreamerSkeleton.ts`), no de este flujo.

## Checklist: modelo nuevo con rig existente (`son` | `eco` | `npc` | `drowned`)

1. Crea `src/game/shared/appearances/<Nombre>.ts` (usa de plantilla `SewerChaser.ts` para criaturas o `NpcFigure.ts` para humanoides de pie; para un NPC nuevo, normalmente basta llamar a `NpcFigure` con otras opciones).
2. Crea `new Instance("Model")`, `model.SetAttribute("Rig", "<tipo>")`, una Part raíz invisible y `model.PrimaryPart = root`.
3. Arma los huesos con **los nombres de articulación que el rig espera** (mira el `step` de su `*Animation.ts`, ver tabla abajo).
4. Dibuja cada hueso con `Rig.addDressedBone(model, nombre, padre, offset, (cf, look) => {...}, jointName)` usando `LowPoly.*` en `cf` (el CFrame del hueso).
5. El modelo **no se mete en Workspace** dentro del builder, salvo que ya lo haga el patrón (`SewerChaser.create` lo hace; `NpcFigure` deja decidir a quien llama). Mantén el patrón del archivo que copias.
6. Desde el sistema de servidor (`server/creatures/`, `server/npcs/`): llama a tu `create` y mueve solo la raíz con `PivotTo`. Para un NPC usa `NpcKit.figure(id, cf, options, style)` (`server/npcs/NpcKit.ts`), que llama a `NpcFigure.create`, pone el atributo `Style`, registra el icono del mapa y parenta a `workspace.Npcs`; sin `Style` no se aplican las ramas por estilo de `NpcAnimation`.
7. Si lleva sonido, pídelo por nombre con `Sfx.make/at` (ver AGENTS.md §5); no inventes nombres: deben existir en `src/common/shared/SoundAtlas.ts`.

| Rig | Clase | Articulaciones (`jointName`) que mueve |
| --- | --- | --- |
| `son` | `SonAnimation.ts` | `Hips`, `Spine`, `Chest`, `Neck`, `Head`, `Jaw`, `ShoulderL/R`, `ElbowL/R`, `WristL/R`, `HipL/R`, `KneeL/R`, `AnkleL/R` (y el atributo `Mode`) |
| `eco` | `EcoAnimation.ts` | `Waddle`, `Neck`, `ArmL`, `ArmR` |
| `npc` | `NpcAnimation.ts` | `Body`, `Neck`, `ShoulderL/R`, `HipL/R`; usa el atributo `Style` (`cartero`, `oculista`, `visitante`, `otro`) |
| `drowned` | `DrownedAnimation.ts` | `Hips`, `Spine`, `Neck`, `ShoulderL/R`, `ElbowL/R`, `HipL/R`, `KneeL/R` |

`setJoint` ignora en silencio un nombre que no exista: si el hueso no se mueve, el nombre no coincide.

## Checklist: rig o animación nueva

1. `src/common/shared/Rig.ts`: agrega el nombre a `export type RigKind = 'son' | 'eco' | 'npc' | 'drowned'`.
2. `src/common/client/animation/<Nombre>Animation.ts`: `class XAnimation extends RigAnimation` con `protected step(dt: number, now: number)`.
3. `src/common/client/animation/Animator.ts`: importa la clase y agrégala a `RIG_CLASSES` (es un `Record<RigKind, ...>`: el compilador falla si falta una).
4. Una variante de un rig existente (otro NPC) **no** necesita rig nuevo: usa el atributo `Style` como hace `NpcAnimation`.
5. Documenta la fila en la tabla de `docs/direccion-arte.md` §5 y el comentario de cabecera de `Animator.ts`.

## Plantilla mínima (patrón de `SewerChaser.ts`)

```ts
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Rig from 'common/shared/Rig';

const PALE = Color3.fromRGB(200, 196, 184);

export function create(position: Vector3): Model {
  const model = new Instance('Model');
  model.Name = 'MiCriatura';
  model.SetAttribute('Rig', 'drowned'); // quién lo anima
  const root = LowPoly.part(
    { Name: 'Root', Transparency: 1, Parent: model },
    { Size: Vector3.one, CFrame: new CFrame(position) },
  );
  model.PrimaryPart = root;

  const hips = Rig.addDressedBone(model, 'Hips', root, new CFrame(0, 4.6, 0), (cf, look) => {
    LowPoly.blob(cf, new Vector3(1.1, 0.6, 0.7), { Color: PALE, Parent: look }, { detail: 'octa' });
  });
  Rig.addDressedBone(
    model,
    'LegL', // nombre del hueso
    hips,
    new CFrame(-0.45, 0, 0),
    (cf, look) => LowPoly.frustum(cf.mul(new CFrame(0, -2, 0)), 4, 0.24, 0.16, 4, { Color: PALE, Parent: look }),
    'HipL', // nombre del Motor6D: lo que busca la animación
  );
  model.Parent = Workspace;
  return model;
}
```

Primitivas disponibles en `LowPoly` (firmas reales): `part(props, extra?)`, `triangle(a, b, c, props)`, `slab`, `mesh`, `blob(cf, size, props, {detail: 'octa'|'ico', jitter, seed})`, `prism(points, depth, cf, props)`, `frustum(cf, sides, bottomRadius, topRadius, height, props, caps?)`, `band`, `bevelBox(cf, size, bevel, props)`, `attach(container, base)` y formas 2D `starPoints`, `heartPoints`, `cloudPoints`, `regularPolygon`.

## Trampas de este repo

- `props` de `LowPoly` por defecto crea todo **anclado, sin colisión, sin consultas ni toques** (`DEFAULTS`). Lo que se mueve con `PivotTo` se construye anclado y se suelda a **una sola** Part con `LowPoly.attach(contenedor, base)` (`addDressedBone` ya lo hace por hueso). Soldar de menos = piezas que se quedan flotando.
- El hueso es la Part que gira: dibuja la forma en el `CFrame` del hueso (`cf` del callback) para que el pivote caiga en la articulación. Un offset mal puesto hace que el brazo gire por el centro.
- Si el hueso debe tener tamaño real (otros sistemas leen `Head.Size`), usa `Rig.addBone(model, nombre, padre, offset, size, jointName)` y viste aparte con `Rig.dressBone(look, hueso)`, como `NpcFigureBuilder.buildHead` (`NpcFigure.ts`).
- La raíz debe ser `PrimaryPart` o `HumanoidRootPart`; sin ella `Animator.maybeAnimate` reintenta una sola vez a los 0.5 s y se rinde.
- El atributo `Rig` va en el `Model` antes de meterlo en `Workspace`; el nombre debe ser un `RigKind` o no se anima (no hay error).
- No cuentes con `Humanoid` en criaturas: la velocidad se mide de cuadro a cuadro desde la raíz (`RigAnimation.update`); más de 150 studs/s se toma como teletransporte. A más de `FAR` (260 studs) no se anima.
- Cada cara de un `frustum` son 4 cuñas (WedgeParts): prefiere `band` a `frustum`, `detail: 'octa'` en piezas chicas y pocos lados (4 a 8). Nada de esferas ni cilindros lisos.
- El texto/prosa del personaje va en `story/`, no en el builder. La apariencia vive en `shared/` y no importa de `server/` ni `client/`; `npm run check` vigila los ciclos.
- Los colores de modelos se orientan por la paleta de `docs/direccion-arte.md` §2 (los builders usan `Color3` literales, p. ej. casi negros para el hijo); el facetado debe notarse (±4 % de brillo entre caras vecinas). `SmoothPlastic` base, `Fabric` para ropa, `Neon` solo para luces y ojos.
- `blob` es determinista con `seed`; usa una semilla fija para que todos los clientes vean la misma forma.

## Verificar

1. Si no hay `node_modules`, `npm ci` (AGENTS.md §1). Luego `npm run build` (rbxtsc + rojo de los dos places) sin errores y `npm run check` sin ciclos.
2. `npm run format` si tocaste muchos archivos.
3. Probar en Studio: `rojo serve game.project.json --port 34881` (en un worktree, puerto libre; revisa `ss -ltn`), Play, y comprueba que huesos giran donde deben, que la forma no flota y que el servidor solo mueve la raíz. Para criaturas del juego, `_G.forceEvent(id)` ayuda a provocarlas.
4. En el resumen final di qué se pudo probar (casi nada fuera de Studio) y qué no.
