// El pozo se dibuja a 0,5 studs por metro. Vigilia equivale a casi tres
// veces el original al lado de una casa. El eje de marcha del FBX es -X.
import { mouth } from './Basin';
import { block, model } from './Parts';

export const giant = 1.48;
export const cycle = 12;
export const stride = 30;
export function pathOfVigilia(time: number) {
  const travel = (time * stride * giant) / cycle;
  const base = mouth.add(new Vector3(-400, -0.18, -165 + travel));
  return new CFrame(base).mul(CFrame.Angles(0, math.pi / 2, 0));
}

export interface Joint {
  name: string;
  parent: number;
  rest: Vector3;
}

// Alternativa para dispositivos sin EditableMesh. Cada pieza se fija al
// mismo hueso y conserva el ciclo, la apertura de los dedos y la zancada.
export function silhouette(rig: Joint[]) {
  const body = model(undefined, 'Vigilia');
  const skin = Color3.fromRGB(43, 45, 53);
  const palm = Color3.fromRGB(54, 50, 56);
  const lip = Color3.fromRGB(89, 54, 54);
  const teeth = Color3.fromRGB(208, 185, 142);
  const pieces: { bone: number; part: Part; bind: CFrame }[] = [];
  function detail(bone: number, name: string, at: CFrame, size: Vector3, color: Color3, round = true) {
    const part = block(body, name, CFrame.identity, size.mul(giant), color);
    if (round) part.Shape = Enum.PartType.Ball;
    const bind = new CFrame(at.Position.mul(giant).sub(rig[bone].rest)).mul(at.Rotation);
    pieces.push({ bone, part, bind });
  }
  function span(i: number, name: string, a: Vector3, b: Vector3, w: number, h: number, color: Color3) {
    const axis = CFrame.lookAt(a.Lerp(b, 0.5), b);
    const size = new Vector3(w, h, b.sub(a).Magnitude + math.min(w, h) * 1.62);
    detail(i, name, axis, size, color);
  }
  detail(1, 'Dorso', new CFrame(0, 98, 0).mul(CFrame.Angles(0, 0, -0.113)), new Vector3(56, 19, 32), skin);
  detail(1, 'Encía', new CFrame(0, 91, 0).mul(CFrame.Angles(0, 0, -0.113)), new Vector3(44, 7, 21), lip);
  detail(
    1,
    'Fauces',
    new CFrame(0, 89.2, 0).mul(CFrame.Angles(0, 0, -0.113)),
    new Vector3(42, 5, 18.6),
    Color3.fromRGB(12, 6, 11),
  );
  for (let j = 0; j < 36; j++) {
    if (j % 13 === 0) continue;
    const a = (2 * math.pi * j) / 36;
    const x = 18.6 * math.cos(a);
    const cf = new CFrame(x, 87 - x * 0.113, 7.6 * math.sin(a)).mul(
      CFrame.Angles(0.27 * math.sin(a), -a, 0.26 * math.sin(5 * a)),
    );
    detail(1, 'Diente', cf, new Vector3(1.6, 3.4 + math.sin(9 * a), 1.45), teeth, false);
  }
  for (let i = 2; i < rig.size(); i += 5) {
    const pos = (n: number) => rig[i + n].rest.div(giant);
    const [shoulder, elbow, wrist, fingers, thumb] = [0, 1, 2, 3, 4].map(pos);
    const reach = fingers.sub(wrist);
    const out = new Vector3(reach.X, 0, reach.Z).Unit;
    const side = Vector3.yAxis.Cross(out);
    span(i, 'Brazo', shoulder, elbow, 8.2, 8.6, skin);
    span(i + 1, 'Antebrazo', elbow, wrist, 4.4, 4.7, skin);
    detail(i + 1, 'Codo', new CFrame(elbow), new Vector3(6.1, 6.5, 6), skin);
    span(i + 2, 'Palma', wrist, fingers, 4, 1.9, palm);
    for (let d = 0; d < 4; d++) {
      const joint = fingers.add(side.mul((d - 1.5) * 0.81));
      const tip = joint.add(out.mul(4.2 - math.abs(d - 1) * 0.61)).add(side.mul((d - 1.5) * 0.36));
      span(i + 3, 'Dedo', joint, tip, 0.78, 0.69, palm);
    }
    const spread = thumb.sub(wrist);
    const tip = thumb.add(new Vector3(spread.X, 0, spread.Z).Unit.mul(3)).add(out);
    span(i + 4, 'Pulgar', thumb, tip, 1.15, 0.88, palm);
  }
  return {
    body,
    apply(path: CFrame, frames: CFrame[]) {
      const world = frames.map((pose) => path.mul(pose));
      for (const entry of pieces) entry.part.CFrame = world[entry.bone].mul(entry.bind);
    },
  };
}
