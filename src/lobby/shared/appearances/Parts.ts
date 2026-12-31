import * as LowPoly from 'common/shared/LowPoly';
import { Fonts } from 'common/shared/Theme';

// Esmalte de la parada, madera del dormitorio y pintura de la calzada.
export const ENAMEL = Color3.fromRGB(22, 68, 77);
export const TRIM = Color3.fromRGB(42, 106, 109);
export const YELLOW = Color3.fromRGB(245, 185, 64);
export const WALNUT = Color3.fromRGB(105, 58, 38);
export const IVORY = Color3.fromRGB(245, 231, 204);
export const BRASS = Color3.fromRGB(198, 133, 46);

export function model(parent: Instance, name: string) {
  const group = new Instance('Model');
  group.Name = name;
  group.Parent = parent;
  return group;
}

export function block(
  parent: Instance,
  name: string,
  cf: CFrame,
  size: Vector3,
  color: Color3,
  material: Enum.Material = Enum.Material.SmoothPlastic,
  solid = false,
) {
  return LowPoly.part({
    Name: name,
    CFrame: cf,
    Size: size,
    Color: color,
    Material: material,
    CanCollide: solid,
    CanQuery: solid,
    Parent: parent,
  });
}

// Todos los letreros miran a la carretera (+Z).
export function surface(part: BasePart) {
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Back;
  gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
  gui.PixelsPerStud = 64;
  gui.LightInfluence = 0.2;
  gui.Parent = part;
  return gui;
}

export function lettering(part: BasePart, text: string, color: Color3, font = Fonts.title) {
  const label = new Instance('TextLabel');
  label.Size = UDim2.fromScale(0.94, 0.76);
  label.Position = UDim2.fromScale(0.03, 0.12);
  label.BackgroundTransparency = 1;
  label.FontFace = font;
  label.TextScaled = true;
  label.TextColor3 = color;
  label.Text = text;
  label.Parent = surface(part);
}
