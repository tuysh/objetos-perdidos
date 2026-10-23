// Lo fijo del campamento (docs/diseno-loop.md, sección 8): tarima, spawn, fogata, troncos, tiendas
// de campaña, el reloj y las tres estaciones (tienda, tablero del mapa y cajón de venta).
// Los modelos están en appearances/Refuge; aquí van los prompts y lo que se mueve. Lo usa World.
import { Lighting } from '@rbxts/services';
import * as RefugeLook from 'game/shared/appearances/Refuge';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { addLabel, addPrompt, FLOOR_TOP, onFloor } from './RefugeKit';

const Copy = WorldCopy.refuge;

// La fogata respira: su luz sube y baja un poco todo el tiempo.
function breathe(light: PointLight) {
  task.spawn(() => {
    while (light.Parent) {
      light.Brightness = 1.3 + math.random() * 0.6;
      light.Range = 22 + math.random() * 4;
      task.wait(0.12 + math.random() * 0.12);
    }
  });
}

// Reloj a la vista desde todo el campamento: copia la hora del cielo cada segundo.
function keepClockRunning(clockText: TextLabel) {
  task.spawn(() => {
    while (clockText.Parent) {
      const time = Lighting.ClockTime;
      clockText.Text = '%d:%02d'.format(
        math.floor(time),
        math.floor((time % 1) * 60),
      );
      task.wait(1);
    }
  });
}

// Tarima, spawn, fogata, troncos, tiendas y reloj.
export function buildCamp(folder: Folder) {
  const center = Config.REFUGE_CENTER;
  RefugeLook.floor(center, Config.REFUGE_RADIUS, folder);

  // Spawn invisible sobre un tapete (sin colisión: se pisa la tarima)
  const spawn = new Instance('SpawnLocation');
  spawn.Name = 'Spawn';
  spawn.Anchored = true;
  spawn.Neutral = true;
  spawn.Duration = 0;
  spawn.Size = new Vector3(8, 1, 8);
  spawn.CFrame = new CFrame(center.X, 0.5, center.Z + 8);
  spawn.Transparency = 1;
  spawn.CanCollide = false;
  spawn.Parent = folder;
  RefugeLook.rug(new CFrame(center.X, 0, center.Z + 8), 4.5, folder);

  breathe(
    RefugeLook.campfire(new CFrame(center.X, FLOOR_TOP, center.Z), folder),
  );
  for (const degrees of [
    -90,
    30,
    150,
  ]) {
    const angle = math.rad(degrees);
    RefugeLook.log(
      onFloor(math.cos(angle) * 5.2, math.sin(angle) * 5.2),
      3.6,
      folder,
    );
  }
  RefugeLook.tent(onFloor(-12, 15), Color3.fromRGB(206, 196, 240), folder);
  RefugeLook.tent(onFloor(15, 18), Color3.fromRGB(170, 230, 210), folder);
  keepClockRunning(RefugeLook.clock(onFloor(-4, 19), folder));
}

// Tienda y tablero del mapa (abren su ventana en el cliente) y el cajón de venta. Devuelve el
// cajón: su prompt lo pone Shop.
export function buildStations(folder: Folder): BasePart {
  const shop = RefugeLook.shop(onFloor(0, -18), folder);
  addLabel(shop, Copy.shopLabel, Color3.fromRGB(150, 255, 190));
  addPrompt(shop, Copy.shopLabel, (player) => {
    return Remotes.OpenShop.fireClient(player);
  });

  const board = RefugeLook.mapBoard(onFloor(-18, 0), folder);
  addLabel(board, Copy.mapLabel, Color3.fromRGB(170, 210, 255));
  addPrompt(board, Copy.mapLabel, (player) => {
    return Remotes.OpenMap.fireClient(player);
  });

  const sellBin = RefugeLook.sellBin(onFloor(18, 0), folder);
  addLabel(sellBin, Copy.sellLabel, Color3.fromRGB(255, 220, 120));
  return sellBin;
}
