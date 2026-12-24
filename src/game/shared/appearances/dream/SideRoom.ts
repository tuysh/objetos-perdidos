// Dos bocas a la misma altura del suelo. La cámara roja distingue un desvío de un paso.
// El fondo siempre avanza por -Z local, aun cuando la puerta se abra a la derecha.
import { Colors as C } from 'common/shared/Theme';
import { negatives, type SideRoom } from 'game/shared/dream/Album';
import { wings } from 'game/shared/story/Vigil';
import { chalk, gold, ink, ivory, neon, oval, poppy } from './Porcelain';
import type { Stage } from './Stage';

interface Passage {
  side: number;
  wall: number;
  span: number;
  top: number;
  y?: number;
  z?: number;
  gap: number;
  spacing: number;
  width: number;
  depth: number;
  height: number;
  paint: Color3;
  lining: Color3;
  floor: Color3;
  material: Enum.Material;
}

export function infill(
  span: number,
  center: number,
  spacing: number,
  gap: number,
  part: (z: number, length: number) => void,
) {
  for (const side of [-1, 1]) {
    const limit = center + side * (spacing + gap / 2);
    part((limit + side * span) / 2, span - limit * side);
  }
  part(center, 2 * spacing - gap);
}

function jambs(s: Stage, spacing: number, gap: number) {
  for (const dir of [-1, 1]) {
    const entrance = s.at(new CFrame(dir * spacing, 0, 0), 'Portal');
    entrance.box('Strip', 0, 0.059, 0.31, gap, 0.083, 1.14, poppy);
    for (const x of [-1, 1]) {
      entrance.box('Frame', (x * gap) / 2, 4.43, 0.056, 0.29, 8.97, 1.37, ink, true);
    }
  }
}

export function extend(room: Stage, name: SideRoom, c: Passage) {
  const y = c.y ?? 0;
  const z = c.z ?? 0;
  const frame = new CFrame(c.side * c.wall, y, z).mul(CFrame.Angles(0, (-c.side * math.pi) / 2, 0));
  const s = room.at(frame, 'Annex');
  const h = c.top - y;
  jambs(s, c.spacing, c.gap);
  infill(c.span, z, c.spacing, c.gap, (mid, length) => {
    room.box('Wall', c.side * (c.wall + 0.5), y + (h - 1) / 2, mid, 1, h + 1, length, c.paint, true);
  });
  for (const dir of [-1, 1]) {
    const x = dir * c.spacing;
    s.box('Arch', x, (h + 8.8) / 2, -0.5, c.gap, h - 8.8, 1, c.paint, true);
    const plate = s.box('Plaque', x, 9.73, 0.19, c.gap, 1.78, 0.51, ink);
    s.sign(plate, wings[name], chalk, Enum.NormalId.Back);
    const light = s.box('Bar', x, 8.87, 0.34, c.gap, 0.093, 0.51, ivory, false, neon);
    s.lamp(light, C.peach, 15, 1.26, Enum.NormalId.Bottom);
    s.box(
      'Wall',
      (dir * (c.width + 1)) / 2,
      c.height / 2,
      -c.depth / 2,
      1,
      c.height,
      c.depth,
      c.lining,
      true,
    );
  }
  s.box('Floor', 0, -0.5, -c.depth / 2, c.width, 1, c.depth, c.floor, true, c.material);
  s.box('Roof', 0, c.height + 0.5, -c.depth / 2, c.width, 1, c.depth, ivory, true);
  s.box('Wall', 0, c.height / 2, -c.depth - 0.5, c.width + 2, c.height, 1, c.lining, true);
  s.parent.SetAttribute('Entry', s.cf);
  s.parent.SetAttribute('Width', c.width);
  s.parent.SetAttribute('Depth', c.depth);
  return s;
}

export function tubes(s: Stage, y: number, z: number[], x: number, shade: Color3) {
  for (const depth of z) {
    for (const side of [-1, 1]) {
      const row = s.at(new CFrame(x * side, y, -depth));
      row.box('Case', 0, 0.18, 0, 9.21, 0.57, 1.84, ink);
      const light = row.box('Tube', 0, -0.19, 0, 8.69, 0.26, 1.24, shade, false, neon);
      row.lamp(light, shade, math.max(y * 2.3, 26), 1.48, Enum.NormalId.Bottom);
    }
  }
}

export function tripod(s: Stage, half: string) {
  for (let i = 0; i < 3; i++) {
    const leg = s.at(CFrame.Angles(0, (i * 2 * math.pi) / 3, 0));
    leg.beam('Leg', new Vector3(0, 0, 1.52), new Vector3(0, 3.71, 0), 0.13, ink, Enum.Material.Metal);
  }
  cameraBody(s, half);
}

export function cameraBody(s: Stage, half: string) {
  s.box('Body', 0, 4, 0, 2.85, 1.84, 1.56, poppy, true);
  s.box('Band', 0, 3.74, 0, 2.862, 0.39, 1.578, ivory);
  s.box('Flash', 0.81, 5.08, 0, 0.92, 0.44, 0.48, ivory, false, neon);
  s.box('Finder', -0.79, 4.54, 0.84, 0.68, 0.37, 0.19, ink);
  s.box('Shutter', -0.72, 5, 0, 0.43, 0.19, 0.47, gold);
  oval(s, 'Lens', new CFrame(0, 4, -0.89), new Vector3(1.61, 1.61, 1.15), ink);
  oval(s, 'Glass', new CFrame(0, 4, -1.29), new Vector3(1.21, 1.21, 0.53), C.inkSoft);
  for (const d of [-1, 1]) {
    s.box('Chrome', 1.362 * d, 3.93, 0.796, 0.062, 1.67, 0.059, ivory, false, Enum.Material.Metal);
    for (let i = 0; i < 4; i++) {
      s.box('Vent', (0.57 + i * 0.15) * d, 3.979, 0.812, 0.081, 0.241, 0.059, ink);
    }
    oval(
      s,
      'Screw',
      new CFrame(1.184 * d, 4.723, 0.817),
      new Vector3(0.112, 0.113, 0.032),
      gold,
      Enum.Material.Metal,
    );
  }
  s.box('Slot', 0, 3.38, 0.836, 1.641, 0.117, 0.108, ink);
  s.box('Glass', -0.79, 4.54, 0.951, 0.483, 0.257, 0.039, C.inkSoft, false, Enum.Material.Glass);
  s.box('Reflex', -0.97, 4.586, 0.978, 0.087, 0.107, 0.019, chalk, false, neon);
  const tag = s.box('Tag', 0, 3.07, 0.86, 2.65, 0.74, 0.14, ink);
  s.sign(tag, half, chalk, Enum.NormalId.Back);
  const bead = s.box('Bulb', 0.881, 4.57, 0.836, 0.29, 0.29, 0.18, gold, false, neon);
  s.lamp(bead, C.peach, 9, 0.94);
}

export function camera(room: Stage, name: SideRoom, at: Vector3, target: Vector3) {
  const frame = CFrame.lookAt(at, new Vector3(target.X, at.Y, target.Z));
  const s = room.at(frame, 'Instant');
  const id = `Print${name}`;
  const half = negatives.Feather.includes(name) ? wings.feather : wings.petal;
  tripod(s, half);
  s.action(id, 0, 4, 1.34);
  const print = s.detail(`Proof${name}`);
  print.box('Print', 0, 2.18, 0.9, 1.42, 1.29, 0.074, ivory);
  print.box('Ink', 0, 2.3, 0.958, 1.22, 0.84, 0.04, ink);
  room.view(id, frame.mul(new Vector3(0, 4, -1.58)), target);
}
