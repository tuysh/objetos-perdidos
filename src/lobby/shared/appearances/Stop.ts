import * as LowPoly from 'common/shared/LowPoly';
import { Colors, Fonts } from 'common/shared/Theme';
import { PLATFORM_HEIGHT } from 'lobby/shared/Config';
import { Story } from 'lobby/shared/Story';
import { block, ENAMEL, IVORY, lettering, model, TRIM, YELLOW } from './Parts';

const GLASS = Color3.fromRGB(151, 213, 222);
const TUBE = Color3.fromRGB(255, 246, 212);
const FRONT = -1.36;
const BACK = -11.8;
const MIDDLE = (FRONT + BACK) / 2;
const WIDTH = 18;
const EAVES = 9;
const METAL = Enum.Material.Metal;

function windows(parent: Instance) {
  const clear = (cf: CFrame, size: Vector3) => {
    const pane = block(parent, 'Pane', cf, size, GLASS, Enum.Material.Glass, true);
    pane.Transparency = 0.84;
    pane.CastShadow = false;
  };
  clear(new CFrame(0, EAVES / 2, BACK), new Vector3(WIDTH, EAVES, 0.1));
  for (const x of [-9, -3, 3, 9]) {
    block(parent, 'Post', new CFrame(x, EAVES / 2, BACK), new Vector3(0.23, EAVES, 0.23), ENAMEL, METAL);
  }
  for (const y of [0.7, 3.08, EAVES - 0.18]) {
    block(parent, 'Rail', new CFrame(0, y, BACK), new Vector3(WIDTH, 0.18, 0.21), ENAMEL, METAL);
  }
  for (const x of [-WIDTH / 2, WIDTH / 2]) {
    clear(new CFrame(x, EAVES / 2, MIDDLE), new Vector3(0.1, EAVES, FRONT - BACK));
    for (const z of [MIDDLE, FRONT]) {
      block(parent, 'Upright', new CFrame(x, EAVES / 2, z), new Vector3(0.32, EAVES, 0.32), ENAMEL, METAL);
      block(
        parent,
        'Shoe',
        new CFrame(x, PLATFORM_HEIGHT + 0.12, z),
        new Vector3(0.68, 0.24, 0.68),
        TRIM,
        METAL,
      );
    }
    for (const y of [0.7, 3.08]) {
      block(parent, 'Side', new CFrame(x, y, MIDDLE), new Vector3(0.22, 0.18, FRONT - BACK), ENAMEL, METAL);
    }
  }
}

function canopy(parent: Instance) {
  block(
    parent,
    'Roof',
    new CFrame(0, EAVES + 0.22, MIDDLE),
    new Vector3(19.6, 0.44, 11.9),
    TRIM,
    METAL,
    true,
  );
  block(parent, 'Ceiling', new CFrame(0, EAVES, MIDDLE), new Vector3(17.9, 0.12, 10.8), IVORY);
  for (const x of [-5.5, 5.5]) {
    const bar = block(
      parent,
      'Fluorescent',
      new CFrame(x, EAVES - 0.18, -5),
      new Vector3(4.6, 0.25, 0.56),
      TUBE,
      Enum.Material.Neon,
    );
    const light = new Instance('SurfaceLight');
    light.Face = Enum.NormalId.Bottom;
    light.Brightness = 1.35;
    light.Range = 13;
    light.Color = TUBE;
    light.Parent = bar;
  }
  const sign = block(
    parent,
    'Station',
    new CFrame(-1.63, 9.22, -0.62),
    new Vector3(16.34, 2.18, 0.58),
    ENAMEL,
  );
  lettering(sign, Story.station, Colors.paper);
  const route = block(parent, 'Route', new CFrame(8.17, 9.22, -0.62), new Vector3(3.26, 2.18, 0.58), YELLOW);
  lettering(route, Story.route, Colors.night);
  const play = block(parent, 'Solo', new CFrame(0, 6.72, BACK + 0.23), new Vector3(9.4, 1.32, 0.18), ENAMEL);
  lettering(play, Story.play, Colors.paper);
  for (const x of [-3.92, 3.92]) {
    block(parent, 'Hanger', new CFrame(x, 8.16, BACK + 0.23), new Vector3(0.08, 1.56, 0.08), TRIM, METAL);
  }
}

// La señal de autobús del arcén tiene el horario que anuncia el capítulo.
function busSign(parent: Instance) {
  const cf = new CFrame(-12.45, 7.25, -1.8);
  const plate = (x: number, y: number, z: number, w: number, h: number, color: Color3) =>
    LowPoly.bevelBox(cf.mul(new CFrame(x, y, z)), new Vector3(w, h, 0.14), 0.15, {
      Color: color,
      Parent: parent,
    });
  block(
    parent,
    'Pole',
    cf.mul(new CFrame(0, -3.6, -0.24)),
    new Vector3(0.28, 7.3, 0.28),
    ENAMEL,
    METAL,
    true,
  );
  plate(0, 0, -0.1, 3.2, 3.2, ENAMEL);
  plate(0, 0, 0, 2.92, 2.92, YELLOW);
  plate(0, 0.1, 0.1, 1.84, 1.88, ENAMEL);
  plate(0, 0.25, 0.19, 1.44, 0.74, IVORY);
  plate(0, 0.82, 0.19, 0.88, 0.13, IVORY);
  for (const side of [-1, 1]) {
    plate(side * 0.6, -0.46, 0.19, 0.25, 0.24, YELLOW);
    plate(side * 0.6, -0.97, 0.1, 0.32, 0.39, ENAMEL);
  }
  const timetable = block(
    parent,
    'Service',
    cf.mul(new CFrame(0, -2.79, -0.06)),
    new Vector3(4.23, 1.72, 0.18),
    IVORY,
  );
  lettering(timetable, Story.service, Colors.night, Fonts.bodyBold);
}

export function stop(parent: Instance) {
  const group = model(parent, 'Parada07');
  block(
    group,
    'Platform',
    new CFrame(0, PLATFORM_HEIGHT / 2, -6.25),
    new Vector3(20.8, PLATFORM_HEIGHT, 12.5),
    Color3.fromRGB(200, 194, 182),
    Enum.Material.Concrete,
    true,
  );
  block(group, 'Lip', new CFrame(0, PLATFORM_HEIGHT, -0.35), new Vector3(20.5, 0.04, 0.3), YELLOW);
  windows(group);
  canopy(group);
  busSign(group);
}
