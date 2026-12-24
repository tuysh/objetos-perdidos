// La misma mesa a ambos lados de la puerta. El estudio que la rodea
// solo existe para quien acaba de girar el pomo.
import { Colors as C } from 'common/shared/Theme';
import type { SideRoom } from 'game/shared/dream/Album';
import { vigil } from 'game/shared/story/Vigil';
import { eye } from './GlassEye';
import { drawDesk } from './Keepsake';
import { chalk, gold, ink, ivory, neon, oval, poppy } from './Porcelain';
import { printCard } from './Prints';
import { cameraBody } from './SideRoom';
import { Stage } from './Stage';

function place(model: Model, root: CFrame, origin: CFrame, size: number) {
  for (const p of model.GetDescendants()) {
    if (p.IsA('BasePart')) {
      const relative = origin.ToObjectSpace(p.CFrame);
      p.CFrame = root.mul(new CFrame(relative.Position.mul(size))).mul(relative.Rotation);
      p.Size = p.Size.mul(size);
      p.LocalTransparencyModifier = 0;
    }
  }
}

function dreamer(s: Stage, figure: Model) {
  const face = figure.FindFirstChild('Face');
  if (!face?.IsA('BasePart')) {
    return;
  }
  // La cara mira hacia arriba en la maqueta. Ahora descansa contra el respaldo.
  const pose = s.cf
    .mul(new CFrame(-1.67, 4.93, -1.92))
    .mul(CFrame.Angles(0, 0, 0.184))
    .mul(CFrame.Angles(0, math.pi - 0.12, 0))
    .mul(CFrame.Angles(-1.51, 0, 0));
  const copy = figure.Clone();
  place(copy, pose, face.CFrame, 1.53);
  copy.Parent = s.parent;
}

function print(s: Stage, id: SideRoom) {
  const card = new Stage(id, CFrame.identity, {}, 0, 0);
  printCard(card, id);
  const cf = s.cf.mul(new CFrame(-2.14, 2.4, 1.89)).mul(CFrame.Angles(-0.06, 0.122, 0.109));
  place(card.model, cf, CFrame.identity, 0.428);
  card.model.Name = 'Kept';
  card.model.Parent = s.parent;
  s.part('Clip', cf.mul(new CFrame(0, 1.13, 0.021)), new Vector3(0.183, 0.52, 0.173), gold);
}

// En vez de otra habitación, una maqueta de la loma que acabas de subir.
// Se ve la misma casa al fondo incluso después de haber entrado en ella.
function horizon(s: Stage) {
  const sky = Color3.fromRGB(114, 180, 223);
  const grass = Color3.fromRGB(119, 165, 76);
  s.box('Sky', 0, 5.27, -15.05, 7.47, 10.49, 0.2, sky, false, neon);
  const rear = s.at(new CFrame(0, 5.74, -14.61));
  for (const d of [-1, 1]) {
    oval(rear, 'Cloud', new CFrame(3.19 * d, 2.28 + d * 0.64, 0), new Vector3(3.11, 0.42, 0.29), ivory, neon);
    oval(rear, 'Cloud', new CFrame(2.94 * d, 2.48 + d * 0.64, 0), new Vector3(1.73, 0.69, 0.34), ivory, neon);
  }
  oval(rear, 'Hill', new CFrame(0, -3.44, 0.23), new Vector3(17, 7.26, 0.72), grass);
  const home = rear.at(new CFrame(0, 0.15, 0.46), 'House');
  home.box('Wall', 0, 0.36, 0, 1.98, 0.78, 0.31, chalk);
  home.box('Roof', 0.27, 0.98, 0, 1.69, 0.58, 0.34, poppy);
  const gable = home.at(new CFrame(-0.62, 0, 0.23));
  gable.box('Wall', 0, 0.48, 0, 0.94, 1.09, 0.38, ivory);
  for (let i = 0; i < 6; i++) {
    gable.box('Gable', 0, 1.03 + i * 0.105, 0, 0.93 - i * 0.146, 0.11, 0.38, ivory);
  }
  for (const d of [-1, 1]) {
    const beam = new CFrame(d * 0.27, 1.26, 0).mul(CFrame.Angles(0, 0, -0.943 * d));
    gable.part('Eave', beam, new Vector3(1.04, 0.083, 0.42), poppy);
  }
  gable.box('Window', 0, 0.57, 0.2, 0.26, 0.51, 0.08, ink);
  gable.box('Window', 0, 1.13, 0.2, 0.16, 0.23, 0.08, ink);
  home.box('Door', 0.21, 0.27, 0.16, 0.31, 0.56, 0.07, ink);
}

export function exposure(threshold: CFrame, chosen?: SideRoom, sleeper?: Model) {
  const s = new Stage('Field', threshold, {}, 0, 0);
  s.model.Name = 'Afterimage';
  s.box('Floor', 0, 0, -11.54, 7.24, 0.309, 7.25, C.paper);
  horizon(s);
  const fill = s.box('Bounce', -0.39, 7.1, -6.24, 0.1, 0.1, 0.1, ivory);
  fill.Transparency = 1;
  s.lamp(fill, ivory, 12, 1.47);
  s.box('Ceiling', 0, 10.5, -11.54, 7.25, 1, 7.25, ivory);
  const desk = s.at(new CFrame(0, 0.15, -10.05));
  drawDesk(desk, false);
  if (chosen) {
    print(desk, chosen);
  }
  if (sleeper) {
    dreamer(desk, sleeper);
  }
  const body = desk.at(new CFrame(1.023, -0.304, 0.08).mul(CFrame.Angles(0, math.pi - 0.117, 0)), 'Camera');
  cameraBody(body, vigil.test);
  const lens = body.at(new CFrame(0, 4, -1.55).mul(CFrame.Angles(0, math.pi, 0)), 'IrisCamera');
  const gaze = eye(lens, 0.49, ink, true);
  // La única colisión del interior sigue siendo la de la casa original.
  for (const p of s.model.GetDescendants()) {
    if (p.IsA('BasePart')) {
      p.CanCollide = false;
      p.CanTouch = false;
      p.CanQuery = false;
    }
  }
  return { model: s.model, gaze, lens: lens.cf };
}
