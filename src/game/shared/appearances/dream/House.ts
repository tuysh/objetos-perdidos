import { Colors as C } from 'common/shared/Theme';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { oval } from './Porcelain';
import type { Stage } from './Stage';
import { buildDoor } from './Threshold';

// La misma casa al fondo del Campo y al otro extremo de la pasarela.
// A diferencia de la silueta del modo supervivencia tiene un hueco real en el frente.
const red = Color3.fromRGB(185, 50, 39);
const cream = Color3.fromRGB(235, 226, 205);
const seam = Color3.fromRGB(211, 199, 186);
const edge = Color3.fromRGB(109, 73, 67);
const neon = Enum.Material.Neon;

function window(s: Stage, x: number, y: number, z: number, w: number, h: number, lit: boolean) {
  const glass = lit ? C.butter : C.night;
  s.box('Trim', x, y, z, w + 0.85, h + 0.85, 0.71, cream);
  const pane = s.box('Pane', x, y, z + 0.38, w, h, 0.21, glass, false, lit ? neon : undefined);
  if (lit) {
    s.lamp(pane, C.butter, 16, 1.25, Enum.NormalId.Back);
    const shadow = s.at(new CFrame(x - 1.193, y - 1.28, z + 0.532), 'BehindGlass');
    // La cabeza inclinada y la mano desaparecen juntas al acercarse a la casa.
    function shade(x: number, y: number, w: number, h: number, angle: number) {
      const cf = new CFrame(x, y, 0).mul(CFrame.Angles(0, 0, angle));
      const part = oval(shadow, 'Watching', cf, new Vector3(w, h, 0.084), C.plum);
      part.SetAttribute('Watching', true);
    }
    shade(0, -0.73, 1.68, 1.67, 0);
    shade(0.14, 0.46, 1.19, 1.38, -0.21);
    shade(0.52, -0.234, 0.342, 1.31, -0.588);
    shade(0.784, 0.372, 0.36, 0.463, -0.35);
  }
  s.box('Mullion', x, y, z + 0.67, 0.28, h, 0.27, cream);
  s.box('Mullion', x, y - 0.32, z + 0.67, w, 0.23, 0.27, cream);
  s.box('Sill', x, y - h / 2 - 0.33, z + 0.61, w + 1.47, 0.52, 1.21, cream);
}

function gable(s: Stage) {
  const wing = s.at(new CFrame(-17.6, 0, -8));
  wing.box('Wing', 0, 8, 0, 22, 16, 22, cream, true);
  wing.box('Foundation', 0, -0.65, 0, 22, 1.3, 22, edge, true);
  for (let i = 1; i <= 13; i++) {
    wing.box('Plank', 0, 1.16 * i, 11.07, 22, 0.09, 0.14, seam);
  }
  const angle = math.atan(15 / 11);
  for (const dir of [-1, 1]) {
    const slope = new CFrame(5.5 * dir, 23.5, 0).mul(CFrame.Angles(0, 0, -angle * dir));
    wing.part('Roof', slope, new Vector3(21.36, 1.11, 24), red);
    wing.part('Fascia', slope.mul(new CFrame(0, 0, 12.11)), new Vector3(21.36, 1.28, 0.3), edge);
  }
  for (let i = 1; i <= 15; i++) {
    wing.box('Gable', 0, 15.5 + i, 0, (22 * (15.5 - i)) / 15, 1, 22, cream);
  }
  wing.box('Finial', 0, 32.1, 11.25, 0.37, 4.66, 0.38, edge);
  wing.blob('Tip', new Vector3(0, 34.21, 11.25), new Vector3(1.2, 2.32, 1.2), edge);
  window(wing, 0, 8.23, 11.16, 7.8, 9.65, false);
  window(wing, 0, 20.55, 11.16, 4.57, 5.73, true);
}

function door(house: Stage) {
  buildDoor(house);
  for (const x of [-3.78, 3.78]) {
    house.box('Jamb', x, 5, 0, 0.42, 10, 1.29, cream, true);
  }
  // En el frente del dintel para que el alero no tape el número al subir la pasarela.
  const plaque = house.box('Number', 0, 10.55, 1.34, 3.45, 1.2, 0.28, edge);
  house.sign(plaque, WorldCopy.hallDoorNumber, C.paper, Enum.NormalId.Back);
  house.box('Hood', 0, 10.26, 0, 8.26, 0.51, 2.43, cream);
  house.box('Sill', 0, 0, -3.8, 7.24, 0.31, 8.44, C.paper, true);
  house.box('Beyond', 0, 5.9, -8.19, 7.5, 11.84, 0.5, C.paper, true, neon);
  house.box('Ceiling', 0, 10.5, -4, 8, 1, 10, cream, true);
  house.action('EnterHouse', 0, 4.27, 0.92, 7.21);
}

export function buildHouse(s: Stage, cf: CFrame) {
  const house = s.at(cf, 'House');
  s.threshold = house.cf;
  gable(house);
  house.box('Wall', -5.16, 6, -12, 3.19, 12, 24, cream, true);
  house.box('Wall', 14.83, 6, -12, 22.47, 12, 24, cream, true);
  house.box('Wall', 0, 11, -12, 8, 2, 24, cream, true);
  for (let i = 1; i <= 10; i++) {
    house.box('Clapboard', 15, i * 1.1, 0.09, 22, 0.08, 0.14, seam);
  }
  for (const dir of [-1, 1]) {
    const slope = new CFrame(9, 17.66, -12 + dir * 6.53).mul(CFrame.Angles(0.757 * dir, 0, 0));
    house.part('Roof', slope, new Vector3(36.84, 1.14, 18.56), red);
  }
  house.box('Ridge', 9, 24, -12, 37, 0.86, 0.86, edge);
  window(house, 17.43, 6.78, 0.1, 4.2, 3.95, false);
  door(house);
}
