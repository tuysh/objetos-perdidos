import { Colors as C, Fonts } from 'common/shared/Theme';
import * as Copy from 'game/shared/story/Dream';
import * as Gate from './Gate';
import { library, shelfGap, shelfSpacing } from './Library';
import { infill } from './SideRoom';
import type { Stage } from './Stage';

const green = Color3.fromRGB(41, 96, 83);
const wood = Color3.fromRGB(208, 140, 85);
const steel = Color3.fromRGB(69, 85, 94);
const chalk = Enum.Material.Neon;

function desks(s: Stage) {
  const panel = s.box('Blackboard', -17, 7, -45.81, 29, 9, 0.41, green);
  s.sign(panel, Copy.sign.lesson, C.paper, Enum.NormalId.Back, Fonts.hand);
  s.box('Ledge', -17, 2.5, -45.37, 30, 0.38, 0.9, wood);
  for (let x = -26; x <= -6; x += 10) {
    for (let z = -24; z <= 24; z += 12) {
      const d = s.at(new CFrame(x, 0, z), 'Desk');
      for (const dir of [-1, 1]) {
        d.box('Leg', dir * 2.25, 1.32, 0, 0.25, 2.64, 2.5, steel, true);
        d.box('Leg', dir * 1.18, 1.03, 3.71, 0.26, 2.06, 1.56, steel, true);
      }
      d.box('Tray', 0, 2.43, 0, 5.1, 0.3, 3, wood, true);
      d.box('Seat', 0, 1.83, 3.7, 3.2, 0.31, 2.64, wood, true);
      d.box('Back', 0, 2.72, 4.9, 3.2, 1.81, 0.25, green, true);
      if (x === -6 && z === (s.variant === 0 ? -12 : 12)) {
        d.detail('Lid').box('Top', 0, 3, 0, 5.6, 0.54, 3.6, wood, true);
        d.detail('OpenDesk').part(
          'Top',
          new CFrame(0, 4, -2.11).mul(CFrame.Angles(1.25, 0, 0)),
          new Vector3(5.6, 0.44, 3.6),
          wood,
          true,
        );
        d.object('Diario', new CFrame(0, 2.59, 0), 2.6);
        d.view('Skip', new Vector3(7, 7, 3.8), new Vector3(0, 3, 0));
      } else {
        d.box('Top', 0, 3, 0, 5.6, 0.54, 3.6, wood, true);
      }
    }
  }
}

function hopscotch(s: Stage) {
  const skipped = s.variant === 0 ? 3 : 7;
  const layout = [
    [0, 0],
    [-1, 1],
    [1, 1],
    [0, 2],
    [0, 3],
    [-1, 4],
    [1, 4],
    [0, 5],
    [0, 6],
  ];
  const coordList = layout;
  for (let i = 1; i <= coordList.size(); i++) {
    const coord = coordList[i - 1];
    const x = 7 + 2.51 * coord[0];
    const z = 16 - 5.02 * coord[1];
    const p = s.box('Square', x, 0.072, z, 4.88, 0.05, 4.88, green);
    s.sign(p, tostring(i), C.paper, Enum.NormalId.Top);
    for (const dir of [-1, 1]) {
      s.box('Chalk', x + 2.46 * dir, 0.11, z, 0.14, 0.05, 5, C.paper, false, chalk);
      s.box('Chalk', x, 0.11, z + 2.46 * dir, 5, 0.05, 0.14, C.paper, false, chalk);
    }
    if (i === skipped) {
      s.square = p.CFrame; // Se pisa. No tiene prompt que delate la respuesta.
    } else {
      p.SetAttribute('Hop', i);
    }
  }
  // Dos pisadas sin nadie encima. Dejan ver el número al pasar.
  for (const side of [-1, 1]) {
    for (const shape of [
      [-0.79, 1.08, 1.28],
      [0.06, 0.73, 0.55],
      [0.77, 0.89, 0.74],
    ]) {
      const offset = new CFrame(0.84 * side, 0, side * 0.24)
        .mul(CFrame.Angles(0, -0.12 * side, 0))
        .mul(new CFrame(0, 0, shape[0]));
      const p = s.part(
        'HopShadow',
        new CFrame(7, 0.17, 16).mul(offset),
        new Vector3(shape[1], 0.04, shape[2]),
        C.night,
      );
      p.Transparency = 0.09;
      p.CastShadow = false;
      p.SetAttribute('Foot', offset);
    }
  }
}

export function buildSchool(s: Stage) {
  library(s);
  s.box('Planks', 0, -0.5, 0, 74, 1, 92, wood, true, Enum.Material.WoodPlanks);
  s.box('Ceiling', 0, 21.5, 0, 74, 1, 92, C.paper, true);
  for (const dir of [-1, 1]) {
    if (dir > 0) {
      s.box('Wall', 37.5 * dir, 10, 0, 1, 22, 92, C.paper, true);
    }
    s.box('Wall', 0, 10, 46.5 * dir, 75, 22, 1, C.mint, true);
    const dado = (z: number, length: number) => {
      s.box('Dado', 36.94 * dir, 2, z, 0.15, 4, length, green);
    };
    if (dir < 0) {
      infill(46, 0, shelfSpacing, shelfGap, dado);
    } else {
      dado(0, 92);
    }
    for (let i = -3; i <= 3; i++) {
      const z = 12 * i;
      if (dir < 0 ? math.abs(i) !== 2 : i !== 0) {
        s.box('Glass', 36.81 * dir, 11, z, 0.41, 13, 10, C.sky, false, chalk);
        s.box('Cross', 36.47 * dir, 10, z, 0.42, 0.43, 10, C.paper);
        s.box('Sill', 36.12 * dir, 4.47, z, 2, 0.48, 11, C.paper);
      }
    }
    for (let z = -30; z <= 30; z += 20) {
      const p = s.box('Tube', dir * 14, 19, z, 14, 0.37, 1, C.moon, false, chalk);
      s.lamp(p, dir < 0 ? C.butter : C.mint, 32, 1.27, Enum.NormalId.Bottom);
    }
  }
  desks(s);
  hopscotch(s);
  // Arriba, la escalera desaparece a través del techo.
  for (let i = 1; i <= 16; i++) {
    s.box('Stair', 34 - 1.92 * i, 1.24 * i, -40, 2, 1.28, 11, green, true);
  }
  Gate.draw(s, 'near', new CFrame(7, 0, 45.28), 'doors', wood);
  Gate.draw(s, 'far', new CFrame(13, 0, -45.21).mul(CFrame.Angles(0, math.pi, 0)), 'open', green);
  Gate.draw(s, 'cross', new CFrame(36.2, 0, 0).mul(CFrame.Angles(0, math.pi / 2, 0)), 'open', steel);
  if (!s.routes.cross) {
    s.box('Child', 36, 4.42, 0, 0.16, 2.42, 1.24, C.plum);
    s.box('Seat', 36, 3.27, 0, 0.16, 0.26, 2.35, C.butter);
  }
}
