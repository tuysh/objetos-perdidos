// Miniaturas de papel con relieve. Se leen también con el filtro apagado.

import { Colors as C } from 'common/shared/Theme';
import { negatives, type SideRoom, type Sign } from 'game/shared/dream/Album';
import { places } from 'game/shared/story/Dream';
import { wings } from 'game/shared/story/Vigil';
import { chalk, gold, hoop, ink, ivory, oval, poppy, turn } from './Porcelain';
import type { Stage } from './Stage';
import { witness } from './Witness';

const sea = Color3.fromRGB(116, 172, 168);

export function miniature(s: Stage, id: SideRoom) {
  switch (id) {
    case 'Hall': {
      const key = s.at(CFrame.Angles(0, 0, -0.39));
      hoop(key.at(new CFrame(0, 0.76, 0)), 0.44, 0.17, gold, 10);
      key.box('Key', 0, -0.51, 0, 0.19, 1.78, 0.11, gold);
      key.box('Tooth', 0.28, -1.18, 0, 0.56, 0.24, 0.11, gold);
      break;
    }
    case 'School': {
      for (const d of [-1, 1]) {
        const page = s.at(CFrame.Angles(0, 0, 0.17 * d));
        page.box('Page', 0.74 * d, 0, 0, 1.45, 2.13, 0.11, chalk);
        for (let i = -1; i <= 1; i++) {
          page.box('Ink', 0.74 * d, i * 0.46, 0.098, 1.11, 0.09, 0.06, sea);
        }
      }
      break;
    }
    case 'Station': {
      oval(s, 'Clock', CFrame.identity, new Vector3(2.77, 2.77, 0.16), ivory);
      s.box('Hour', 0.42, 0, 0.14, 0.93, 0.19, 0.12, ink);
      const hand = s.at(CFrame.Angles(0, 0, -0.26));
      hand.box('Minute', 0.61, 0, 0.19, 1.29, 0.12, 0.083, poppy);
      break;
    }
    case 'Gallery': {
      hoop(s, 1.09, 0.19, gold, 18);
      witness(s, new CFrame(0, 0, 0.08), 0.556, 'Portrait');
      break;
    }
    case 'Pool': {
      s.box('Locker', 0, 0, 0, 2.56, 2.89, 0.11, sea);
      s.box('Towel', 0, 0, 0.11, 1.64, 2.28, 0.086, ivory);
      for (const y of [-0.74, -0.46]) {
        s.box('Hem', 0, y, 0.18, 1.63, 0.12, 0.06, poppy);
      }
      break;
    }
    case 'Park': {
      for (let i = 0; i < 8; i++) {
        const pos = CFrame.Angles(0, 0, (i * turn) / 8).mul(new CFrame(0, 0.87, 0));
        oval(s, 'Flower', pos, new Vector3(0.64, 1.29, 0.13), chalk);
      }
      witness(s, new CFrame(0, 0, 0.148), 0.411, 'Petal');
      break;
    }
    case 'Party': {
      s.box('Cake', 0, -0.76, 0, 2.46, 1.15, 0.14, ivory);
      s.box('Jam', 0, -0.73, 0.09, 2.47, 0.22, 0.06, poppy);
      for (let i = -1; i <= 1; i++) {
        s.box('Wax', i * 0.71, 0.24, 0, 0.18, 0.97, 0.12, sea);
        oval(s, 'Flame', new CFrame(i * 0.71, 1.07, 0), new Vector3(0.33, 0.66, 0.12), C.butter);
      }
      break;
    }
    case 'Beach': {
      s.box('Lintel', 0, 0, 0, 2.06, 2.91, 0.09, ivory);
      s.box('Door', 0, 0, 0.079, 1.72, 2.67, 0.11, poppy);
      oval(s, 'Handle', new CFrame(0.63, 0, 0.23), new Vector3(0.23, 0.28, 0.22), gold);
    }
  }
}

// Una figura de papel por cada acompañante que queda en el lugar de la foto.
// La misma copia puede verse vacía para quien cruza y llena para quien vuelve.
export function silhouettes(s: Stage, count: number) {
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * math.min(0.58, 3 / math.max(1, count - 1));
    const shadow = s.at(new CFrame(x, -1.14, 0.69), 'Visitor');
    oval(shadow, 'Shoulders', CFrame.identity, new Vector3(0.48, 0.397, 0.113), ivory);
    oval(shadow, 'Hair', new CFrame(0, 0.198, -0.023), new Vector3(0.33, 0.369, 0.083), gold);
    oval(shadow, 'Head', new CFrame(0, 0.2, 0.042), new Vector3(0.285, 0.3, 0.083), ivory);
  }
}

export function printCard(photo: Stage, id: SideRoom) {
  const paper = photo.box('Paper', 0, 0, 0, 4.26, 5.37, 0.069, ivory);
  const matte = photo.box('Matte', 0, 0.43, 0.086, 3.68, 3.76, 0.084, ink);
  matte.CastShadow = false;
  const caption = photo.box('Caption', 0, -1.94, 0.091, 3.98, 1.09, 0.084, ivory);
  photo.sign(caption, places[id], ink, Enum.NormalId.Back);
  miniature(photo.at(new CFrame(0, 0.46, 0.32)), id);
  return paper;
}

export function rail(room: Stage, d: number, sign: Sign) {
  const s = room.at(new CFrame(d * 10.84, 7.09, -17).mul(CFrame.Angles(0, (-d * math.pi) / 2, 0)), 'Rail');
  s.box('String', 0, 1.81, 0, 32, 0.11, 0.096, ink);
  const tag = s.box('Strip', 0, 3.21, 0, 10, 1.61, 0.12, ink);
  s.sign(tag, sign === 'Feather' ? wings.feather : wings.petal, ivory, Enum.NormalId.Back);
  negatives[sign].forEach((id, i) => {
    const row = s.at(new CFrame((i - 1.5) * 6.59 * d, 1.79, 0));
    for (const x of [-1.61, 1.61]) {
      row.box('Peg', x, 0, 0, 0.25, 0.92, 0.39, gold);
    }
    const photo = row.detail(
      `Negative${id}`,
      CFrame.Angles(0, 0, 0.037 * math.sin(i * 4.13)).mul(new CFrame(0, -2.61, 0)),
    );
    printCard(photo, id);
  });
}

export function tokens(extra: Stage) {
  const feather = extra.detail(
    'Feather',
    new CFrame(-0.73, 2.79, -1.18).mul(CFrame.Angles(0.08, 0.64, -0.04)),
  );
  oval(feather, 'Flight', CFrame.identity, new Vector3(0.56, 0.13, 1.48), gold);
  feather.box('Quill', 0, 0.082, -0.07, 0.07, 0.05, 1.86, ink);
  for (let i = 0; i < 6; i++) {
    for (const side of [-1, 1]) {
      const vane = new CFrame(side * (0.18 + math.sin(0.66 * i) * 0.06), 0.079, -0.48 + 0.187 * i).mul(
        CFrame.Angles(0, side * 0.87, 0),
      );
      oval(feather, 'Vane', vane, new Vector3(0.23, 0.096, 0.42), ivory);
    }
  }
  const petal = extra.detail('Petal', new CFrame(0.72, 2.78, -1.31));
  for (let i = 0; i < 7; i++) {
    const pos = CFrame.Angles(0, (i * turn) / 7, 0).mul(new CFrame(0, 0, 0.34));
    oval(petal, 'Bloom', pos, new Vector3(0.36, 0.19, 0.79), i % 2 === 0 ? poppy : C.peach);
  }
  oval(petal, 'Heart', new CFrame(0, 0.094, 0), new Vector3(0.57, 0.18, 0.57), ink);
}
