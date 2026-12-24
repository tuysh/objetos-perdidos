import * as LP from 'common/shared/LowPoly';
import { Colors as C } from 'common/shared/Theme';
import type { RoomId } from 'game/shared/dream/Map';
import { ink, ivory, oval } from './Porcelain';
import type { Door, Stage } from './Stage';

// El eje -Z de cada marco mira HACIA DENTRO del escenario. Piso y señal de destino
// llegan hasta el borde. El jugador cruza al caminar, sin un menú de teletransporte.
const neon = Enum.Material.Neon;
const floors: Record<RoomId, Color3> = {
  Field: Color3.fromRGB(129, 201, 95),
  Hall: Color3.fromRGB(157, 75, 91),
  Pool: Color3.fromRGB(88, 188, 208),
  School: Color3.fromRGB(178, 126, 82),
  Park: Color3.fromRGB(75, 136, 129),
  Gallery: C.paperDim,
  Party: C.peach,
  Station: C.inkSoft,
  Beach: Color3.fromRGB(251, 218, 151),
};

function bunting(s: Stage) {
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.94;
    const y = 7.15 + i * i * 0.095;
    const hue = [C.rose, C.butter, C.sky, C.mint][i % 4];
    LP.triangle(
      s.cf.mul(new Vector3(x - 0.46, y, -0.61)),
      s.cf.mul(new Vector3(x + 0.46, y, -0.61)),
      s.cf.mul(new Vector3(x, y - 1, -0.61)),
      s.props('Flag', hue),
    );
  }
}

// La misma pantufla de conejo del pijama. Se distingue antes de oír la página
// y queda a un lado de las pistas del destino.
function slipper(s: Stage) {
  const tilt = new CFrame(-2.27, 4.94, -0.94).mul(CFrame.Angles(-0.264, 0.192, -0.167));
  const shoe = s.at(tilt, 'Slipper');
  const start = new Vector3(-2.1, 8.59, -0.4);
  const tip = tilt.mul(new Vector3(0.22, 0.654, -0.34));
  const cord = CFrame.lookAt(start.Lerp(tip, 0.5), tip);
  s.part('LooseEnd', cord, new Vector3(0.051, 0.051, tip.sub(start).Magnitude), C.pink, false, neon);
  oval(shoe, 'Sole', CFrame.identity, new Vector3(0.96, 0.27, 1.49), C.rose);
  oval(shoe, 'Fur', new CFrame(0, 0.18, 0), new Vector3(0.99, 0.55, 1.57), ivory);
  oval(shoe, 'Opening', new CFrame(0, 0.399, 0.29), new Vector3(0.63, 0.125, 0.66), C.ink);
  for (const d of [-1, 1]) {
    const ear = new CFrame(d * 0.219, 0.604, -0.34).mul(CFrame.Angles(-0.212, 0, -d * 0.32));
    oval(shoe, 'Ear', ear, new Vector3(0.197, 0.71, 0.11), ivory);
    oval(shoe, 'Lining', ear.mul(new CFrame(0, 0, -0.046)), new Vector3(0.117, 0.48, 0.051), C.pink);
    oval(shoe, 'Stitch', new CFrame(d * 0.182, 0.284, -0.671), new Vector3(0.071, 0.094, 0.059), ink);
  }
  oval(shoe, 'Nose', new CFrame(0, 0.196, -0.78), new Vector3(0.14, 0.1, 0.076), C.rose);
}

function hint(s: Stage, room: RoomId) {
  s.box('Spill', 0, 0.036, -2.2, 5.7, 0.06, 4.6, floors[room]);
  s.box('Seam', 0, 0.088, -2.5, 0.21, 0.04, 5, C.paper, false, neon);
  if (room === 'School') {
    for (let i = 1; i <= 4; i++) {
      const w = i % 2 === 0 ? 1.1 : 1.85;
      for (const dir of [-1, 1]) {
        s.box('Chalk', dir * w, 0.105, -i, 0.08, 0.03, 1, C.paper);
      }
      s.box('Chalk', 0, 0.105, 0.5 - i, w * 2, 0.03, 0.08, C.paper);
    }
  } else if (room === 'Pool') {
    for (let i = 1; i <= 4; i++) {
      s.box('Grout', 0, 0.07, -i, 5.7, 0.03, 0.043, C.moon);
      s.box('Grout', (i - 2.5) * 1.12, 0.07, -2.2, 0.043, 0.03, 4.5, C.moon);
    }
  } else if (room === 'Party') {
    bunting(s);
  } else if (room === 'Beach' || room === 'Station') {
    for (let i = 1; i <= 9; i++) {
      const p = new CFrame(2.4 * math.sin(i * 9), 0.101, -1 - i * 0.44).mul(CFrame.Angles(0, i, 0));
      s.part(
        'Trail',
        p,
        room === 'Beach' ? new Vector3(0.3, 0.14, 0.24) : new Vector3(0.51, 0.045, 0.89),
        i % 2 === 0 ? C.butter : C.paper,
      );
    }
  } else if (room === 'Field') {
    for (let i = 1; i <= 12; i++) {
      s.part(
        'Grass',
        new CFrame(2.6 * math.sin(i * 5), 0.3, -i * 0.4).mul(CFrame.Angles(0, 0, math.cos(i) * 0.5)),
        new Vector3(0.12, 0.6, 0.12),
        C.ok,
      );
    }
  } else if (room === 'Gallery') {
    for (let i = 1; i <= 5; i++) {
      s.box('Shutter', 0, 8.53 - i * 0.36, -0.51, 6.2, 0.29, 0.27, C.inkSoft);
    }
  } else if (room === 'Park') {
    for (let i = 1; i <= 2; i++) {
      s.box('Chain', i * 2.6 - 3.9, 6.8, -0.64, 0.08, 3.2, 0.08, C.ink);
    }
    s.box('Swing', 0, 5.24, -0.65, 3.1, 0.19, 0.8, C.butter);
  } else if (room === 'Hall') {
    for (const dir of [-1, 1]) {
      s.box('Braid', dir * 2.45, 0.08, -2.2, 0.15, 0.07, 4.4, C.butter);
    }
  }
}

export function draw(stage: Stage, port: Door, cf: CFrame, style: string, trim: Color3) {
  const s = stage.at(cf, port);
  const exit = stage.routes[port];
  if (!exit) {
    // En la última fila el paso es una ventana. Una pared sin costura nunca transporta.
    s.box('Glass', 0, 4.7, 0.2, 6, 4.5, 0.42, C.sky, true);
    s.box('Sill', 0, 2.5, 0, 6.5, 0.2, 0.9, trim);
    s.box('Horizon', 0, 3.1, -0.04, 6, 1.1, 0.15, C.ok);
    s.box('String', 0, 4.15, -0.17, 4.3, 0.05, 0.07, C.ink);
    s.box('Sheet', 0.6, 3.72, -0.24, 1.65, 0.86, 0.1, C.paper);
    return;
  }
  stage.gates[port] = s.cf;
  const veil = s.box('Passage', 0, 4.28, 0.42, 6.55, 8.56, 0.52, C.night, true);
  veil.SetAttribute('Beyond', exit.room);
  for (const side of [-1, 1]) {
    s.box('Jamb', side * 3.35, 4.35, 0, 0.36, 8.7, 0.65, trim, true);
    s.box('Leak', side * 3.07, 4.15, -0.15, 0.13, 8.3, 0.08, C.paper, false, neon);
  }
  s.box('Lintel', 0, 8.58, 0, 7, 0.42, 0.72, trim);
  if (style === 'linen' || style === 'curtain' || style === 'velvet') {
    const fabric = style === 'velvet' ? C.rose : C.mint;
    const shade = style === 'linen' ? C.paper : fabric;
    for (let i = 0; i <= 11; i++) {
      const side = i < 6 ? -1 : 1;
      const col = i % 2 === 0 ? shade : shade.Lerp(C.ink, 0.12);
      const fold = s.box(
        'Fold',
        (i - 5.5) * 0.5 + side * 0.09,
        4.32,
        -0.19 - (i % 2) * 0.05,
        0.52,
        8,
        0.17,
        col,
      );
      fold.SetAttribute('Flutter', i);
    }
  } else if (style === 'closet') {
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 4; i++) {
        s.box('Towel', side * 2.34, 1.1 + i * 1.5, -0.26, 1.41, 1.37, 0.75, i % 2 === 0 ? C.paper : C.sky);
      }
    }
  } else if (style === 'doors') {
    for (const side of [-1, 1]) {
      s.box('Leaf', side * 1.58, 4.15, -0.09, 2.7, 8.2, 0.2, trim);
      s.box('Glass', side * 1.58, 5.7, -0.25, 2.1, 3.2, 0.12, C.sky, false, neon);
      s.box('Push', side * 1.58, 3.55, -0.24, 2.4, 0.24, 0.16, C.paper);
    }
  }
  hint(s, exit.room);
  if (stage.stitch && stage.stitch === exit.id) {
    veil.SetAttribute('Stitch', true);
    slipper(s);
    for (let i = -3; i <= 3; i++) {
      s.part(
        'Thread',
        new CFrame(i * 0.7, 8.59, -0.4).mul(CFrame.Angles(0, 0, 0.66)),
        new Vector3(0.1, 0.36, 0.12),
        C.pink,
        false,
        neon,
      );
    }
  }
  s.lamp(veil, floors[exit.room].Lerp(C.paper, 0.5), 11, 1.45, Enum.NormalId.Front);
  return s;
}
