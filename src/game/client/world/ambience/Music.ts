// Música: de día, piezas sueltas (la Gymnopédie en caja de música, Chopin, la caja de música del
// día) con silencio entre una y otra; al atardecer la Gnossienne; de noche, nada.
import * as Sfx from 'common/shared/Sfx';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

const MUSIC_VOLUME = 0.3;
const DAY_PIECES = ['mus.campo', 'mus.day', 'mus.nocturne'];
const FIRST_PIECE_DELAY = 12;
const MAX_PIECE_SECONDS = 90;

function isCalmDay(): boolean {
  return readWorld('Phase') === 'Day' && readWorld('Dusk') !== true;
}

function shuffled(list: string[]): string[] {
  const copy = [...list];
  for (let i = copy.size() - 1; i > 0; i--) {
    const j = math.random(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export class Music {
  // Piezas que faltan por sonar: no se repite ninguna hasta que suenen todas.
  private remainingPieces: string[] = [];

  constructor(private readonly group: SoundGroup) {}

  start() {
    task.spawn(() => this.playDayPiecesForever());

    // Al atardecer, la Gnossienne; se apaga sola cuando llega la noche
    onWorldChanged('Dusk', (isDusk) => {
      if (isDusk === true) {
        task.spawn(() =>
          Sfx.piece('mus.gnossienne', MUSIC_VOLUME + 0.05, () => readWorld('Dusk') === true, this.group),
        );
      }
    });
  }

  // Una pieza, un silencio largo, otra.
  private playDayPiecesForever() {
    task.wait(FIRST_PIECE_DELAY);
    for (;;) {
      if (!isCalmDay()) {
        task.wait(2);
        continue;
      }
      if (this.remainingPieces.size() === 0) {
        this.remainingPieces = shuffled(DAY_PIECES);
      }
      const pieceName = this.remainingPieces.pop()!;
      const played = Sfx.piece(pieceName, MUSIC_VOLUME, isCalmDay, this.group, MAX_PIECE_SECONDS);
      task.wait(played ? math.random(40, 100) : 15);
    }
  }
}
