// Solo existe junto a la cámara mientras esta persona esté en el Campo.
// Elegir otra foto no envía nada. El servidor valida la petición al atravesar.
import { printCard } from 'game/shared/appearances/dream/Prints';
import { Stage } from 'game/shared/appearances/dream/Stage';
import { DREAM } from 'game/shared/Config';
import type { SideRoom } from 'game/shared/dream/Album';
import { Remotes } from 'game/shared/Remotes';
import { places } from 'game/shared/story/Dream';
import { wings } from 'game/shared/story/Vigil';

export class PrintGate {
  private card?: Model;
  private current?: SideRoom;

  clear() {
    this.card?.Destroy();
    this.card = undefined;
    this.current = undefined;
  }

  show(field: Model, chosen?: SideRoom) {
    if (this.current === chosen && (!chosen || this.card?.Parent === field)) {
      return;
    }
    this.clear();
    if (!chosen) {
      return;
    }
    const frame = field.GetAttribute('PrintGate');
    if (!typeIs(frame, 'CFrame')) {
      return;
    }
    const photo = new Stage('Field', frame, {}, 0, 0);
    photo.model.Name = 'Pinned';
    const paper = printCard(photo, chosen);
    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = wings.cross;
    prompt.ObjectText = places[chosen];
    prompt.MaxActivationDistance = DREAM.printReach;
    prompt.RequiresLineOfSight = false;
    prompt.KeyboardKeyCode = Enum.KeyCode.E;
    prompt.GamepadKeyCode = Enum.KeyCode.ButtonX;
    prompt.Parent = paper;
    prompt.Triggered.Connect(() => {
      if (this.current === chosen) {
        Remotes.DreamIntent.fireServer('Negative', chosen);
      }
    });
    this.current = chosen;
    this.card = photo.model;
    photo.model.Parent = field;
  }
}
