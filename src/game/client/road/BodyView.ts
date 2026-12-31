// Roblox oculta el avatar en primera persona. Tras actualizar la cámara,
// recuperamos las extremidades y la ropa sin que el pelo tape la vista.
type Region = 'head' | 'chest' | 'body' | 'left' | 'right';
export interface ArmView {
  leftWeight: number;
  rightWeight: number;
}
type Piece = BasePart | Decal;
const TOPS = new Set<Enum.AccessoryType>([
  Enum.AccessoryType.TShirt,
  Enum.AccessoryType.Shirt,
  Enum.AccessoryType.Jacket,
  Enum.AccessoryType.Sweater,
]);
const BOTTOMS = new Set<Enum.AccessoryType>([
  Enum.AccessoryType.Pants,
  Enum.AccessoryType.Shorts,
  Enum.AccessoryType.DressSkirt,
  Enum.AccessoryType.LeftShoe,
  Enum.AccessoryType.RightShoe,
]);

function region(part: BasePart, avatar: Model): Region {
  if (part.Parent === avatar) {
    const name = part.Name;
    if (name === 'Left Arm' || name === 'LeftUpperArm' || name === 'LeftLowerArm' || name === 'LeftHand')
      return 'left';
    if (name === 'Right Arm' || name === 'RightUpperArm' || name === 'RightLowerArm' || name === 'RightHand')
      return 'right';
    if (part.Name === 'Head') return 'head';
    if (part.Name === 'Torso' || part.Name === 'UpperTorso') return 'chest';
    return 'body';
  }
  const accessory = part.FindFirstAncestorOfClass('Accessory');
  if (accessory && TOPS.has(accessory.AccessoryType)) return 'chest';
  if (accessory && BOTTOMS.has(accessory.AccessoryType)) return 'body';
  return 'head';
}

export class BodyView {
  private avatar?: Model;
  private fixed = false;
  private full = false;
  private arms?: ArmView;
  private chestFade = 0;
  private added?: RBXScriptConnection;
  private removing?: RBXScriptConnection;
  private readonly pieces = new Map<Piece, { original: number; region: Region }>();

  private apply(item: Piece, area: Region) {
    let alpha = this.full ? 0 : this.fixed || area === 'head' ? 1 : area === 'chest' ? this.chestFade : 0;
    if (this.arms && area === 'left') alpha = 1 - this.arms.leftWeight;
    if (this.arms && area === 'right') alpha = 1 - this.arms.rightWeight;
    if (item.LocalTransparencyModifier !== alpha) item.LocalTransparencyModifier = alpha;
  }

  private add(item: Instance, avatar: Model) {
    if (!item.IsA('BasePart') && !item.IsA('Decal')) return;
    const part = item.IsA('BasePart') ? item : item.Parent;
    if (!part?.IsA('BasePart') || (!this.fixed && part.Name === 'HumanoidRootPart')) return;
    const area = region(part, avatar);
    this.pieces.set(item, { original: item.LocalTransparencyModifier, region: area });
    this.apply(item, area);
  }

  private restore(item: Instance) {
    if (!item.IsA('BasePart') && !item.IsA('Decal')) return;
    const saved = this.pieces.get(item);
    if (saved && item.Parent) item.LocalTransparencyModifier = saved.original;
    this.pieces.delete(item);
  }

  update(avatar: Model | undefined, fixed: boolean, chestFade = 0, arms?: ArmView, full = false) {
    this.full = full;
    this.arms = arms;
    this.chestFade = chestFade;
    if (avatar === this.avatar && fixed === this.fixed) {
      for (const [item, saved] of this.pieces) this.apply(item, saved.region);
      return;
    }
    this.added?.Disconnect();
    this.removing?.Disconnect();
    for (const [item] of this.pieces) this.restore(item);
    this.avatar = avatar;
    this.fixed = fixed;
    if (!avatar) return;
    for (const item of avatar.GetDescendants()) this.add(item, avatar);
    this.added = avatar.DescendantAdded.Connect((item) => this.add(item, avatar));
    this.removing = avatar.DescendantRemoving.Connect((item) => this.restore(item));
  }
}
