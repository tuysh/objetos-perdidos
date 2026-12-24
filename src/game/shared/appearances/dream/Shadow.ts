// Una fotografía tridimensional del pijama en mitad del paso. Solo se reconstruyen
// las piezas pintadas y visibles del soñador. Nunca se clona un personaje jugable.
import { part } from 'common/shared/LowPoly';
import { Colors } from 'common/shared/Theme';
import { DREAM } from 'game/shared/Config';

export function double(character: Model, arrival: CFrame) {
  const root = character.FindFirstChild('HumanoidRootPart');
  const body = character.FindFirstChildOfClass('Humanoid');
  if (!root?.IsA('BasePart') || !body) {
    return undefined;
  }
  const shadow = new Instance('Model');
  shadow.Name = 'LooseThread';
  const mannequin = new Instance('Model');
  mannequin.Name = 'Shadow';
  mannequin.Parent = shadow;
  const height = root.Size.Y / 2 + body.HipHeight;
  const frame = root.CFrame.mul(new CFrame(0, -height, 0));
  const pieces: { part: BasePart; level: number }[] = [];
  let hand = new Vector3(0.87, 1.8, 0);
  for (const look of character.GetChildren()) {
    if (!look.IsA('Model') || look.Name.sub(1, 4) !== 'Look') {
      continue;
    }
    for (const p of look.GetChildren()) {
      if (!(p.IsA('Part') || p.IsA('WedgePart')) || p.Transparency >= 1) {
        continue;
      }
      const paint = p.GetAttribute('Paint');
      if (!typeIs(paint, 'string')) {
        continue;
      }
      const shoe = paint === 'slipper' || paint === 'slipperIn';
      const fabric = paint === 'pj' ? 0.35 : 0.68;
      const dark = shoe ? 0.12 : fabric;
      const cf = frame.ToObjectSpace(p.CFrame);
      if (look.Name === 'LookRightHand') {
        hand = cf.Position;
      }
      const cast = new Instance(p.IsA('Part') ? 'Part' : 'WedgePart');
      if (p.IsA('Part') && cast.IsA('Part')) {
        cast.Shape = p.Shape;
      }
      cast.Name = paint;
      cast.CastShadow = false;
      cast.Anchored = true;
      cast.CanCollide = false;
      cast.CanTouch = false;
      cast.CanQuery = false;
      cast.CFrame = cf;
      cast.Size = p.Size;
      cast.Color = p.Color.Lerp(Colors.night, dark);
      cast.Material = shoe ? Enum.Material.Neon : Enum.Material.Fabric;
      cast.Parent = mannequin;
      pieces.push({ part: cast, level: math.clamp(cf.Y / 5.6, 0, 1) });
    }
  }
  if (pieces.isEmpty()) {
    shadow.Destroy();
    return undefined;
  }
  mannequin.WorldPivot = CFrame.identity;
  const border = new Instance('Highlight');
  border.DepthMode = Enum.HighlightDepthMode.Occluded;
  border.OutlineColor = Colors.pink;
  border.OutlineTransparency = 0.44;
  border.FillTransparency = 1;
  border.Adornee = mannequin;
  border.Parent = mannequin;
  const thread: Part[] = [];
  for (let i = 0; i < 10; i++) {
    thread.push(
      part({
        Name: 'Yarn',
        Material: Enum.Material.Neon,
        Color: Colors.pink,
        Parent: shadow,
        CastShadow: false,
      }),
    );
  }
  const knot = arrival.mul(new Vector3(0, 8.59, DREAM.landing - 0.4));
  return { shadow, mannequin, pieces, border, hand, arrival, knot, thread };
}

export type Double = NonNullable<ReturnType<typeof double>>;
