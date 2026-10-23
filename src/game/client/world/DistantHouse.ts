// Casa solitaria, siempre lejos: se aleja cuando te acercas (solo cliente).
// El modelo está en game/shared/appearances/DistantHouse.ts.
import { Players, RunService, Workspace } from '@rbxts/services';
import * as HouseLook from 'game/shared/appearances/DistantHouse';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

const KEEP_DISTANCE = Config.MAP_SIZE / 2 + 150 + 120; // siempre > borde + 150 desde cualquier punto alcanzable
const HOUSE_SCALE = 3;

// Puntos de su planta (centro y esquinas, cerca incluida; ver appearances/DistantHouse)
const FOOTPRINT = [
  Vector3.zero,
  new Vector3(-18, 0, -22),
  new Vector3(18, 0, -22),
  new Vector3(-18, 0, 11),
  new Vector3(18, 0, 11),
];

// La altura más baja del suelo bajo la casa mirando como `cf`: en una ladera se hunde un poco del
// lado de arriba en vez de quedar flotando del de abajo. Si el horizonte aún no está, usa la fórmula.
function groundUnder(cf: CFrame): number {
  let lowest = math.huge;
  for (const offset of FOOTPRINT) {
    const worldPoint = cf.PointToWorldSpace(offset.mul(HOUSE_SCALE));
    const hit = Workspace.Raycast(
      new Vector3(worldPoint.X, 600, worldPoint.Z),
      new Vector3(0, -1200, 0),
      Ground.raycastParams(),
    );
    const height = hit
      ? hit.Position.Y
      : Ground.outerHeightAt(worldPoint.X, worldPoint.Z);
    lowest = math.min(lowest, height);
  }
  return lowest;
}

export function startDistantHouse() {
  const player = Players.LocalPlayer;

  let hill = readWorld('HouseHill');
  let waited = 0;
  while (!typeIs(hill, 'Vector3') && waited < 15) {
    waited += task.wait(0.5);
    hill = readWorld('HouseHill');
  }
  if (!typeIs(hill, 'Vector3')) {
    hill = new Vector3(40, 40, -(Config.MAP_SIZE / 2 + 380));
  }

  const look = HouseLook.build(HOUSE_SCALE);
  const {
    model,
    light,
    window: win,
    figure,
    attic,
    porchBulb,
    porchLight,
  } = look;
  model.Parent = Workspace;

  let pos = hill;
  let lastFit = -math.huge;
  let fitAt = Vector3.zero;

  // Día: ventana pálida y luz apagada; noche: encendida
  const updateLights = () => {
    const isNight = readWorld('Phase') === 'Night';
    light.Enabled = isNight;
    porchLight.Enabled = isNight;
    win.Color = isNight
      ? Color3.fromRGB(255, 225, 110)
      : Color3.fromRGB(235, 228, 190);
    attic.Color = isNight
      ? Color3.fromRGB(255, 170, 205)
      : Color3.fromRGB(240, 215, 225);
    porchBulb.Color = isNight
      ? Color3.fromRGB(255, 236, 190)
      : Color3.fromRGB(225, 220, 205);
  };
  onWorldChanged('Phase', updateLights);
  updateLights();

  // Figura en la ventana, una vez por día
  let lastDay = -1;
  const onDayChanged = () => {
    const day = readWorld('DayNumber');
    if (day === undefined || day === lastDay) {
      return;
    }
    lastDay = day;
    task.delay(30 + math.random() * 200, () => {
      if (readWorld('DayNumber') === day && readWorld('Phase') === 'Day') {
        figure.Transparency = 0;
        task.wait(3);
        figure.Transparency = 1;
      }
    });
  };
  onWorldChanged('DayNumber', onDayChanged);
  onDayChanged();

  RunService.RenderStepped.Connect(() => {
    const character = player.Character;
    const hrp = character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    if (!hrp) {
      return;
    }

    const playerPos = hrp.Position;
    if (
      math.max(math.abs(playerPos.X), math.abs(playerPos.Z)) >
      Config.MAP_SIZE / 2 + 50
    ) {
      return; // alcantarilla o habitación: la casa no debe irse a miles de studs
    }

    const flat = new Vector3(pos.X - playerPos.X, 0, pos.Z - playerPos.Z);
    if (flat.Magnitude < KEEP_DISTANCE) {
      const dir = flat.Magnitude > 0.01 ? flat.Unit : new Vector3(0, 0, -1);
      pos = new Vector3(
        playerPos.X + dir.X * KEEP_DISTANCE,
        pos.Y,
        playerPos.Z + dir.Z * KEEP_DISTANCE,
      );
    }

    let cf = CFrame.lookAt(pos, new Vector3(playerPos.X, pos.Y, playerPos.Z));
    // Se vuelve a apoyar al moverse o cada segundo (el horizonte se construye después de la casa)
    const now = os.clock();
    if (now - lastFit > 1 || pos.sub(fitAt).Magnitude > 2) {
      pos = new Vector3(pos.X, groundUnder(cf), pos.Z);
      lastFit = now;
      fitAt = pos;
      cf = CFrame.lookAt(pos, new Vector3(playerPos.X, pos.Y, playerPos.Z));
    }
    model.PivotTo(cf);
  });
}
