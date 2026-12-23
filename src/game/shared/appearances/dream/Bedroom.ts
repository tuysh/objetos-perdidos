import * as F from 'common/shared/appearances/Furniture';
import { Colors as C } from 'common/shared/Theme';
import * as Items from 'game/shared/appearances/Items';
import * as Copy from 'game/shared/story/Dream';
import { darkroom } from './Darkroom';
import * as Gate from './Gate';
import { limb, oval } from './Porcelain';
import { tokens } from './Prints';
import type { Stage } from './Stage';
import { witness } from './Witness';

// Vuelve la habitación del vestíbulo. Cada devolución deja algo físico en ella.
const colors: Record<number, Color3> = { 1: C.pink, 2: C.mint, 4: C.lavender, 6: C.sky };

function traces(s: Stage) {
  const chalk = s.detail('Trace_Diario').box('Chalk', -8.7, 5.4, 16.84, 9, 1.45, 0.05, C.inkSoft);
  s.sign(chalk, Copy.sign.chalk, C.paper);
  const chains = s.detail('Trace_Reloj');
  for (const dir of [-1, 1]) {
    chains.box('Scuff', dir * 1.4, 0.14, 0, 0.26, 0.05, 5.4, C.inkSoft);
  }
  const ring = s.detail('Trace_Anillo');
  for (let i = 1; i <= 12; i++) {
    const cf = new CFrame(1.9, 7.45, -16.6)
      .mul(CFrame.Angles(0, 0, (i * math.pi) / 6))
      .mul(new CFrame(0, 0.68, 0));
    ring.part('Circle', cf, new Vector3(0.36, 0.078, 0.05), C.paper);
  }
  Items.build('Vela', s.cf.mul(new CFrame(2.4, 3.16, -16.08)), 1.34, s.detail('Trace_Caja').parent);
  const ticket = s.detail('Trace_Medalla');
  ticket.box('Ticket', 0, 3.15, -16.11, 1.7, 0.06, 0.76, C.butter);
  ticket.box('Stamp', 0.43, 3.19, -16.11, 0.1, 0.05, 0.76, C.rose);
  const sand = s.detail('Trace_Brujula');
  for (let i = 1; i <= 23; i++) {
    sand.box('Sand', 4.2 + math.cos(i * 8) * 2, 0.08, -14 + math.sin(i) * 2, 0.23, 0.14, 0.3, C.butter);
  }
}

// Tras la pared se puede entrar hasta el cristal. El paisaje al otro lado es una maqueta.
function lookout(s: Stage, wallpaper: Color3) {
  s.box('Wall', 14.5, 7, -7.5, 1, 14, 19, wallpaper, true);
  s.box('Wall', 14.5, 7, 13.5, 1, 14, 7, wallpaper, true);
  s.box('Arch', 14.5, 11.5, 6, 1, 5, 8, wallpaper, true);
  s.detail('Sealed').box('Wall', 14.5, 4.5, 6, 1, 9, 8, wallpaper, true);
  const room = s.at(new CFrame(14, 0, 6).mul(CFrame.Angles(0, -math.pi / 2, 0)), 'Lookout');
  room.box('Floor', 0, -0.5, -5, 10, 1, 10, C.ink, true);
  room.box('Roof', 0, 14.5, -5, 10, 1, 10, C.ink, true);
  for (const x of [-4.5, 4.5]) {
    room.box('Wall', x, 7, -5, 1, 14, 10, C.plum, true);
  }
  room.box('Frame', 0, 1.22, -10, 10, 2.44, 0.5, C.plum, true);
  room.box('Frame', 0, 11.64, -10, 10, 4.88, 0.5, C.plum, true);
  room.box('Glass', 0, 5.7, -10, 10, 7, 0.2, C.moon, true).Transparency = 0.91;
  room.box('Sky', 0, 9, -45, 70, 40, 1, C.sky, false, Enum.Material.Neon);
  room.box('Grass', 0, -2.4, -25, 70, 3, 40, C.ok, true);
  for (const x of [-9, 9]) {
    room.box('Pole', x, 3, -28, 0.22, 8, 0.22, C.ink);
  }
  room.box('Line', 0, 7, -28, 18, 0.12, 0.12, C.ink);
  for (let i = -2; i <= 2; i++) {
    room.box('Sheet', 3.35 * i, 4.72, -28, 3, 4.5, 0.14, C.paper);
  }
  // La misma mesa y la misma vela, vistas desde la casa a escala de maqueta.
  room.box('Desk', 0, 0.48, -24.4, 4.12, 0.25, 1.85, C.inkSoft);
  room.box('Cloth', 0, 0.64, -24.4, 1.86, 0.06, 1.94, C.butter);
  for (const x of [-1.75, 1.75]) {
    room.box('Leg', x, -0.18, -24.4, 0.21, 1.47, 0.7, C.inkSoft);
  }
  Items.build('Vela', room.cf.mul(new CFrame(1.53, 0.65, -24.4)), 0.87, room.parent);
  s.lookout = room;
  room.action('Window', 0, 4, -9.5);
  room.view('Window', new Vector3(1.41, 7.38, -9.37), new Vector3(0, 0.29, -19.3));
}

export function buildBedroom(s: Stage, beds: number) {
  const wallpaper = colors[beds].Lerp(C.paper, 0.27);
  s.box('Floor', 0, -0.5, 0, 28, 1, 34, C.paperDim, true);
  s.box('Ceiling', 0, 14.5, 0, 29, 1, 34, C.paper, true);
  s.box('Wall', -14.5, 7, 0, 1, 14, 34, wallpaper, true);
  for (const z of [-17.5, 17.5]) {
    if (z < 0) {
      s.box('Wall', 0, 7, z, 30, 14, 1, wallpaper, true);
    } else {
      darkroom(s, wallpaper);
    }
    for (let i = -6; i <= 6; i++) {
      if (z > 0 && i >= 3) {
        continue;
      }
      s.box('Stripe', i * 2, 7, z * 0.97, 0.43, 14, 0.07, colors[beds]);
    }
  }
  lookout(s, wallpaper);
  const window = s.cf.mul(new CFrame(0, 6.45, -16.83)).mul(CFrame.Angles(0, math.pi, 0));
  const glass = F.window(window, new Vector2(8, 5.5), C.paper, s.parent);
  glass.Color = C.sky;
  glass.Material = Enum.Material.Neon;
  s.lamp(glass, C.sky, 22, 1.12, Enum.NormalId.Front);
  s.box('Rug', 0, 0.04, 0, 11, 0.08, 15, C.lavender, false, Enum.Material.Fabric).CanQuery = true;
  for (let i = 1; i <= beds; i++) {
    const cf = new CFrame(-13.8, 0, (i - (beds + 1) / 2) * math.min(8, 30 / beds)).mul(
      CFrame.Angles(0, -math.pi / 2, 0),
    );
    F.bed(s.cf.mul(cf), wallpaper, s.parent);
  }
  // Alguien ha puesto una silla a mirar la pared.
  F.chair(s.cf.mul(new CFrame(8, 0, -14.87)), C.inkSoft, s.parent);
  const extra = s.detail('ExtraBed', new CFrame(13.8, 0, -5).mul(CFrame.Angles(0, math.pi / 2, 0)));
  F.bed(extra.cf, C.paper, extra.parent);
  tokens(extra);
  s.object('Llave', new CFrame(11.79, 2.49, -5).mul(CFrame.Angles(0, 1.57, 0)), 2);
  const stand = F.nightstand(
    s.cf.mul(new CFrame(11.5, 0, -9)).mul(CFrame.Angles(0, math.pi, 0)),
    C.peach,
    s.parent,
  );
  F.lamp(stand, C.butter, s.parent);
  F.plant(s.cf.mul(new CFrame(-5.4, 0, -14)), C.rose, C.ok, s.parent);
  const cloud = s.box('String', 0, 12.5, 0, 0.06, 3, 0.06, C.ink);
  for (let i = -1; i <= 1; i++) {
    oval(
      s,
      'Cloud',
      new CFrame(i * 1.52, 10.76 - i * i * 0.43, 0),
      new Vector3(3.6, 2.6, 2.5),
      C.paper,
      Enum.Material.Neon,
    );
  }
  s.lamp(cloud, C.peach, 24, 0.97);
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const angle = math.pi * (0.12 + i * 0.13);
      const center = new Vector3(dir * (1.52 + 1.79 * math.sin(angle)), 10.33 + 1.286 * math.cos(angle), 0);
      const tilt = new Vector3(0.09 * dir, -0.026, 0.166);
      limb(s, 'Stitch', center.sub(tilt), center.add(tilt), 0.062, C.peach, Enum.Material.Fabric);
    }
    witness(s, new CFrame(0.61 * dir, 10.78, 1.232), 0.307, 'Cloud');
    s.box('Fringe', dir * 4.9, 0.09, 0, 0.28, 0.03, 15, C.moon);
    for (let i = 0; i <= 2; i++) {
      const x = (4 + 2.53 * i) * dir;
      const y = 8.4 + i * 1.34;
      s.box('String', x, (14 + y) / 2, 0, 0.036, 14 - y, 0.036, C.inkSoft);
      s.part(
        'Star',
        new CFrame(x, y, 0).mul(CFrame.Angles(0, 0, math.pi / 4)),
        new Vector3(1, 1, 0.24),
        C.butter,
        false,
        Enum.Material.Neon,
      );
    }
  }
  traces(s);
  s.routes.home = { room: 'Field' };
  Gate.draw(s, 'home', new CFrame(0, 0, 16.2), 'doors', C.inkSoft);
  s.spawn = s.cf.mul(new CFrame(0, 0, 8));
  s.model.SetAttribute('Photo', s.cf.mul(CFrame.lookAt(new Vector3(1, 6.7, 15), new Vector3(0, 5, -9))));
  s.view('Bed', new Vector3(12, 3.61, -5), new Vector3(-11, 3, 0));
  s.model.SetAttribute('Memory', s.views.Bed?.pose);
}
