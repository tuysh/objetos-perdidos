// Solo existe junto a la cámara mientras esta persona esté en el Campo.
// Elegir otra foto no envía nada. El servidor valida la petición al atravesar.
import { printCard, silhouettes } from 'game/shared/appearances/dream/Prints';
import { Stage } from 'game/shared/appearances/dream/Stage';
import { DREAM } from 'game/shared/Config';
import type { SideRoom } from 'game/shared/dream/Album';
import { Remotes } from 'game/shared/Remotes';
import { places } from 'game/shared/story/Dream';
import { wings } from 'game/shared/story/Vigil';

export class PrintGate {
  private card?: Stage;
  private shadows?: Model;
  private current?: SideRoom;
  private visitors = 0;

  clear() {
    this.card?.model.Destroy();
    this.shadows = undefined;
    this.visitors = 0;
    this.card = undefined;
    this.current = undefined;
  }

  // Mantener el papel y su prompt mientras se actualizan las figuras.
  private populate(photo: Stage, count: number) {
    if (this.visitors === count) {
      return;
    }
    this.visitors = count;
    this.shadows?.Destroy();
    this.shadows = undefined;
    if (count > 0) {
      const row = photo.at(CFrame.identity, 'Visitors');
      silhouettes(row, count);
      this.shadows = row.parent;
    }
  }

  show(field: Model, chosen?: SideRoom, count = 0) {
    if (this.current === chosen) {
      if (!chosen) {
        return;
      }
      if (this.card?.model.Parent === field) {
        this.populate(this.card, count);
        return;
      }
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
    this.populate(photo, count);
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
    this.card = photo;
    photo.model.Parent = field;
  }
}
