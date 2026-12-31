import * as LP from 'common/shared/LowPoly';
import { Colors, Fonts } from 'common/shared/Theme';
import { shade } from 'game/shared/road/BankData';
import { point } from 'game/shared/road/Route';
import { Survey } from 'game/shared/road/Survey';
import { inscriptions } from 'game/shared/story/Lettering';
import { signs } from 'game/shared/story/Road';

export function model(parent: Instance | undefined, name: string) {
  const m = new Instance('Model');
  m.Name = name;
  m.Parent = parent;
  return m;
}

export function block(
  parent: Instance | undefined,
  name: string,
  cf: CFrame,
  size: Vector3,
  color: Color3,
  solid = false,
  material: Enum.Material = Enum.Material.SmoothPlastic,
) {
  return LP.part({
    Parent: parent,
    Name: name,
    CFrame: cf,
    Size: size,
    Color: color,
    Material: material,
    CanCollide: solid,
    CanQuery: solid,
  });
}

export function collider(parent: Instance, name: string, cf: CFrame, size: Vector3) {
  const hit = block(parent, name, cf, size, Colors.void, true);
  hit.Transparency = 1;
  hit.CastShadow = false;
  return hit;
}

export function lamp(parent: BasePart, color: Color3, range: number, brightness: number) {
  const light = new Instance('PointLight');
  light.Color = color;
  light.Range = range;
  light.Brightness = brightness;
  light.Parent = parent;
  return light;
}

function lettering(part: BasePart, caption: string, ink: Color3, height: number) {
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Back;
  gui.LightInfluence = 0.18;
  gui.MaxDistance = math.clamp(height * 175, 25, 185);
  gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
  gui.PixelsPerStud = math.clamp(48 / height, 48, 600);
  const label = new Instance('TextLabel');
  label.Text = caption;
  label.TextScaled = true;
  label.FontFace = height < 0.25 ? Fonts.pixel : Fonts.title;
  label.TextColor3 = ink;
  label.Size = UDim2.fromScale(1, 1);
  label.BackgroundTransparency = 1;
  label.Parent = gui;
  gui.Parent = part;
}

// El cuerpo, la tinta y los ejes del rótulo vienen del objeto FONT de Blender.
// Cada soporte puede girar independientemente de la caja que lo contiene.
function printSigns(group: Model, name: string, offset: Vector3) {
  for (const sign of inscriptions[name] ?? []) {
    const face = CFrame.fromMatrix(sign.center.add(offset), sign.right, sign.up);
    const panel = block(
      group,
      'Print',
      face.mul(new CFrame(0, 0, 0.009)),
      new Vector3(sign.width * 1.07, sign.height * 1.4, 0.01),
      sign.color,
    );
    panel.Transparency = 1;
    panel.CastShadow = false;
    lettering(panel, sign.text, sign.color, sign.height);
  }
}

// Acabados y luz local contrastados con las vistas de Cycles (no está en el anexo).
function wallpaper(p: Part) {
  if (p.Name.sub(1, 5) === 'Rayas') {
    // La tira original apenas sobresalía del muro y se cortaba al alejarse.
    p.Size = new Vector3(p.Size.X, p.Size.Y, 0.045);
    p.Color = Color3.fromRGB(30, 47, 45);
    p.CastShadow = false;
  } else if (
    p.Name.sub(1, 6) === 'Pared_' ||
    p.Name.sub(1, 13) === 'Muro_del_este' ||
    p.Name.sub(1, 9) === 'Antepecho'
  ) {
    p.Material = Enum.Material.Fabric;
    p.Color = Color3.fromRGB(62, 90, 86);
  }
}

// Sombra de contacto para los dos coches inmóviles. A baja calidad el motor
// omite las sombras de las ruedas. El plano nunca interviene en la física.
function contact(group: Model, chassis: CFrame) {
  const floor = chassis.add(Vector3.yAxis.mul(0.025 - chassis.Y));
  const pad = block(group, 'Contact', floor, new Vector3(13, 0.01, 29), Colors.void);
  pad.CastShadow = false;
  pad.Transparency = 1;
  const screen = new Instance('SurfaceGui');
  screen.Face = Enum.NormalId.Top;
  screen.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize;
  screen.CanvasSize = new Vector2(256, 512);
  screen.MaxDistance = 185;
  function shadow(position: UDim2, size: UDim2, alpha: number) {
    const shade = new Instance('ImageLabel');
    shade.AnchorPoint = new Vector2(0.5, 0.5);
    shade.Position = position;
    shade.Size = size;
    shade.BackgroundTransparency = 1;
    shade.Image = 'rbxasset://textures/particles/smoke_main.dds';
    shade.ImageTransparency = alpha;
    shade.ImageColor3 = Colors.void;
    shade.Parent = screen;
  }
  for (const scale of [1, 0.86]) {
    shadow(UDim2.fromScale(0.5, 0.5), UDim2.fromScale(scale, scale), 0.1);
  }
  // En la cara superior, el ancho del lienzo sigue el eje Z local.
  // Huella difusa del neumático en studs (no está en el anexo).
  const footprint = UDim2.fromScale(4.9 / pad.Size.Z, 3.2 / pad.Size.X);
  for (const tire of group.GetChildren()) {
    if (!tire.IsA('BasePart') || tire.Name.split('.')[0] !== 'Neumático') continue;
    const at = floor.PointToObjectSpace(tire.CFrame.Position);
    shadow(UDim2.fromScale(0.5 + at.Z / pad.Size.Z, 0.5 + at.X / pad.Size.X), footprint, 0.07);
  }
  screen.Parent = pad;
}

function detail(p: Part) {
  if (p.Name === 'Plano_de_rutas' || p.Name === 'Plano_de_rutas.001') {
    // Unir las cuatro paradas sin tapar sus centros blancos.
    for (const [x, y, w, angle] of [
      [-1.12, 0.19, 1.22, 0],
      [-0.12, -0.125, 1.04, -0.68],
      [0.92, -0.44, 1.31, 0],
    ]) {
      block(
        p,
        'Route',
        p.CFrame.mul(new CFrame(x, y, 0.093)).mul(CFrame.Angles(0, 0, angle)),
        new Vector3(w, 0.086, 0.013),
        Colors.blood,
      );
    }
    return;
  }
  if (p.Name.sub(1, 20) === 'Tornillo_de_la_banca') {
    p.Material = Enum.Material.Neon;
    p.Color = Colors.butter;
  }
  if (p.Name === 'Mosquitero') {
    // El alambre de Blender mide menos de un píxel desde el camino.
    // El cristal atenúa el parpadeo de la trama al acercarse al porche.
    const pane = block(
      p,
      'Pane',
      p.CFrame.mul(new CFrame(0, 0, 0.1)),
      new Vector3(p.Size.X, p.Size.Y, 0.025),
      Color3.fromRGB(31, 49, 71),
    );
    pane.Transparency = 0.12;
    pane.CastShadow = false;
  }
  if (p.Name === 'Pantalla_plisada') lamp(p, Color3.fromRGB(255, 184, 103), 11, 1.75);
  if (p.Name === 'Tulipa') lamp(p, Color3.fromRGB(255, 202, 143), 13, 1.2);
  if (p.Name === 'Vidrio.003') {
    const dawn = new Instance('SurfaceLight');
    dawn.Face = Enum.NormalId.Left;
    dawn.Color = Color3.fromRGB(255, 219, 174);
    dawn.Angle = 108;
    dawn.Brightness = 1.15;
    dawn.Range = 23;
    dawn.Shadows = true;
    dawn.Parent = p;
  }
  if (p.Name === 'Ventana' || p.Name === 'Cristal' || p.Name === 'Ventanilla') p.Reflectance = 0.16;
  if (p.Name === 'Azogue' || p.Name === 'Luna' || p.Name.sub(1, 5) === 'Luna.') p.Reflectance = 0.63;
  if (p.Name === 'Despertador') lamp(p, Color3.fromRGB(255, 51, 20), 4, 0.16);
  // El segmento inferior del siete aparece en el plano de montaje, apagado en la foto.
  if (p.Name === 'LED_horizontal.002') p.Transparency = 1;
  const caption = signs[p.Name];
  if (caption) lettering(p, caption, Colors.paper, p.Size.Y);
}

// La misma proyección solar cruza el fresno y la hierba. Interpolar en
// altura mantiene la continuidad entre los peldaños de un mismo descanso.
function ash(color: Color3, height: number) {
  const row = math.clamp((440 - height) / 20, 0, shade.size() - 2);
  const i = math.floor(row);
  const sun = shade[i][22] + (shade[i + 1][22] - shade[i][22]) * (row - i);
  const k = math.sqrt(math.clamp(sun / 120, 0.32, 1));
  return new Color3(color.R * k * 0.94, color.G * k * 0.93, color.B * k);
}

type Collection = Exclude<keyof typeof Survey, 'Axis' | 'BrakeL' | 'BrakeR' | 'Service' | 'Checkpoints'>;
export function assemble(parent: Instance | undefined, name: Collection, offset = Vector3.zero) {
  const group = model(parent, name);
  let chassis: CFrame | undefined;
  for (const line of Survey[name].split('\n')) {
    const fields = line.split(' ');
    const [label, shape, finish, hex] = fields;
    const [alpha, solid, x, y, z, w, d, h, rx, ry, rz] = fields
      .filter((_, i) => i >= 4)
      .map((v) => tonumber(v)!);
    const cf = new CFrame(point(x, y, z).add(offset))
      .mul(CFrame.Angles(0, math.rad(rz), 0))
      .mul(CFrame.Angles(0, 0, -math.rad(ry)))
      .mul(CFrame.Angles(math.rad(rx), 0, 0));
    const col = Color3.fromRGB(
      tonumber(hex.sub(1, 2), 16)!,
      tonumber(hex.sub(3, 4), 16)!,
      tonumber(hex.sub(5, 6), 16)!,
    );
    if (shape === 'gable') {
      LP.prism([new Vector2(-w / 2, -h / 2), new Vector2(w / 2, -h / 2), new Vector2(0, h / 2)], d, cf, {
        Parent: group,
        Name: label,
        Color: col,
      });
      continue;
    }
    const material =
      finish === '-'
        ? Enum.Material.SmoothPlastic
        : (Enum.Material[finish as keyof typeof Enum.Material] as Enum.Material);
    const size = new Vector3(math.max(w, 0.01), math.max(h, 0.01), math.max(d, 0.01));
    const p = block(group, label, cf, size, col, solid === 1, material);
    if ((name === 'Ladder' || name === 'Landings') && material === Enum.Material.Wood) p.Color = ash(col, z);
    p.Transparency = alpha;
    if (name === 'Room') wallpaper(p);
    if (name === 'Car' || name === 'Wreck') {
      const pane = label.split('.')[0];
      if (pane === 'Chasís') chassis = cf;
      if (pane === 'Medallón' || pane === 'Parabrisas' || pane === 'Ventanillas') {
        p.Color = Color3.fromRGB(41, 56, 77);
        p.Transparency = 0.72;
        p.Reflectance = 0.09;
      }
    }
    if (shape === 'disc') {
      p.Shape = Enum.PartType.Cylinder;
      p.Size = new Vector3(size.Y, size.X, size.Z);
      p.CFrame = cf.mul(CFrame.Angles(0, 0, math.pi / 2));
    } else if (shape === 'ball') p.Shape = Enum.PartType.Ball;
    detail(p);
  }
  if (chassis) contact(group, chassis);
  printSigns(group, name, offset);
  return group;
}
