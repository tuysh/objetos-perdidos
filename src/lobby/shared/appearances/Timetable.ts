import { RECORDS_X } from 'lobby/shared/Config';
import { block, ENAMEL, model, surface, TRIM, YELLOW } from './Parts';

// Dos vitrinas al lado de la parada. El cristal y los postes quedan fuera del paso.
export function timetable(parent: Instance, hard: boolean, paper: Color3): [Part, SurfaceGui] {
  const frame = model(parent, hard ? 'Hard' : 'Daily');
  const x = RECORDS_X + (hard ? 4.2 : -4.2);
  const z = -5;
  for (const side of [-1, 1]) {
    block(frame, 'Leg', new CFrame(x + side * 3.55, 1.1, z), new Vector3(0.34, 2.2, 0.36), TRIM);
  }
  block(frame, 'Frame', new CFrame(x, 4.5, z), new Vector3(8, 5.6, 0.45), ENAMEL, Enum.Material.Metal, true);
  block(frame, 'Rim', new CFrame(x, 7.34, z), new Vector3(8.15, 0.14, 0.72), YELLOW);
  const face = block(frame, 'Sheet', new CFrame(x, 4.5, z + 0.24), new Vector3(7.5, 5.1, 0.06), paper);
  return [face, surface(face)];
}
