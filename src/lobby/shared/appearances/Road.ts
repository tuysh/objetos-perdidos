// La carretera sigue en la niebla. Las vallas marcan el fin de la zona transitable.
import { ROAD_LENGTH, ROAD_WIDTH, WALK_LIMIT } from 'lobby/shared/Config';
import { block, ENAMEL, IVORY, model, YELLOW } from './Parts';

const ASPHALT = Color3.fromRGB(30, 27, 34);
const GRASS = Color3.fromRGB(106, 142, 76);
const STEEL = Color3.fromRGB(146, 156, 157);
const VERMILION = Color3.fromRGB(185, 64, 39);
const FAR = -15;
const NEAR = ROAD_WIDTH + 5;
const CENTER = ROAD_WIDTH / 2;
const SPAN = NEAR - FAR;
const LIMIT_HEIGHT = 24;
const METAL = Enum.Material.Metal;

function surface(parent: Instance) {
  block(
    parent,
    'Road',
    new CFrame(0, -0.5, CENTER),
    new Vector3(ROAD_LENGTH, 1, ROAD_WIDTH),
    ASPHALT,
    Enum.Material.Asphalt,
    true,
  );
  for (const [z, width] of [
    [FAR / 2, -FAR],
    [(NEAR + ROAD_WIDTH) / 2, NEAR - ROAD_WIDTH],
  ]) {
    block(
      parent,
      'Verge',
      new CFrame(0, -0.54, z),
      new Vector3(ROAD_LENGTH, 1, width),
      GRASS,
      Enum.Material.Grass,
      true,
    );
  }
  // Se interrumpe la pintura bajo el paso de peatones. Nada se superpone a ras del suelo.
  for (const side of [-1, 1]) {
    const length = ROAD_LENGTH / 2 - 4;
    const x = side * (4 + length / 2);
    for (const z of [CENTER - 0.34, CENTER + 0.34]) {
      block(parent, 'CenterLine', new CFrame(x, 0.012, z), new Vector3(length, 0.025, 0.26), YELLOW);
    }
    block(
      parent,
      'Edge',
      new CFrame(0, 0.012, CENTER + side * (CENTER - 0.48)),
      new Vector3(ROAD_LENGTH, 0.025, 0.24),
      IVORY,
    );
    for (let i = 0; i < 10; i++) {
      block(
        parent,
        'CatEye',
        new CFrame(side * (7 + 12 * i), 0.04, CENTER),
        new Vector3(0.32, 0.08, 0.22),
        YELLOW,
      );
    }
  }
  for (let i = -3; i <= 3; i++) {
    block(
      parent,
      'Crossing',
      new CFrame(0, 0.012, CENTER + i * 2.88),
      new Vector3(7.2, 0.025, 1.32),
      IVORY,
      Enum.Material.Concrete,
    );
  }
}

function guardrail(parent: Instance, z: number) {
  for (const y of [1.34, 1.83]) {
    block(parent, 'Rail', new CFrame(0, y, z), new Vector3(ROAD_LENGTH, 0.41, 0.24), STEEL, METAL);
  }
  for (let x = -120; x <= 120; x += 8) {
    block(parent, 'Post', new CFrame(x, 1.02, z), new Vector3(0.32, 2.16, 0.4), ENAMEL, METAL);
    block(parent, 'Reflector', new CFrame(x, 2.12, z), new Vector3(0.34, 0.22, 0.42), YELLOW);
  }
}

function barrier(parent: Instance, x: number) {
  for (const z of [CENTER - 8, CENTER, CENTER + 8]) {
    block(parent, 'Strut', new CFrame(x, 1.5, z), new Vector3(0.32, 3, 0.32), ENAMEL, METAL);
    block(parent, 'Foot', new CFrame(x, 0.12, z), new Vector3(2, 0.24, 0.65), ENAMEL, METAL);
  }
  for (let i = -5; i <= 5; i++) {
    block(
      parent,
      'Barrier',
      new CFrame(x, 2.4, CENTER + i * 2),
      new Vector3(0.36, 1.12, 2),
      i % 2 === 0 ? IVORY : VERMILION,
    );
  }
}

function limit(parent: Instance, x: number, z: number, width: number, depth: number) {
  const wall = block(
    parent,
    'Limit',
    new CFrame(x, LIMIT_HEIGHT / 2 - 1, z),
    new Vector3(width, LIMIT_HEIGHT, depth),
    STEEL,
    METAL,
    true,
  );
  wall.Transparency = 1;
  wall.CastShadow = false;
}

export function road(parent: Instance) {
  const group = model(parent, 'Highway');
  surface(group);
  for (const z of [FAR + 0.5, NEAR - 0.5]) {
    guardrail(group, z);
    limit(group, 0, z, WALK_LIMIT * 2 + 2, 0.5);
  }
  for (const x of [-WALK_LIMIT, WALK_LIMIT]) {
    barrier(group, x);
    limit(group, x, (FAR + NEAR) / 2, 0.5, SPAN);
  }
}
