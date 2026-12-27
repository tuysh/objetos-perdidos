import { triangle } from 'common/shared/LowPoly';
import { quiltData } from 'game/shared/road/QuiltData';

// La manta se dibuja una vez, solo para el ocupante de este dormitorio.
// Incluso sin permiso de mallas conserva las franjas y la caída de la tela.
export function quilt(room: Instance, offset: Vector3) {
  const proxy = room.FindFirstChild('Edredón_plisado');
  if (!proxy?.IsA('BasePart')) return false;
  if (room.FindFirstChild('Quilt')) return true;
  let previous: Vector3[] = [];
  let fabric = proxy.Color;
  for (const row of quiltData.split('\n')) {
    const values = row.split(' ');
    const points: Vector3[] = [];
    for (let i = 1; i < values.size(); i += 3) {
      const p = new Vector3(tonumber(values[i])!, tonumber(values[i + 1])!, tonumber(values[i + 2])!);
      points.push(p.add(offset));
    }
    const props = { Name: 'Quilt', Parent: room, Material: Enum.Material.Fabric, Color: fabric };
    for (let j = 1; j < previous.size(); j++) {
      triangle(previous[j - 1], points[j - 1], previous[j], props);
      triangle(previous[j], points[j - 1], points[j], props);
    }
    previous = points;
    fabric = Color3.fromHex(values[0]);
  }
  proxy.Transparency = 1;
  return true;
}
