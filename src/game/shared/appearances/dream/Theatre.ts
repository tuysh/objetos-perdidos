// Las butacas miran hacia la puerta, como si quien entra fuera a cantar.
import { Colors as C } from 'common/shared/Theme';
import { wings } from 'game/shared/story/Vigil';
import { chalk, fabric, gold, ink, ivory, neon, oval, poppy, shade } from './Porcelain';
import { camera, extend } from './SideRoom';
import type { Stage } from './Stage';

const velvet = Color3.fromRGB(119, 26, 58);
const wine = Color3.fromRGB(62, 26, 47);
const plush = Color3.fromRGB(183, 61, 74);
const oak = Color3.fromRGB(147, 80, 53);

function audience(s: Stage) {
  for (const side of [-1, 1]) {
    for (const z of [-10, -18, -26]) {
      const bench = s.at(new CFrame(14 * side, 0, z));
      bench.box('Beam', 0, 1.56, 0, 18.7, 0.31, 2.77, wine, true);
      for (const dir of [-1, 1]) {
        bench.box('Leg', 8 * dir, 0.75, 0, 0.37, 1.42, 2.81, gold, true);
      }
      for (let i = -2; i <= 2; i++) {
        const seat = bench.at(new CFrame(i * 3.81, 2, 0));
        seat.box('Seat', 0, 0, 0, 3.53, 0.52, 3.17, plush, true, fabric);
        seat.box('Back', 0, 1.34, -1.38, 3.52, 3.19, 0.7, velvet, true, fabric);
        seat.box('Arm', 1.78, 0.66, 0, 0.24, 1.51, 3.19, oak);
        oval(seat, 'Headrest', new CFrame(0, 2.95, -1.41), new Vector3(3.41, 1.46, 0.81), velvet, fabric);
      }
    }
    for (const x of [4.68, 24.32]) {
      s.box('Footlight', side * x, 0.079, -18, 0.14, 0.08, 31.7, gold, false, neon);
    }
    for (const z of [-9, -27, -44]) {
      const sconce = s.box('Shade', 36.23 * side, 8.63, z, 1.38, 4.1, 1.55, C.peach, false, neon);
      s.lamp(sconce, C.peach, 31, 1.52);
      s.box('Bracket', 36 * side, 6.42, z, 1.91, 0.43, 2.11, gold);
    }
  }
}

function performance(s: Stage) {
  const scene = s.at(new CFrame(0, 3, -45));
  scene.box('Podium', 0, -1.51, 0, 62, 3, 19.8, oak, true, Enum.Material.WoodPlanks);
  for (let n = 1; n <= 4; n++) {
    const y = n * 0.6;
    scene.box('Step', 0, -3 + y / 2, 16.45 - 1.43 * n, 11, y, 1.46, oak, true, Enum.Material.Wood);
    scene.box('Lip', 0, -3 + y, 17.05 - 1.43 * n, 11, 0.062, 0.23, ivory);
  }
  for (let i = -10; i <= 10; i++) {
    const r = i % 2 === 0 ? velvet : plush;
    oval(scene, 'Curtain', new CFrame(3.19 * i, 6.06, -8.52), new Vector3(4.24, 27.1, 3.47), r, fabric);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      oval(
        scene,
        'Wing',
        new CFrame((15.42 + 3.4 * i) * side, 7.4, 7.62),
        new Vector3(4.16, 24, 4.49),
        i % 2 === 0 ? velvet : wine,
        fabric,
      );
    }
    const lamp = scene.box('Spot', side * 7, 14.64, 2, 3.25, 0.42, 3.67, C.butter, false, neon);
    scene.lamp(lamp, side === 1 ? C.sky : C.pink, 28, 2.56, Enum.NormalId.Bottom);
  }
  const poster = scene.box('Title', 0, 12.68, -5.22, 19.1, 2.43, 0.18, wine);
  scene.sign(poster, wings.song, ivory, Enum.NormalId.Back);
  for (let j = -6; j <= 6; j++) {
    oval(scene, 'Bulb', new CFrame(j * 1.49, 11.18, -5.19), new Vector3(0.42, 0.44, 0.41), C.butter, neon);
  }
  const mic = scene.at(new CFrame(-3.94, 0, 2.6));
  oval(mic, 'Base', new CFrame(0, 0.19, 0), new Vector3(2.19, 0.42, 2.19), ink);
  mic.box('Stand', 0, 2.58, 0, 0.14, 5.09, 0.14, shade, false, Enum.Material.Metal);
  oval(mic, 'Voice', new CFrame(0, 5.29, 0), new Vector3(1.11, 1.87, 0.91), shade, Enum.Material.Metal);
  for (let i = -2; i <= 2; i++) {
    mic.box('Slit', 0, 5.31 + i * 0.21, 0.42, 0.81, 0.11, 0.11, ink);
  }
  scene.box('Table', 1.66, 2, 0, 6.22, 4, 5.48, chalk, true, fabric);
  scene.box('Ribbon', 1.66, 2.8, 0, 6.31, 0.44, 5.54, poppy);
  const cake = scene.detail('EvidenceParty', new CFrame(1.66, 4, 0));
  function tier(y: number, height: number, width: number, color: Color3) {
    const pose = new CFrame(0, y, 0).mul(CFrame.Angles(0, 0, math.pi / 2));
    cake.part('Layer', pose, new Vector3(height, width, width), color).Shape = Enum.PartType.Cylinder;
  }
  tier(0.11, 0.21, 5.32, gold);
  tier(0.88, 1.42, 4.66, C.peach);
  tier(0.84, 0.22, 4.71, poppy);
  tier(1.59, 0.34, 4.81, ivory);
  for (let j = 0; j < 16; j++) {
    const angle = (j * math.pi) / 8;
    oval(
      cake,
      'Cream',
      new CFrame(2.26 * math.cos(angle), 1.51, 2.26 * math.sin(angle)),
      new Vector3(0.97, 0.73, 0.91),
      ivory,
    );
  }
  for (let n = 0; n < 8; n++) {
    const angle = (n * math.pi) / 4;
    const candle = cake.at(new CFrame(1.64 * math.sin(angle), 2.52, 1.64 * math.cos(angle)));
    candle.box('Wax', 0, 0, 0, 0.24, 1.59, 0.24, poppy);
    oval(candle, 'Flame', new CFrame(0, 1.12, 0), new Vector3(0.33, 0.73, 0.31), C.butter, neon);
  }
  cake.lamp(cake.box('Glaze', 0, 1.78, 0, 0.19, 0.12, 0.19, ivory), C.butter, 12, 1.8);
}

export function theatre(room: Stage) {
  const s = extend(room, 'Party', {
    side: 1,
    wall: 37,
    span: 47,
    top: 24,
    spacing: 22,
    gap: 13,
    width: 74,
    depth: 55,
    height: 18,
    paint: C.lavender,
    lining: wine,
    floor: velvet,
    material: fabric,
  });
  audience(s);
  performance(s);
  camera(s, 'Party', new Vector3(0, 0, -25), new Vector3(0, 8, -45));
}
