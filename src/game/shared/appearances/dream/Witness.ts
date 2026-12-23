// Pequeña pintura a distancia. El cliente puede sustituirla por un ojo articulado.
// La cuenca siempre mira hacia +Z y no participa en la prueba del Vigía.
import { chalk, copper, ink, ivory, neon, oval } from './Porcelain';
import type { Stage } from './Stage';

export type Mood = 'Petal' | 'Cloud' | 'Echo' | 'Portrait' | 'Mask';
const jade = Color3.fromRGB(38, 78, 84);

export function witness(s: Stage, pose: CFrame, r: number, mood: Mood) {
  const stamp = s.at(pose, 'Witness');
  const amber = mood === 'Echo' || mood === 'Portrait';
  function layer(
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tint: Color3,
    shine = false,
  ) {
    return oval(
      stamp,
      name,
      new CFrame(x * r, y * r, z * r),
      new Vector3(w, h, d).mul(r),
      tint,
      shine ? neon : undefined,
    );
  }
  layer('Ground', 0, 0, -0.141, 3.024, 2.108, 0.657, ink);
  layer('Limbo', 0, 0, 0.326, 1.716, 1.686, 0.216, amber ? copper : jade);
  layer('Black', 0, 0, 0.461, 1.006, 1.031, 0.174, ink);
  layer('Light', -0.291, 0.338, 0.557, 0.186, 0.173, 0.074, chalk, true);
  const p = layer('Optic', 0, 0, 0, 2.69, 1.758, 0.667, ivory);
  p.SetAttribute('Mood', mood);
  p.SetAttribute('Radius', r);
}
