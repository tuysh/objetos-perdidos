// El paseo queda a la altura del agua. Por encima de la cabeza pasa otra marea.
import { Colors as C } from 'common/shared/Theme';
import { chalk, gold, ink, ivory, neon, oval, poppy, turn } from './Porcelain';
import { camera, extend } from './SideRoom';
import type { Stage } from './Stage';

const deep = Color3.fromRGB(22, 60, 84);
const teal = Color3.fromRGB(34, 138, 151);
const surf = Color3.fromRGB(102, 204, 204);
const coral = Color3.fromRGB(210, 81, 66);
const oak = Color3.fromRGB(139, 103, 78);

function beachDoor(s: Stage, shade: Color3, main: boolean) {
  for (const x of [-3.92, 3.92]) {
    s.box('Casing', x, 5.24, 0, 0.51, 10.48, 1.19, ivory, main, Enum.Material.Wood);
    s.box('Trim', x, 5.24, 0.56, 0.22, 10.48, 0.29, gold);
  }
  s.box('Lintel', 0, 10.55, 0, 8.57, 0.73, 1.29, ivory);
  const panel = s.at(
    new CFrame(-3.66, 0, 0).mul(CFrame.Angles(0, main ? -1.19 : 0.47, 0)).mul(new CFrame(3.66, 0, 0)),
  );
  panel.box('Door', 0, 5.09, 0, 7.31, 10.18, 0.37, shade, main, Enum.Material.Wood);
  for (const y of [2.61, 7.52]) {
    panel.box('Panel', 0, y, 0.2, 6.25, 3.91, 0.12, deep);
    panel.box('Panel', 0, y, 0.33, 5.89, 3.54, 0.18, shade);
  }
  oval(panel, 'Knob', new CFrame(2.93, 4.96, 0.59), new Vector3(0.79, 0.79, 0.85), gold, Enum.Material.Metal);
}

function tideCeiling(s: Stage) {
  const light = s.box('Sun', 0, 17.94, -42, 107.8, 0.31, 83.86, surf, false, neon);
  s.lamp(light, C.sky, 50, 1.58, Enum.NormalId.Bottom);
  for (let i = 0; i < 16; i++) {
    const z = -3.2 - i * 5.2;
    const swell = oval(
      s,
      'Current',
      new CFrame(0, 17.24 + math.cos(i), z).mul(CFrame.Angles(0, 0, 0.021 * math.sin(i))),
      new Vector3(154, 2.84, 8.86),
      i % 2 === 0 ? teal : surf,
    );
    swell.Transparency = 0.48;
    swell.CastShadow = false;
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = -10 - i * 12.86;
      const post = s.at(new CFrame(side * 24, 0, z));
      post.box('Pile', 0, 8.89, 0, 1.37, 17.83, 1.37, oak, true, Enum.Material.Wood);
      post.box('Lashing', 0, 3, 0, 1.53, 1.05, 1.53, ivory);
      post.box('Buoy', 0, 5.29, 0, 1.51, 1.58, 1.51, coral);
      if (i % 2 === 0) {
        const lamp = post.box('PierLight', 0, 8.66, 0, 1.76, 2.14, 1.76, C.butter, false, neon);
        post.lamp(lamp, C.butter, 22, 1.52);
      }
      const pose = new CFrame(side * (36 + math.sin(i) * 4), 3 + math.cos(i), z).mul(
        CFrame.Angles(0, -side * (0.92 + math.sin(i) * 0.46), 0.24 * math.cos(i)),
      );
      beachDoor(s.at(pose, 'Afloat'), i % 2 === 0 ? teal : coral, false);
    }
    for (let i = 0; i < 9; i++) {
      const p = s.at(new CFrame(side * 15, 0, -14 - 7.31 * i));
      const angle = (i * turn) / 9;
      oval(
        p,
        'Ball',
        new CFrame(3.52 * math.cos(angle), 0.42, 2.43 * math.cos(i)),
        new Vector3(1.84, 1.7, 1.83),
        i % 2 === 0 ? ivory : coral,
      );
    }
  }
}

export function tide(room: Stage) {
  const s = extend(room, 'Beach', {
    side: -1,
    wall: 62,
    span: 70,
    top: 18,
    spacing: 30,
    gap: 17,
    width: 108,
    depth: 84,
    height: 18,
    paint: C.sky,
    lining: deep,
    floor: teal,
    material: Enum.Material.Slate,
  });
  const water = s.box('Shallows', 0, 0.018, -42, 107.97, 0.11, 83.96, teal);
  water.Reflectance = 0.19;
  water.CanQuery = true;
  water.SetAttribute('ShallowWater', true);
  tideCeiling(s);
  for (let i = 0; i < 24; i++) {
    const tile = s.box(
      'Board',
      0,
      0.13,
      -3.23 * i - 1.69,
      10.31,
      0.25,
      3.04,
      oak,
      true,
      Enum.Material.WoodPlanks,
    );
    tile.CanQuery = true;
  }
  const frame = s.at(new CFrame(0, 0.26, -72));
  beachDoor(frame, poppy, true);
  const sun = frame.box('Light', 0, 5.11, -0.17, 7.41, 10.3, 0.31, C.butter, false, neon);
  frame.lamp(sun, C.peach, 21, 2.7);
  const reveal = frame.detail('EvidenceBeach');
  for (let i = -1; i <= 1; i++) {
    const pos = new CFrame(1.33 + i * 0.47, 5.17 - i * 2.91, 2.15 + i * 0.73).mul(
      CFrame.Angles(-0.32 * i, i * 0.69, 0.32 * i - 0.17),
    );
    const print = reveal.at(pos);
    print.box('Paper', 0, 0, 0, 2.48, 2.83, 0.09, ivory);
    print.box('Print', 0, 0.19, 0.063, 2.18, 2, 0.069, ink);
    oval(print, 'Moon', new CFrame(0, 0.19, 0.16), new Vector3(1.44, 1.44, 0.13), chalk, neon);
    oval(print, 'Pupil', new CFrame(-0.19 * i, 0.2, 0.28), new Vector3(0.99, 0.99, 0.086), ink);
  }
  camera(s, 'Beach', new Vector3(2, 0.26, -51), new Vector3(0, 5.21, -72));
}
