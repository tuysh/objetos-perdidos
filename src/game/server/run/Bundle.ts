// El bulto de un jugador muerto (docs/diseno-loop.md, sección 9): su bolsa y los objetos perdidos
// que cargaba, tirados donde cayó con una luz, un prompt y una marca en el mapa. Lo maneja run/Death.

import * as ItemsLook from 'game/shared/appearances/Items';
import type * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines as Lines } from 'game/shared/story/SystemLines';

export class Bundle {
  model?: Model; // undefined mientras alguien lo carga (o ya se recogió)
  carrier?: Player; // quien lo lleva al refugio para rescatarlo
  readonly bornAt = os.clock();

  constructor(
    readonly ownerId: number,
    readonly ownerName: string,
    readonly items: Config.BagItem[],
    readonly lost: string[], // ids de objetos perdidos
  ) {}

  value(): number {
    let total = 0;
    for (const item of this.items) {
      total += item.value;
    }
    return total;
  }

  markerKey(): string {
    return `bundle_${this.ownerId}`;
  }

  // Pone el modelo en `at` con su prompt de recoger y su marca.
  place(at: Vector3, parent: Instance, onTake: (player: Player) => void) {
    const model = ItemsLook.build(
      'Bulto',
      new CFrame(at).mul(CFrame.Angles(0, math.random() * 6, 0)),
      1.4,
    );
    const hitbox = new Instance('Part');
    hitbox.Name = 'Hitbox';
    hitbox.Anchored = true;
    hitbox.CanCollide = false;
    hitbox.Transparency = 1;
    hitbox.Size = new Vector3(3, 3, 3);
    hitbox.Position = at.add(new Vector3(0, 1.2, 0));
    hitbox.Parent = model;
    model.PrimaryPart = hitbox;
    const light = new Instance('PointLight');
    light.Color = Color3.fromRGB(220, 190, 255);
    light.Range = 10;
    light.Brightness = 1.2;
    light.Parent = hitbox;
    const label = Lines.death.bundleOf(this.ownerName);
    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = Lines.death.bundleTake;
    prompt.ObjectText = label;
    prompt.HoldDuration = 0.8;
    prompt.MaxActivationDistance = 9;
    prompt.RequiresLineOfSight = false;
    prompt.Parent = hitbox;
    prompt.Triggered.Connect(onTake);
    model.Parent = parent;
    this.model = model;
    Remotes.Marker.fireAll({
      key: this.markerKey(),
      position: at,
      label,
    });
  }

  // Quita el modelo y la marca (lo recogieron, lo levantaron o se perdió).
  clear() {
    this.model?.Destroy();
    this.model = undefined;
    Remotes.Marker.fireAll({
      key: this.markerKey(),
    });
  }
}
