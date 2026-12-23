// La senda y las pupilas se orientan a partir de estos mismos ejes en el cliente y el servidor.
import { VIGIL } from 'game/shared/Config';

export const lane = new CFrame(-75, 8, 10).mul(CFrame.Angles(0, math.pi / 2, 0));
export const garden = new CFrame(48, 0, 0).mul(CFrame.Angles(0, -math.pi / 2, 0));
export const dais = new CFrame(0, 0, -56);
export const steps = [new Vector3(-11, 0, -41), new Vector3(-1, 0, -38), new Vector3(11, 0, -41)];

export function phase(time: number) {
  const t = time % (VIGIL.walk + VIGIL.warning + VIGIL.watch);
  if (t < VIGIL.walk) {
    return 'Walk';
  }
  return t < VIGIL.walk + VIGIL.warning ? 'Warning' : 'Watch';
}
