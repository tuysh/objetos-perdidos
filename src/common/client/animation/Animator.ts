// Animación procedural (docs/direccion-arte.md, sección 5). Corre en cada cliente y escribe
// Motor6D.Transform, que no se replica: cada quien anima lo que ve y el servidor solo mueve la raíz.
//   Jugadores                     PlayerAnimation
//   Modelos con el atributo Rig   "son" SonAnimation · "eco" EcoAnimation · "npc" NpcAnimation
//                                 · "drowned" DrownedAnimation (sus huesos los arma common/shared/Rig)
// Lo que está a más de FAR studs de la cámara no se anima; a más de NEAR, a medio ritmo.
import { Players, RunService, Workspace } from '@rbxts/services';
import type { RigKind } from 'common/shared/Rig';
import { DrownedAnimation } from './DrownedAnimation';
import { EcoAnimation } from './EcoAnimation';
import { NpcAnimation } from './NpcAnimation';
import { PlayerAnimation } from './PlayerAnimation';
import type { RigAnimation } from './RigAnimation';
import { SonAnimation } from './SonAnimation';

const FAR = 260;
const NEAR = 120;

const RIG_CLASSES: Record<
  RigKind,
  new (
    model: Model,
    root: BasePart,
  ) => RigAnimation
> = {
  son: SonAnimation,
  eco: EcoAnimation,
  npc: NpcAnimation,
  drowned: DrownedAnimation,
};

const animations = new Map<Model, RigAnimation>();

function register(model: Model, animation: RigAnimation) {
  animations.set(model, animation);
  model.Destroying.Once(() => {
    return animations.delete(model);
  });
}

function watchCharacter(player: Player, character: Model) {
  const humanoid = character.WaitForChild('Humanoid', 10);
  const root = character.WaitForChild('HumanoidRootPart', 10);
  if (
    !humanoid ||
    !root ||
    !humanoid.IsA('Humanoid') ||
    !root.IsA('BasePart') ||
    !character.Parent
  ) {
    return;
  }
  register(
    character,
    new PlayerAnimation(
      character,
      root,
      humanoid,
      player === Players.LocalPlayer,
    ),
  );
}

function watchPlayer(player: Player) {
  player.CharacterAdded.Connect((character) => {
    return watchCharacter(player, character);
  });
  if (player.Character) {
    task.spawn(watchCharacter, player, player.Character);
  }
}

function rootOf(model: Model): BasePart | undefined {
  const root = model.PrimaryPart ?? model.FindFirstChild('HumanoidRootPart');
  return root && root.IsA('BasePart') ? root : undefined;
}

function maybeAnimate(instance: Instance) {
  if (!instance.IsA('Model') || animations.has(instance)) {
    return;
  }
  const kind = instance.GetAttribute('Rig') as RigKind | undefined;
  const RigClass = kind !== undefined ? RIG_CLASSES[kind] : undefined;
  if (!RigClass) {
    return;
  }
  const root = rootOf(instance);
  if (root) {
    register(instance, new RigClass(instance, root));
    return;
  }
  // La raíz puede llegar después que el modelo: se reintenta una vez
  task.delay(0.5, () => {
    const lateRoot = rootOf(instance);
    if (instance.Parent && lateRoot && !animations.has(instance)) {
      register(instance, new RigClass(instance, lateRoot));
    }
  });
}

export function startAnimator() {
  Players.PlayerAdded.Connect(watchPlayer);
  for (const player of Players.GetPlayers()) {
    watchPlayer(player);
  }
  Workspace.DescendantAdded.Connect(maybeAnimate);
  for (const descendant of Workspace.GetDescendants()) {
    maybeAnimate(descendant);
  }

  RunService.PreSimulation.Connect(() => {
    const now = os.clock();
    const eye = Workspace.CurrentCamera?.CFrame.Position ?? Vector3.zero;
    for (const [model, animation] of animations) {
      if (!model.Parent || !animation.root.Parent) {
        animations.delete(model);
        continue;
      }
      const distance = animation.root.Position.sub(eye).Magnitude;
      if (distance > FAR) {
        animation.skip(now);
      } else {
        animation.update(now, distance, NEAR);
      }
    }
  });
}
