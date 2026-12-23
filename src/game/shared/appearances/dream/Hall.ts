import { Colors as C } from 'common/shared/Theme';
import { WorldCopy as Copy } from 'game/shared/story/WorldCopy';
import * as Gate from './Gate';
import { hallGap, hallSpacing, laundry } from './Laundry';
import { infill } from './SideRoom';
import type { Stage } from './Stage';

// Una luz bajo una de las puertas proyecta el tendedero del Campo.
const brass = Color3.fromRGB(242, 183, 109);
const oak = Color3.fromRGB(145, 86, 63);
const walnut = Color3.fromRGB(80, 46, 49);
const wallpaper = Color3.fromRGB(244, 205, 156);
const velvet = Color3.fromRGB(139, 53, 76);
const neon = Enum.Material.Neon;

function clue(s: Stage) {
  const light = s.box('Sun', 0, 0.17, -0.35, 5.2, 0.28, 0.2, C.butter, false, neon);
  s.lamp(light, C.butter, 10, 2.4);
  s.box('Ray', 0, 0.113, -3.5, 5.1, 0.03, 6.3, C.butter, false, neon).Transparency = 0.22;
  s.box('Clothesline', 0, 0.14, -2, 5.1, 0.03, 0.067, walnut);
  for (let i = -1; i <= 1; i++) {
    const z = i === 0 ? 1.3 : 0.87;
    const shadow = s.box('Laundry', 1.59 * i, 0.14, -2 - z, 1.36, 0.03, z * 2, walnut);
    shadow.SetAttribute('Draft', i);
    s.box('Pin', 1.59 * i - 0.38, 0.14, -1.9, 0.11, 0.04, 0.52, walnut);
  }
  s.action('Lift', 1.93, 3.5, -0.6, 6);
  const paper = s.detail('HallCorner', new CFrame(4.16, 3.4, 0.38));
  paper.part(
    'Peel',
    new CFrame(0, 0.77, -0.52).mul(CFrame.Angles(0.63, 0, 0)),
    new Vector3(2.4, 1.8, 0.085),
    C.paper,
  );
  paper.box('Gap', 0, 0, 0, 2.3, 2, 0.1, walnut);
  paper.box('Polaroid', 0, -0.26, -0.19, 1.67, 1.34, 0.12, C.paper, false, neon);
  paper.box('Sky', 0, -0.16, -0.26, 1.45, 0.9, 0.04, C.sky);
  paper.box('Roof', 0.36, -0.47, -0.29, 0.72, 0.29, 0.04, C.rose);
  paper.action('HallCorner', 0, 0, -0.83);
}

function door(s: Stage, number: number, chosen: boolean) {
  for (const x of [-2.82, 2.82]) {
    s.box('Frame', x, 4.31, 0, 0.4, 8.62, 0.6, walnut);
  }
  s.box('Crown', 0, 8.7, 0, 6.36, 0.45, 0.79, walnut);
  s.box('Oak', 0, 4.37, 0, 5.28, 8.25, 0.37, oak);
  for (const y of [2.12, 6.65]) {
    s.box('Trim', 0, y, -0.21, 4.36, 2.83, 0.12, walnut);
    s.box('Panel', 0, y, -0.25, 4.16, 2.63, 0.1, oak);
  }
  const plate = s.box('Brass', 0, 6.58, -0.36, 2.38, 1.33, 0.1, brass);
  s.sign(plate, Copy.hallDoorNumber, C.ink);
  s.box('Lock', 1.95, 3.51, -0.28, 0.47, 1.23, 0.25, brass);
  s.box('Handle', 1.61, 3.61, -0.51, 0.87, 0.17, 0.28, brass);
  if (chosen) {
    clue(s);
  } else {
    s.action(`Door${number}`, 1.94, 3.5, -0.6, 4.7);
  }
}

// Una sola silueta pasa entre las láminas de una misma pared.
function walker(s: Stage) {
  function cut(x: number, y: number, w: number, h: number, stride?: number) {
    const piece = s.box('Walker', 0, 6, 0, w, h, 0.038, C.plum);
    piece.Transparency = 1;
    piece.CastShadow = false;
    piece.SetAttribute('Print', new Vector3(x, y, stride ?? 0));
  }
  cut(0, 0.38, 0.41, 0.41);
  cut(0, -0.062, 0.37, 0.56);
  for (const d of [-1, 1]) {
    cut(d * 0.238, 0, 0.09, 0.38, -d);
    cut(d * 0.095, -0.49, 0.14, 0.38, d);
  }
}

export function buildHall(s: Stage) {
  walker(s);
  laundry(s, wallpaper);
  s.box('Floor', 0, -0.5, 0, 19, 1, 114, oak, true, Enum.Material.Wood);
  s.box('Runner', 0, 0.015, 0, 11, 0.03, 112, velvet, false, Enum.Material.Fabric).CanQuery = true;
  s.box('Ceiling', 0, 12.53, 0, 19, 1, 114, C.paper, true);
  for (const side of [-1, 1]) {
    s.box('End', 0, 6, 56.5 * side, 19, 12, 1, wallpaper, true);
    const panel = (z: number, length: number) => {
      s.box('Dado', 8.89 * side, 1.75, z, 0.26, 3.5, length, oak);
      s.box('Rail', 8.8 * side, 3.51, z, 0.46, 0.29, length, walnut);
    };
    if (side > 0) {
      s.box('Paper', 9.5 * side, 6, 0, 1, 12, 112, wallpaper, true);
      panel(0, 112);
    } else {
      infill(56, 0, hallSpacing, hallGap, panel);
    }
    s.box('Moulding', 8.82 * side, 11.67, 0, 0.41, 0.7, 112, C.paper);
    for (let j = 1; j <= 2; j++) {
      s.box('Braid', side * (5.14 - j * 0.31), 0.04, 0, 0.17, 0.024, 112, brass);
    }
    for (let i = -27; i <= 27; i++) {
      if (side < 0 && math.abs(math.abs(2 * i) - hallSpacing) < 5) {
        continue;
      }
      s.box('Stripe', 8.98 * side, 7.5, i * 2, 0.06, 8, 0.38, Color3.fromRGB(233, 179, 136));
    }
    for (let i = 1; i <= 6; i++) {
      const z = 56 - 16 * i;
      if (side < 0 && math.abs(z) === hallSpacing) {
        continue;
      }
      const cf = new CFrame(8.31 * side, 0, z).mul(CFrame.Angles(0, (side * math.pi) / 2, 0));
      if (side === 1 && i === 3) {
        Gate.draw(s, 'cross', cf, 'closet', C.paper);
      } else {
        const chosen = s.variant === 0 ? side === -1 && i === 4 : side === 1 && i === 5;
        door(s.at(cf, '204'), i + (side + 1) * 3, chosen);
      }
    }
  }
  for (let i = -3; i <= 3; i++) {
    const z = i * 16;
    s.box('Fixture', 0, 11.9, z, 4.9, 0.54, 3.4, walnut);
    const lamp = s.box('MilkGlass', 0, 11.51, z, 4.48, 0.32, 3.08, C.butter, false, neon);
    s.lamp(lamp, C.butter, 22, 1.14, Enum.NormalId.Bottom);
    if (i === -1) {
      lamp.SetAttribute('Fault', true);
    }
    for (const side of [-1, 1]) {
      const art = s.at(new CFrame(8.8 * side, 6.8, z).mul(CFrame.Angles(0, (side * math.pi) / 2, 0)));
      art.box('Frame', 0, 0, 0, 3.6, 3.1, 0.3, walnut);
      const canvas = art.box('Sky', 0, 0, -0.16, 3.12, 2.6, 0.06, C.sky);
      if (side === (s.variant === 0 ? -1 : 1)) {
        canvas.SetAttribute('Canvas', i + 4);
      }
      art.box('Field', 0, -0.82, -0.2, 3.12, 0.96, 0.04, C.ok);
      art.box('Sun', 0.73, 0.53, -0.22, 0.59, 0.59, 0.04, C.butter);
    }
  }
  // El biombo quiebra la línea de visión y deja paso por ambos lados.
  for (let i = -1; i <= 1; i++) {
    const panel = s.at(
      new CFrame(1.75 + i * 2.69, 0, -46 + (i % 2) * 0.3).mul(CFrame.Angles(0, ((i % 2) - 0.5) * 0.66, 0)),
    );
    panel.box('Oak', 0, 4.4, 0, 2.86, 8.8, 0.22, oak, true);
    panel.box('Screen', 0, 4.4, 0, 2.59, 8.32, 0.29, C.peach);
    for (let y = 2; y <= 8; y += 2) {
      panel.box('Rail', 0, y, 0, 2.62, 0.08, 0.33, oak);
    }
  }
  Gate.draw(s, 'near', new CFrame(0, 0, 55.25), 'doors', C.paper);
  Gate.draw(s, 'far', new CFrame(0, 0, -55.25).mul(CFrame.Angles(0, math.pi, 0)), 'velvet', brass);
}
