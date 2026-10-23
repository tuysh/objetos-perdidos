// Siluetas falsas de la criatura, solo de día y solo en este cliente.
import { Players, Workspace } from '@rbxts/services';
import * as CreatureLook from 'game/shared/appearances/Creature';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import { readWorld } from 'game/shared/WorldState';

// La silueta es el hijo de verdad (appearances/Creature, todo negro) con la raíz anclada:
// no camina, pero el Animator le da sus tirones.
function buildGhost(cf: CFrame): Model {
  const model = CreatureLook.create(cf.Position, true);
  model.Name = 'Alucinacion';
  const root = model.PrimaryPart!;
  root.Anchored = true;
  root.CanCollide = false;
  model.PivotTo(CFrame.lookAt(root.Position, root.Position.add(cf.LookVector)));
  return model;
}

function spawnGhost(): Model | undefined {
  const camera = Workspace.CurrentCamera;
  const character = Players.LocalPlayer.Character;
  const root = character?.FindFirstChild('HumanoidRootPart') as
    | BasePart
    | undefined;
  if (!camera || !root) {
    return undefined;
  }

  const look = camera.CFrame.LookVector;
  const flat = new Vector3(look.X, 0, look.Z);
  if (flat.Magnitude < 0.01) {
    return undefined;
  }

  const dir = CFrame.Angles(0, math.rad(math.random(-60, 60)), 0).mul(
    flat.Unit,
  );
  const pos = root.Position.add(dir.mul(math.random(140, 200)));
  const hit = Workspace.Raycast(
    new Vector3(pos.X, 500, pos.Z),
    new Vector3(0, -1000, 0),
    Ground.raycastParams(),
  );
  if (!hit) {
    return undefined;
  }

  const at = new Vector3(pos.X, hit.Position.Y, pos.Z);
  const face = new Vector3(root.Position.X, at.Y, root.Position.Z);
  const ghost = buildGhost(CFrame.lookAt(at, face));
  ghost.Parent = Workspace;
  return ghost;
}

function watchGhost(ghost: Model) {
  const camera = Workspace.CurrentCamera;
  const character = Players.LocalPlayer.Character;
  const root = character?.FindFirstChild('HumanoidRootPart') as
    | BasePart
    | undefined;
  if (!camera || !root) {
    ghost.Destroy();
    return;
  }

  let lifetime = math.random(40, 60) / 10;
  let seenAt: number | undefined;
  let elapsed = 0;

  while (elapsed < lifetime && ghost.Parent && root.Parent) {
    const cam = Workspace.CurrentCamera;
    if (!cam) {
      break;
    }

    const toGhost = ghost.GetPivot().Position.sub(cam.CFrame.Position);
    const distance = toGhost.Magnitude;
    if (distance < 70) {
      break;
    }

    if (
      seenAt === undefined &&
      cam.CFrame.LookVector.Dot(toGhost.Unit) > 0.97
    ) {
      seenAt = elapsed;
      lifetime = math.min(lifetime, elapsed + 0.7);
    }
    elapsed += task.wait(0.1);
  }
  ghost.Destroy();
}

export function startHallucination() {
  task.spawn(() => {
    for (;;) {
      task.wait(Config.HALLUCINATION_INTERVAL);
      if (
        readWorld('Phase') === 'Day' &&
        math.random() < Config.HALLUCINATION_CHANCE
      ) {
        const ghost = spawnGhost();
        if (ghost) {
          watchGhost(ghost); // bloquea: nunca hay dos a la vez
        }
      }
    }
  });
}
