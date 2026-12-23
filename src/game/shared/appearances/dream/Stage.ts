// Los modelos solo dibujan y conservan referencias. El servidor valida cada interacción.
import * as LP from 'common/shared/LowPoly';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Items from 'game/shared/appearances/Items';
import type { PlacedItem } from 'game/shared/dream/Album';
import type { Port, Routes, SceneId } from 'game/shared/dream/Map';

export type Door = Port | 'home';
export type Doorways = Routes & { home?: { room: 'Field'; id?: undefined; port?: undefined } };
export interface Action {
  part: Part;
  radius: number;
  prompt?: ProximityPrompt;
}

function model(name: string, parent?: Instance) {
  const m = new Instance('Model');
  m.Name = name;
  m.Parent = parent;
  return m;
}

export class Stage {
  readonly model: Model;
  readonly parent: Model;
  readonly gates: Partial<Record<Door, CFrame>>;
  readonly actions: Record<string, Action>;
  readonly details: Record<string, Model>;
  readonly parents: Record<string, Instance>;
  readonly views: Partial<Record<string, { pose: CFrame; focus: Vector3 }>>;
  spawn?: CFrame;
  threshold?: CFrame;
  square?: CFrame;
  sand?: Vector3;
  still?: CFrame;
  lookout?: Stage;
  figures?: Model;

  constructor(
    readonly name: SceneId,
    readonly cf: CFrame,
    readonly routes: Doorways,
    readonly variant: number,
    readonly stitch: number,
    owner?: Stage,
    label?: string,
  ) {
    this.model = owner?.model ?? model(name);
    this.parent = label ? model(label, owner?.parent) : (owner?.parent ?? this.model);
    this.gates = owner?.gates ?? {};
    this.actions = owner?.actions ?? {};
    this.details = owner?.details ?? {};
    this.parents = owner?.parents ?? {};
    this.views = owner?.views ?? {};
  }

  // Un mueble cambia el origen local, pero pertenece a la misma sala.
  at(cf: CFrame, label?: string): Stage {
    return new Stage(this.name, this.cf.mul(cf), this.routes, this.variant, this.stitch, this, label);
  }

  detail(key: string, cf = CFrame.identity) {
    assert(!this.details[key], key);
    const child = this.at(cf, key);
    this.details[key] = child.parent;
    this.parents[key] = this.parent;
    return child;
  }

  part(name: string, cf: CFrame, size: Vector3, color: Color3, solid = false, material?: Enum.Material) {
    return LP.part({
      Name: name,
      CFrame: this.cf.mul(cf),
      Size: size,
      Color: color,
      CanCollide: solid,
      CanQuery: solid,
      Material: material,
      Parent: this.parent,
    });
  }

  box(
    name: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: Color3,
    solid = false,
    material?: Enum.Material,
  ) {
    return this.part(name, new CFrame(x, y, z), new Vector3(w, h, d), color, solid, material);
  }

  beam(name: string, a: Vector3, b: Vector3, thickness: number, color: Color3, material?: Enum.Material) {
    const midpoint = a.add(b).div(2);
    return this.part(
      name,
      CFrame.lookAt(midpoint, b),
      new Vector3(thickness, thickness, b.sub(a).Magnitude),
      color,
      false,
      material,
    );
  }

  props(name: string, color: Color3, material?: Enum.Material): LP.PartProps {
    return { Name: name, Parent: this.parent, Color: color, Material: material };
  }

  blob(name: string, pos: Vector3, size: Vector3, color: Color3, material?: Enum.Material) {
    LP.blob(this.cf.mul(new CFrame(pos)), size, this.props(name, color, material), { detail: 'octa' });
  }

  lamp(part: BasePart, color: Color3, radius: number, intensity: number, face?: Enum.NormalId) {
    const light = face ? new Instance('SurfaceLight') : new Instance('PointLight');
    if (face && light.IsA('SurfaceLight')) {
      light.Face = face;
      light.Angle = 140;
    }
    light.Range = radius;
    light.Brightness = intensity;
    light.Color = color;
    light.Parent = part;
    return light;
  }

  sign(
    part: BasePart,
    caption: string,
    ink: Color3,
    face: Enum.NormalId = Enum.NormalId.Front,
    font = Fonts.typewriter,
  ) {
    const gui = new Instance('SurfaceGui');
    gui.Name = 'Sign';
    gui.Face = face;
    gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
    gui.PixelsPerStud = 38;
    gui.LightInfluence = 0.35;
    gui.MaxDistance = 140;
    const label = new Instance('TextLabel');
    label.Size = UDim2.fromScale(0.94, 0.86);
    label.Position = UDim2.fromScale(0.03, 0.07);
    label.BackgroundTransparency = 1;
    label.FontFace = font;
    label.TextColor3 = ink;
    label.TextScaled = true;
    label.TextWrapped = true;
    label.Text = caption;
    label.Parent = gui;
    gui.Parent = part;
    return label;
  }

  action(key: string, x: number, y: number, z: number, radius = 6) {
    assert(!this.actions[key], key);
    const point = this.box(key, x, y, z, 0.2, 0.2, 0.2, Colors.paper);
    point.Transparency = 1;
    this.actions[key] = { part: point, radius };
    return point;
  }

  object(id: PlacedItem, cf: CFrame, scale: number) {
    const group = this.detail(id, cf);
    Items.build(id, group.cf, scale, group.parent);
    group.action(id, 0, 0.65, 0).SetAttribute('LostItem', id);
  }

  view(key: string, eye: Vector3, target: Vector3) {
    this.views[key] = { pose: this.cf.mul(CFrame.lookAt(eye, target)), focus: this.cf.mul(target) };
  }
}
