import * as LP from 'common/shared/LowPoly';
import { Colors as C } from 'common/shared/Theme';
import { litSand } from 'game/shared/dream/Search';
import * as Copy from 'game/shared/story/Dream';
import * as Gate from './Gate';
import { frosted, opal } from './Porcelain';
import type { Stage } from './Stage';
import { tide } from './Tide';

const sand = Color3.fromRGB(249, 212, 152);
const sea = Color3.fromRGB(48, 158, 186);
const plaster = Color3.fromRGB(232, 227, 214);
const coral = Color3.fromRGB(213, 88, 83);
const neon = Enum.Material.Neon;

function hangar(s: Stage) {
  function point(i: number) {
    const a = (i * math.pi) / 16;
    return new Vector3(62 * math.cos(a), 18 + 34 * math.sin(a), 0);
  }
  for (let i = 1; i <= 16; i++) {
    const a = point(i - 1);
    const b = point(i);
    const back = a.sub(b).Unit;
    const cf = CFrame.fromMatrix(
      a.add(b).div(2),
      new Vector3(0, 0, 1),
      back.Cross(new Vector3(0, 0, 1)),
      back,
    );
    const glass = i % 4 === 1;
    s.part(
      'Curve',
      cf,
      new Vector3(142, 0.75, b.sub(a).Magnitude + 0.19),
      glass ? frosted : plaster,
      true,
      glass ? neon : undefined,
    );
    for (let z = -69; z <= 69; z += 23) {
      s.beam('Rib', a.add(new Vector3(0, -1, z)), b.add(new Vector3(0, -1, z)), 1.29, sea);
    }
  }
  for (const dir of [-1, 1]) {
    if (dir > 0) {
      s.box('Side', dir * 62.5, 9, 0, 1, 19, 140, C.sky, true);
    }
    s.box('Wall', 0, 26, dir * 70.5, 126, 53, 1, C.sky, true);
    for (let z = -45; z <= 45; z += 30) {
      const p = s.box('Glow', dir * 26, 41, z, 4, 0.79, 19, opal, false, neon);
      s.lamp(p, dir < 0 ? C.sky : C.butter, 60, 1.45, Enum.NormalId.Bottom);
    }
  }
  s.box('Sand', 0, -0.5, 0, 124, 1, 140, sand, true, Enum.Material.Sand);
  const water = s.box('Sea', -43, 0.035, 0, 38, 0.061, 140, sea);
  water.CanQuery = true;
  water.SetAttribute('ShallowWater', true);
  for (let i = 1; i <= 14; i++) {
    const wave = s.box('Foam', -24 + math.sin(i), 0.16, 10 * i - 75, 6, 0.18, 10, C.paper);
    wave.SetAttribute('Wave', i);
    if (math.abs(math.abs(10 * i - 75) - 30) > 10) {
      s.box('Pier', -61, 9, 10 * i - 75, 1, 18, 1, C.paper);
    }
  }
}

function lighthouse(s: Stage) {
  const t = s.at(new CFrame(12, 0, -58), 'Beacon');
  for (const x of [-6.08, 6.08]) {
    t.box('Pier', x, 5, 0, 4.87, 10, 16, plaster, true);
  }
  t.box('Wall', 0, 5, -6.69, 15, 10, 2, plaster, true);
  for (let i = 0; i <= 3; i++) {
    const w = 18 - 1.66 * i;
    LP.bevelBox(
      t.cf.mul(new CFrame(0, 12.5 + 5 * i, 0)).mul(CFrame.Angles(math.pi / 2, 0, 0)),
      new Vector3(w, w, 5),
      w * 0.26,
      t.props('Tower', i % 2 === 0 ? coral : plaster),
    );
  }
  t.box('Rail', 0, 30.29, 0, 16, 0.65, 16, C.ink);
  t.box('Light', 0, 33, 0, 9.86, 5, 9.86, C.butter, false, neon);
  t.box('Roof', 0, 35.93, 0, 12, 1.2, 12, coral);
  for (const x of [-5, 5]) {
    t.box('Rail', x, 33, 5, 0.35, 5, 0.35, C.ink);
  }
  const target = new Vector3(s.variant === 0 ? -12 : 34, 0.16, 7);
  s.box('SweepSpot', target.X, 0.06, target.Z, 6.3, 0.08, 6.3, C.butter, false, neon).Transparency = 0.43;
  const beam = s.beam('Beam', new Vector3(12, 33, -53), target, 2.57, C.butter, neon);
  beam.Transparency = 0.74;
  beam.SetAttribute('RoomFrame', s.cf);
  beam.SetAttribute('Sweep', s.cf.mul(new Vector3(12, 33, -53)));
  beam.SetAttribute('Target', s.cf.mul(target));
  s.lamp(beam, C.butter, 60, 2.3, Enum.NormalId.Front);
  s.action('Beacon', 12, 3, -45.6, 7);
  s.sand = s.cf.mul(target);
  s.view('Beacon', new Vector3(10, 10, -47), litSand(target, 0));
  assert(s.gates.near);
  const home = s.gates.near.Position;
  const aim = s.cf.PointToObjectSpace(home);
  s.object('Brujula', CFrame.lookAt(target, new Vector3(aim.X, target.Y, aim.Z)), 3.4);
  Gate.draw(s, 'far', new CFrame(12, 0, -52).mul(CFrame.Angles(0, math.pi, 0)), 'open', coral);
}

function parasol(s: Stage, x: number, z: number) {
  const p = s.at(new CFrame(x, 0, z));
  p.box('Pole', 0, 5, 0, 0.33, 10, 0.33, C.paper, true);
  for (let i = 0; i <= 11; i++) {
    function point(j: number) {
      return p.cf.mul(new Vector3(7 * math.cos((j * math.pi) / 6), 8, 7 * math.sin((j * math.pi) / 6)));
    }
    LP.triangle(
      point(i),
      point(i + 1),
      p.cf.mul(new Vector3(0, 11, 0)),
      s.props('Fabric', i % 2 === 0 ? C.paper : coral),
    );
  }
  p.box('Towel', 2, 0.05, 3, 3.51, 0.08, 8, C.rose);
}

export function buildBeach(s: Stage) {
  hangar(s);
  tide(s);
  for (const z of [-23, 33]) {
    parasol(s, -11, z);
  }
  parasol(s, 34, 45);
  Gate.draw(s, 'near', new CFrame(-12, 0, 67), 'curtain', C.paper);
  for (const dir of [-1, 1]) {
    s.box('Canvas', -12 + dir * 9, 4.21, 67, 11, 8.42, 0.27, C.mint, true);
    s.box('Hut', 56, 5.14, dir * 6, 10.54, 10.28, 1, plaster, true);
  }
  s.box('Roof', 56, 10.78, 0, 12, 1, 14, coral, true);
  const sign = s.box('Sign', 56, 11.89, 0, 9, 1.67, 0.35, C.paper);
  s.sign(sign, Copy.sign.waves, C.ink, Enum.NormalId.Back);
  Gate.draw(s, 'cross', new CFrame(61.21, 0, 0).mul(CFrame.Angles(0, math.pi / 2, 0)), 'linen', coral);
  lighthouse(s);
}
