// Los detalles orgánicos usan elipsoides sobre Parts ancladas. La malla se ajusta
// a las tres dimensiones sin imponer el diámetro uniforme de una pelota física.
import type { Stage } from './Stage';

export const ivory = Color3.fromRGB(251, 244, 216);
export const chalk = Color3.fromRGB(255, 253, 239);
// Superficies extensas de la Piscina y la Playa. La tiza queda para las pistas.
export const enamel = Color3.fromRGB(225, 232, 229);
export const frosted = Color3.fromRGB(164, 201, 224);
export const opal = Color3.fromRGB(211, 221, 235);
export const shade = Color3.fromRGB(174, 178, 186);
export const lining = Color3.fromRGB(108, 103, 125);
export const ink = Color3.fromRGB(23, 18, 32);
export const gold = Color3.fromRGB(214, 155, 77);
export const copper = Color3.fromRGB(140, 66, 49);
export const poppy = Color3.fromRGB(196, 33, 39);
export const fabric = Enum.Material.Fabric;
export const neon = Enum.Material.Neon;
export const turn = 2 * math.pi;

export function joint(s: Stage, cf: CFrame, label: string) {
  const result = s.at(cf, label);
  result.parent.WorldPivot = result.cf;
  return result;
}

export function oval(
  s: Stage,
  name: string,
  cf: CFrame,
  size: Vector3,
  tint: Color3,
  material?: Enum.Material,
) {
  const p = s.part(name, cf, size, tint, false, material);
  p.CastShadow = size.Magnitude > 2 && material !== neon;
  const mesh = new Instance('SpecialMesh');
  mesh.MeshType = Enum.MeshType.Sphere;
  mesh.Parent = p;
  return p;
}

export function limb(
  s: Stage,
  name: string,
  from: Vector3,
  to: Vector3,
  width: number,
  tint: Color3,
  material?: Enum.Material,
) {
  return oval(
    s,
    name,
    CFrame.lookAt(from.Lerp(to, 0.5), to),
    new Vector3(width, width, to.sub(from).Magnitude + width * 0.56),
    tint,
    material,
  );
}

export function hoop(s: Stage, r: number, width: number, tint: Color3, count = 24) {
  const span = 2 * r * math.tan(math.pi / count) + width * 0.32;
  for (let i = 0; i < count; i++) {
    s.part(
      'Gilt',
      CFrame.Angles(0, 0, (i * turn) / count).mul(new CFrame(0, r, 0)),
      new Vector3(span, width, width),
      tint,
      false,
      Enum.Material.Metal,
    ).CastShadow = false;
  }
}

// La palma va en el origen. Dejamos huecos entre las falanges para que la silueta se lea a contraluz.
export function hand(s: Stage, dir: number, reach: number) {
  oval(s, 'Palm', CFrame.identity, new Vector3(0.53, 0.88, 0.29), ivory);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.128 * dir;
    const length = reach * (1 - math.abs(i - 1) * 0.145);
    const a = new Vector3(x, -0.26, 0);
    const b = new Vector3(x * 1.24, -0.25 - length * 0.57, 0.03);
    const tip = new Vector3(x * 1.45 - dir * 0.05, -0.25 - length, -0.15);
    limb(s, 'Phalanx', a, b, 0.127, ivory);
    limb(s, 'Distal', b, tip, 0.103, chalk);
    oval(s, 'Knuckle', new CFrame(b), new Vector3(0.122, 0.14, 0.108), shade);
  }
  limb(s, 'Thumb', new Vector3(-dir * 0.14, 0.19, 0), new Vector3(-dir * 0.41, -0.38, 0.11), 0.19, ivory);
  oval(s, 'Stigmata', new CFrame(0, -0.02, 0.139), new Vector3(0.15, 0.22, 0.033), copper);
  oval(s, 'Thread', new CFrame(0, -0.02, 0.151), new Vector3(0.071, 0.16, 0.03), gold);
}
