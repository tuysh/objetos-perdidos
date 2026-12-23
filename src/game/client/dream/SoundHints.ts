// La dirección se calcula al leer el texto, por si el jugador gira la cámara.
import { Workspace } from '@rbxts/services';
import type { SceneId } from 'game/shared/dream/Map';
import { sounds } from 'game/shared/story/Dream';

export type SoundHint = SceneId | 'Reloj' | 'Diario' | 'Medalla' | 'Caja' | 'Reflection';

export class SoundHints {
  enabled = false;
  private source?: BasePart;
  private description = '';
  private expires = 0;
  clear() {
    this.source = undefined;
  }

  show(part: BasePart, key: SoundHint) {
    if (!this.enabled) {
      return;
    }
    this.source = part;
    this.description = sounds[key];
    this.expires = os.clock() + 2.75;
    if (part.GetAttribute('Stitch') === true) {
      this.description = sounds.page + this.description;
    }
  }

  read(pos: Vector3, front: Vector3) {
    if (!this.source) {
      return undefined;
    }
    if (!this.enabled || os.clock() >= this.expires || !this.source.IsDescendantOf(Workspace)) {
      this.clear();
      return undefined;
    }
    if (front.X ** 2 + front.Z ** 2 < 0.001) {
      return this.description;
    }
    const offset = this.source.Position.sub(pos);
    const side = front.X * offset.Z - front.Z * offset.X;
    const forward = front.X * offset.X + front.Z * offset.Z;
    let direction = sounds.close;
    if (offset.X ** 2 + offset.Z ** 2 >= 9) {
      if (math.abs(side) > math.abs(forward)) {
        direction = side > 0 ? sounds.right : sounds.left;
      } else {
        direction = forward > 0 ? sounds.front : sounds.back;
      }
    }
    return `${this.description} · ${direction}`;
  }
}
