// Sonidos que salen de un punto del mundo: lejos del jugador o justo detrás de la cámara.
import { Players, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';

// Una parte que no se ve ni choca: solo sirve para colgarle un sonido.
export function makeInvisiblePart(position: Vector3): Part {
  const part = new Instance('Part');
  part.Anchored = true;
  part.CanCollide = false;
  part.CanQuery = false;
  part.CanTouch = false;
  part.Transparency = 1;
  part.Size = Vector3.one;
  part.Position = position;
  part.Parent = Workspace;
  return part;
}

// Un sonido de un solo uso a `radius` studs del jugador, en una dirección al azar.
export function playFarSound(name: string, radius: number, options?: Sfx.SoundOptions) {
  const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
  if (!root?.IsA('BasePart')) {
    return;
  }
  const angle = math.random() * math.pi * 2;
  const offset = new Vector3(math.cos(angle) * radius, 3, math.sin(angle) * radius);
  Sfx.at(root.Position.add(offset), name, options);
}

// Tres o cuatro pasos en el pasto, justo detrás de la cámara (la siguen si te mueves).
export function playFootstepsBehind() {
  const camera = Workspace.CurrentCamera;
  if (!camera) {
    return;
  }
  const part = makeInvisiblePart(camera.CFrame.mul(new CFrame(0, -2, 6)).Position);
  const stepCount = math.random(3, 4);
  for (let i = 0; i < stepCount; i++) {
    const currentCamera = Workspace.CurrentCamera;
    if (currentCamera) {
      part.CFrame = currentCamera.CFrame.mul(new CFrame(math.random(-10, 10) / 10, -2, 6));
    }
    Sfx.at(part, 'step.grass', { volume: 0.7, speed: 0.8, vary: 0.05, minDistance: 2, maxDistance: 40 });
    task.wait(0.55 + math.random() * 0.15);
  }
  task.wait(1);
  part.Destroy();
}
