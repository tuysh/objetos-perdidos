import { Colors as C } from 'common/shared/Theme';
import { sign } from 'game/shared/story/Dream';
import * as Gate from './Gate';
import { enamel, frosted, opal } from './Porcelain';
import { showers } from './Showers';
import type { Stage } from './Stage';

const sea = Color3.fromRGB(55, 163, 188);
const tile = Color3.fromRGB(123, 219, 222);
const ink = Color3.fromRGB(34, 84, 131);
const neon = Enum.Material.Neon;
const ceramic = Enum.Material.SmoothPlastic;

// El vaso está seco, aunque en las paredes se siga moviendo el reflejo del agua.
function bath(s: Stage) {
  s.box('Tile', 0, -0.56, 0, 52, 1.12, 64, tile, true, ceramic);
  for (let i = -12; i <= 12; i++) {
    s.box('Grout', i * 2, 0.01, 0, 0.053, 0.02, 64, C.moon);
  }
  for (let j = -15; j <= 15; j++) {
    s.box('Grout', 0, 0.01, j * 2, 52, 0.02, 0.053, C.moon);
  }
  for (const dir of [-1, 1]) {
    s.box('Deck', 33 * dir, 2.5, 0, 14, 7, 96, enamel, true);
    s.box('Deck', 0, 2.5, 40 * dir, 52, 7, 16, enamel, true);
    s.box('Border', 26.55 * dir, 6, 0, 1.24, 0.15, 66, C.rose);
    s.box('Border', 0, 6, 32.55 * dir, 52, 0.15, 1.24, C.rose);
    s.box('Tile', 25.96 * dir, 2.89, 0, 0.1, 5.93, 64, sea);
    s.box('Tile', 0, 2.89, 31.96 * dir, 52, 5.93, 0.1, sea);
    for (let i = 1; i <= 5; i++) {
      s.box('Joint', 25.89 * dir, i, 0, 0.05, 0.04, 64, C.moon);
      s.box('Joint', 0, i, 31.89 * dir, 52, 0.04, 0.05, C.moon);
    }
    for (let i = 1; i <= 10; i++) {
      const y = 6 - i * 0.6;
      s.box('Step', 17 * dir, y - 0.49, (32.5 - i) * dir, 7, 0.98, 1, C.sky, true);
      s.box('Nose', 17 * dir, y + 0.02, (32.09 - i) * dir, 7, 0.065, 0.16, C.paper);
    }
    for (const x of [9, 21]) {
      s.box('Lane', dir * x, 0.045, 0, 0.76, 0.05, 54, ink);
    }
    for (let j = -8; j <= 8; j++) {
      const p = s.box(
        'Ripple',
        25.81 * dir,
        4 + math.cos(j),
        j * 3.66,
        0.07,
        0.26,
        3.07,
        C.mint,
        false,
        neon,
      );
      p.SetAttribute('Ripple', j);
    }
  }
}

function bed(s: Stage) {
  const dir = s.variant === 0 ? 1 : -1;
  s.box('Head', 0, 0.05, -21 * dir, 18, 0.06, 0.83, ink);
  s.box('Foot', 0, 0.05, 21 * dir, 18, 0.06, 0.83, ink);
  s.box('Sheet', 0, 0.05, -7.87 * dir, 17.25, 0.06, 3.3, C.paper);
  for (let i = -3; i <= 3; i++) {
    for (let j = 0; j <= 3; j++) {
      const col = (i + j) % 2 === 0 ? sea : C.sky;
      s.box('Plaid', i * 2.44, 0.04, (-3.1 + j * 6.63) * dir, 2.4, 0.055, 6.59, col);
    }
  }
  for (let i = -4; i <= 4; i++) {
    for (let j = -1; j <= 1; j++) {
      s.box('Pillow', 1.47 * i, 0.28, -(15 + j * 2) * dir, 1.42, 0.65 - 0.02 * i * i, 1.92, C.paper);
    }
  }
  const corner = s.detail('PoolCorner');
  corner.box('Photo', 4.5, 0.11, -11.54 * dir, 1.9, 0.15, 1.8, C.paper, false, neon);
  corner.box('Corner', 4.5, 0.2, -11.54 * dir, 1.52, 0.04, 1.4, C.rose);
  corner.action('PoolCorner', 4.5, 1, -12 * dir);
  for (let i = 0; i <= 12; i++) {
    const x = dir * (11.6 + (i % 2) * 1.2);
    s.box('Print', x, i + 0.5, -(i < 6 ? 31.77 : 47.87) * dir, 0.62, 1.14, 0.08, ink);
    if (i < 9) {
      s.box('Print', x, 6.09, -(33 + i * 1.76) * dir, 0.62, 0.05, 1.14, ink);
    }
  }
  s.box('Board', 0, 7.66, 28, 5, 0.59, 14, sea, true);
  s.box('Tip', 0, 7.99, 21.43, 5, 0.09, 0.9, C.paper);
  for (let j = 1; j <= 4; j++) {
    s.box('Step', 0, 5.99 + 0.25 * j, 37.3 - j, 5, 0.54 * j, 1, C.sky, true);
  }
  s.action('Board', 0, 9.2, 22.5, 5.8);
  s.view('Board', new Vector3(0, 30, 3 * dir), new Vector3(0, 0, dir));
}

function hall(s: Stage) {
  const fence = s.at(new CFrame(11, 6, 47.45), 'ClosedGate');
  for (let i = -6; i <= 6; i++) {
    fence.box('Bar', i * 0.78, 4.2, 0, 0.12, 8.4, 0.12, ink, false, Enum.Material.Metal);
  }
  for (const y of [0.55, 7.98]) {
    fence.box('Rail', 0, y, 0, 10, 0.18, 0.22, ink);
  }
  const notice = fence.box('Closed', 0, 5.25, -0.14, 8.9, 1.75, 0.15, C.paper);
  fence.sign(notice, sign.closed, C.rose);
  s.box('Roof', 0, 33.5, 0, 82, 1, 98, enamel, true);
  for (const dir of [-1, 1]) {
    if (dir < 0) {
      s.box('Wall', 40.5 * dir, 19, 0, 1, 28, 96, sea, true);
    }
    s.box('Wall', 0, 19, 48.5 * dir, 82, 28, 1, tile, true);
    for (let i = -3; i <= 3; i++) {
      const z = i * 14;
      s.box('Pillar', 39 * dir, 19.5, z, 2.2, 27, 2.4, enamel, true);
      if (i < 3) {
        s.box('Window', 39.81 * dir, 22, z + 7, 0.4, 13.72, 11.56, frosted, false, neon);
        s.box('Mullion', 39.5 * dir, 22, z + 7, 0.47, 0.6, 12, enamel);
      }
    }
    const hook = new CFrame(24 * dir, 11.5, 47.39 * dir);
    for (let i = 1; i <= 16; i++) {
      const pose = hook.mul(CFrame.Angles(0, 0, (i * math.pi) / 8)).mul(new CFrame(0, 2, 0));
      s.part('Float', pose, new Vector3(1.02, 0.91, 0.85), i % 4 === 0 ? C.paper : C.rose);
    }
    for (let i = -2; i <= 2; i++) {
      s.box('Stripe', 14 * i, 18, 47.85 * dir, 9, 1, 0.38, C.paper);
    }
    for (const x of [-4.02, 4.02]) {
      s.box('Rail', x, 7.92, 46.64 * dir, 0.22, 3.84, 0.22, C.butter);
    }
  }
  for (let i = -3; i <= 3; i++) {
    s.box('Beam', 0, 31.75, i * 14, 80, 2.58, 2.4, enamel);
  }
  for (let i = -2; i <= 2; i++) {
    const glow = s.box('Skylight', 0, 32.82, -7 + 14 * i, 29, 0.49, 10, opal, false, neon);
    s.lamp(glow, i % 2 === 0 ? C.sky : C.mint, 49, 1.18, Enum.NormalId.Bottom);
  }
}

export function buildPool(s: Stage) {
  showers(s, sea);
  bath(s);
  bed(s);
  hall(s);
  Gate.draw(s, 'near', new CFrame(0, 6, 47.22), 'linen', C.butter);
  Gate.draw(s, 'far', new CFrame(0, 6, -47.22).mul(CFrame.Angles(0, math.pi, 0)), 'curtain', C.paper);
  Gate.draw(s, 'cross', new CFrame(-39.24, 6, 7).mul(CFrame.Angles(0, -math.pi / 2, 0)), 'closet', C.paper);
}
