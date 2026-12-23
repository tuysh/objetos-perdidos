// La puerta queda al lado de la salida. El farol se ve al volver a despertar en la cama.
import { Colors as C } from 'common/shared/Theme';
import { wings } from 'game/shared/story/Vigil';
import { chalk, gold, hoop, ink, ivory, neon, oval, poppy, shade } from './Porcelain';
import { rail } from './Prints';
import type { Stage } from './Stage';

const ruby = Color3.fromRGB(196, 41, 29);
const plaster = Color3.fromRGB(84, 48, 53);
const zinc = Color3.fromRGB(117, 101, 102);

function developer(s: Stage) {
  s.box('Bench', 0, 1.61, -17, 4, 3.23, 27.27, zinc, true, Enum.Material.Metal);
  s.box('Counter', 0, 3.42, -17, 4.18, 0.41, 27.5, ink, true);
  for (let i = 0; i < 4; i++) {
    const tray = s.at(new CFrame(0, 3.66, -7.18 - 6.58 * i));
    tray.box('Tray', 0, 0.17, 0, 3.14, 0.33, 4.11, i % 2 === 0 ? ivory : poppy);
    const liquid = tray.box('Bath', 0, 0.33, 0, 2.83, 0.087, 3.83, ink);
    liquid.Reflectance = 0.23;
    const sheet = tray.at(new CFrame(0, 0.4, 0).mul(CFrame.Angles(0, (i - 2) * 0.13, 0)));
    sheet.box('Sheet', 0, 0, 0, 2.11, 0.063, 2.52, i % 2 === 0 ? ivory : shade);
    sheet.box('Film', 0, 0, -0.14, 1.82, 0.088, 1.86, zinc);
    tray.box('Tongs', 0.61, 0.51, 1.21, 0.24, 0.18, 2.29, zinc);
    tray.box('Bottle', -0.78, 0.74, -2.74, 0.76, 1.49, 0.77, i % 2 === 0 ? poppy : ink);
    tray.box('Cap', -0.78, 1.58, -2.74, 0.49, 0.18, 0.52, ivory);
  }
}

function exposure(s: Stage) {
  // El fotógrafo devuelve la mirada. La luz y el encuadre permanecen dentro del tabique.
  const photo = s.detail('Ninth', new CFrame(0, 5.99, -32.87));
  photo.box('Paper', 0, 0, 0, 9.57, 10.36, 0.19, ivory);
  photo.box('Sky', 0, 0.61, 0.17, 8.81, 8.41, 0.14, C.sky, false, neon);
  photo.box('Grass', 0, -2.26, 0.31, 8.81, 2.75, 0.17, C.ok);
  const caption = photo.box('Name', 0, -4.41, 0.28, 8.61, 1.29, 0.19, ivory);
  photo.sign(caption, wings.imprint, ink, Enum.NormalId.Back);
  for (const d of [-1, 1]) {
    photo.box('Rail', d * 3.37, -1.26, 0.43, 2, 0.18, 0.11, ivory);
    photo.box('Post', d * 3.92, -1.24, 0.43, 0.21, 1.86, 0.14, ivory);
    photo.beam('Strap', new Vector3(d * 1.07, -0.59, 0.73), new Vector3(d * 1.03, 1.64, 0.73), 0.13, ink);
  }
  const head = new CFrame(0, 1.97, 0.52);
  oval(photo, 'Shoulders', new CFrame(0, -1.69, 0.56), new Vector3(5.37, 2.58, 0.31), ink);
  photo.box('Coat', 0, -2.51, 0.54, 3.43, 2.09, 0.31, ink);
  for (const side of [-1, 1]) {
    const arm = new CFrame(side * 2.26, -1.76, 0.87).mul(CFrame.Angles(0, 0, 0.21 * side));
    oval(photo, 'Sleeve', arm, new Vector3(1.21, 3.51, 0.46), ink);
    const lapel = photo.at(new CFrame(0, -2.81, 0.84).mul(CFrame.Angles(0, 0, -0.54 * side)));
    lapel.box('Lapels', 0, 1.07, 0, 0.2, 2.11, 0.12, gold);
  }
  for (const y of [-2.98, -3.31]) {
    oval(photo, 'Button', new CFrame(0, y, 0.89), new Vector3(0.2, 0.2, 0.12), ivory);
  }
  oval(photo, 'Head', head, new Vector3(3.14, 3.99, 0.51), ink);
  for (const d of [-1, 1]) {
    oval(photo, 'Palm', new CFrame(d * 2.01, -0.19, 1.09), new Vector3(0.83, 1.74, 0.66), ivory);
    for (let i = 0; i < 4; i++) {
      oval(
        photo,
        'Finger',
        new CFrame(d * (1.76 + 0.069 * i), 0.47 - i * 0.38, 1.48),
        new Vector3(0.87, 0.36, 0.38),
        ivory,
      );
    }
  }
  photo.box('Camera', 0, 0.24, 0.97, 4, 2.48, 1.01, poppy);
  photo.box('Band', 0, 0.08, 1.47, 3.98, 0.47, 0.12, ivory);
  photo.box('Finder', 1.21, 1.77, 0.91, 0.98, 0.61, 0.48, ivory, false, neon);
  oval(photo, 'Lens', new CFrame(0, 0.26, 1.67), new Vector3(2.65, 2.65, 1.14), ink);
  hoop(photo.at(new CFrame(0, 0.26, 1.89)), 1.26, 0.087, gold, 28);
  oval(photo, 'Cornea', new CFrame(0, 0.26, 2.01), new Vector3(2.41, 1.31, 0.71), ivory, neon);
  oval(photo, 'Iris', new CFrame(0, 0.26, 2.26), new Vector3(1.34, 1.31, 0.32), gold);
  oval(photo, 'Pupil', new CFrame(0, 0.26, 2.29), new Vector3(0.99, 1.17, 0.39), ink);
  oval(photo, 'Glint', new CFrame(0.24, 0.5, 2.5), new Vector3(0.21, 0.21, 0.078), chalk, neon);
  photo.action('Ninth', 0, -1.48, 2.61);
  s.view('Ninth', new Vector3(0, 5.79, -20), new Vector3(0, 5.94, -32));
}

export function darkroom(room: Stage, wallpaper: Color3) {
  room.box('Wall', -4.55, 7, 17.5, 20.9, 14, 1, wallpaper, true);
  room.box('Wall', 13.93, 7, 17.5, 2.14, 14, 1, wallpaper, true);
  room.box('Header', 9.38, 11.51, 17.5, 6.98, 4.98, 1, wallpaper, true);
  const s = room.at(new CFrame(9.38, 0, 17).mul(CFrame.Angles(0, math.pi, 0)), 'Darkroom');
  const sign = s.box('Title', 0, 9.93, 0.16, 7.63, 1.71, 0.48, ink);
  s.sign(sign, wings.Bedroom, ivory, Enum.NormalId.Back);
  const leak = s.box('Leak', 0, 8.89, 0.07, 6.84, 0.21, 0.71, ruby, false, neon);
  s.lamp(leak, ruby, 12, 1.22);
  s.box('Floor', 0, -0.5, -17, 26, 1, 34, zinc, true, Enum.Material.Concrete);
  s.box('Roof', 0, 12.5, -17, 26, 1, 34, ink, true);
  s.box('Wall', 0, 6, -34.5, 27, 12, 1, plaster, true);
  for (const d of [-1, 1]) {
    s.box('Wall', 13.5 * d, 6, -17, 1, 12, 34, plaster, true);
    s.box('Entrance', 8.25 * d, 6, -1.16, 9.61, 12, 0.31, plaster, true);
    s.box('Jamb', 3.46 * d, 4.56, 0, 0.26, 9.12, 1.04, ink, true);
    developer(s.at(new CFrame(10.72 * d, 0, 0)));
    rail(s, d, d < 0 ? 'Feather' : 'Petal');
  }
  for (const z of [-6, -17, -28]) {
    s.box('Socket', 0, 11.53, z, 1.38, 1, 1.29, ink);
    const red = oval(s, 'Safelight', new CFrame(0, 10.68, z), new Vector3(1.97, 1.97, 1.97), ruby, neon);
    s.lamp(red, ruby, 23, 2.6);
  }
  const lamp = s.box('Enlarger', 0, 11.61, -31, 8.56, 0.58, 0.98, C.butter, false, neon);
  s.lamp(lamp, C.peach, 19, 1.61, Enum.NormalId.Bottom);
  const plate = s.box('Easel', 0, 5.16, -33.57, 8.92, 3.26, 0.32, ink);
  s.sign(plate, wings.plate, ivory, Enum.NormalId.Back);
  exposure(s);
}
