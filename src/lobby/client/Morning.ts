import { Lighting, Workspace } from '@rbxts/services';
import { morning } from 'lobby/shared/appearances/Morning';

// Igual que en la carretera, la niebla debe ocultar los extremos del asfalto.
// La atmósfera de la plantilla de Studio anula FogStart y FogEnd.
export function startMorning() {
  Lighting.FindFirstChildOfClass('Atmosphere')?.Destroy();
  const terrain = Workspace.FindFirstChildOfClass('Terrain');
  if (terrain && !terrain.FindFirstChildOfClass('Clouds')) {
    const clouds = new Instance('Clouds');
    clouds.Cover = 0.44;
    clouds.Density = 0.61;
    clouds.Color = Color3.fromRGB(249, 247, 253);
    clouds.Parent = terrain;
  }
  morning(Workspace);
}
