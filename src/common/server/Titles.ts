// Pone el título del modo difícil como atributo del jugador (common/shared/PlayerTitle) para que
// se vea junto a su nombre, en el juego y en el lobby. El título es el logro más alto que tenga
// (Catalog.titleFor). Se arranca en los dos places, después de Collection.
import { Players } from '@rbxts/services';
import { titleFor } from 'common/shared/Catalog';
import { writeTitle } from 'common/shared/PlayerTitle';
import { Collection } from './Collection';

class TitleService {
  private started = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Collection.loaded.connect((player) => this.refresh(player));
    Collection.achievementGranted.connect((player) => this.refresh(player));
    // Por si algún jugador ya cargó antes de que se conectara la señal
    for (const player of Players.GetPlayers()) {
      if (Collection.isLoaded(player)) {
        this.refresh(player);
      }
    }
  }

  private refresh(player: Player) {
    writeTitle(
      player,
      titleFor((id) => Collection.has(player, 'achievements', id)),
    );
  }
}

export const Titles = new TitleService();
