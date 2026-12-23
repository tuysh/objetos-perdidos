// La luz de las taquillas se repite en las etiquetas. Una pertenece a la sombra.
import { Colors as C } from 'common/shared/Theme';
import { VIGIL } from 'game/shared/Config';
import { labels, wings } from 'game/shared/story/Vigil';
import { chalk, copper, gold, ink, ivory, neon, oval, poppy, shade } from './Porcelain';
import { camera, extend, tubes } from './SideRoom';
import type { Stage } from './Stage';

const metal = Enum.Material.Metal;
const teal = Color3.fromRGB(48, 91, 103);
const zinc = Color3.fromRGB(133, 152, 164);
const concrete = Color3.fromRGB(156, 152, 153);

function caseAt(s: Stage, paint: Color3, index?: number) {
  const steel = s.box('Case', 0, 1.98, 0, 6.17, 3.92, 2.82, paint, true, Enum.Material.Leather);
  if (index !== undefined) {
    steel.Name = 'Suitcase';
    s.action(`Case${index + 1}`, 0, 2.31, 2.26);
    const board = s.box('Label', 0, 2.32, 1.51, 3.44, 1.91, 0.28, chalk);
    s.sign(board, labels[index], ink, Enum.NormalId.Back);
    s.box('Band', 0, 0.57, 1.48, 3.44, 0.26, 0.16, poppy);
  }
  for (const d of [-1, 1]) {
    s.box('Strap', d * 2.13, 1.98, 0, 0.54, 4, 2.94, ink, false, Enum.Material.Leather);
    s.box('Buckle', d * 2.13, 2.27, 1.53, 0.68, 0.72, 0.17, gold, false, metal);
    s.box('Hook', d * 0.84, 4.29, 0, 0.23, 0.78, 0.27, ink);
  }
  s.box('Handle', 0, 4.72, 0, 1.95, 0.29, 0.34, ink);
}

function carousel(s: Stage) {
  s.box('Belt', 0, 1.23, 0, 68, 2.46, 19, ink, true, metal);
  for (const d of [-1, 1]) {
    s.box('Edge', 0, 1.38, 9.53 * d, 68.43, 2.75, 0.32, zinc, true, metal);
    s.box('Line', 0, 1.73, 9.73 * d, 68.44, 0.32, 0.14, C.butter);
    oval(s, 'Gear', new CFrame(d * 33, 1.28, 0), new Vector3(19.23, 2.71, 19.38), zinc, metal);
    s.box('Axle', d * 33, 1.27, 0, 15, 2.51, 12, ink, true, metal);
    s.box('Line', d * 39, 0.031, 0, 0.32, 0.047, 32, C.butter);
  }
  for (let i = -16; i <= 16; i++) {
    s.box('Slat', i * 2, 2.52, 0, 1.84, 0.14, 18.94, i % 2 === 0 ? zinc : shade, false, metal);
  }
  s.box('Spine', 0, 3.45, 0, 53, 1.72, 3.83, teal, true);
  for (let i = 0; i < VIGIL.tags; i++) {
    const stand = s.at(new CFrame((i - 1) * 21, 2.61, 6.42), 'Claim');
    caseAt(stand, [copper, teal, poppy][i], i);
  }
  for (let i = -2; i <= 2; i++) {
    caseAt(
      s.at(new CFrame(i * 11, 2.61, -5.28).mul(CFrame.Angles(0, i * 0.28, 0))),
      i % 2 === 0 ? gold : copper,
    );
  }
}

function clock(s: Stage) {
  oval(s, 'Dial', CFrame.identity, new Vector3(9.1, 9.1, 0.76), ivory, neon);
  for (let i = 1; i <= 12; i++) {
    const hand = s.at(CFrame.Angles(0, 0, (i * math.pi) / 6));
    hand.box('Tick', 0, 3.93, 0.37, 0.27, 0.72, 0.18, ink);
  }
  const hour = s.at(CFrame.Angles(0, 0, (-math.pi * (3 + 17 / 60)) / 6));
  const minute = s.at(CFrame.Angles(0, 0, (-math.pi * 17) / 30));
  hour.box('Hour', 0, 1.31, 0.54, 0.31, 2.89, 0.32, ink);
  minute.box('Minute', 0, 1.72, 0.79, 0.22, 3.82, 0.26, poppy);
  s.lamp(s.box('Hub', 0, 0, 0.99, 0.56, 0.56, 0.34, gold), C.peach, 18, 1.12);
}

export function baggage(room: Stage) {
  const s = extend(room, 'Station', {
    side: -1,
    wall: 43,
    span: 60,
    top: 27.5,
    spacing: 31.5,
    gap: 13.5,
    width: 104,
    depth: 64,
    height: 20,
    paint: C.ink,
    lining: teal,
    floor: concrete,
    material: Enum.Material.Concrete,
  });
  tubes(s, 19.41, [9, 32, 54], 25, C.moon);
  carousel(s.at(new CFrame(0, 0, -33)));
  for (let i = -4; i <= 4; i++) {
    const panel = s.at(new CFrame(11 * i, 0, -63.48));
    panel.box('Hatch', 0, 5.16, 0, 10.66, 10.22, 0.76, zinc, true, metal);
    for (let j = 1; j <= 8; j++) {
      panel.box('Rail', 0, 1.18 * j, 0.44, 10.66, 0.11, 0.19, teal);
    }
    panel.box('Signal', 0, 10.92, 0.48, 4.61, 0.52, 0.42, i === 0 ? C.butter : poppy, false, neon);
  }
  clock(s.at(new CFrame(0, 10.91, -38)));
  const sign = s.box('Board', 0, 17.82, -37.69, 18, 2.96, 0.37, ink);
  s.sign(sign, wings.date, C.butter, Enum.NormalId.Back);
  const ghost = s.detail('EvidenceStation', new CFrame(9.88, 11.24, -34));
  const ticket = ghost.box('Board', 0, 0, 0, 10.56, 2.4, 0.36, ink);
  ghost.sign(ticket, wings.tag, chalk, Enum.NormalId.Back);
  camera(s, 'Station', new Vector3(0, 0, -10), new Vector3(2.88, 9.24, -33));
}
