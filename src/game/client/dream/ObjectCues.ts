// La fuente aparece y se retira con el objeto, incluso si lo recoge otra persona.
import { Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import type { Score } from './Score';
import type { SoundHints } from './SoundHints';

const CUES = {
  Reloj: ['heartbeat', 0.47, 0.99],
  Diario: ['door.open', 0.27, 1.23],
  Medalla: ['ui.page', 0.26, 0.83],
  Caja: ['shop.bell', 0.14, 0.45],
} as const;

type Item = keyof typeof CUES;
function isSource(name: string): name is Item {
  return CUES[name as Item] !== undefined;
}

export class ObjectCues {
  private source?: BasePart;
  private heard = false;
  private at = 0;
  constructor(
    private readonly score: Score,
    private readonly hints: SoundHints,
  ) {}

  clear() {
    this.source = undefined;
  }

  notice(part: BasePart) {
    if (isSource(part.Name) && part.GetAttribute('LostItem') === part.Name) {
      this.source = part;
      this.heard = false;
      this.at = os.clock() + 1.02;
    }
  }

  listen(now: number, pos: Vector3) {
    const p = this.source;
    if (!p || now < this.at || !p.IsDescendantOf(Workspace) || !isSource(p.Name)) {
      return;
    }
    const distance = p.Position.sub(pos).Magnitude;
    if (distance > 33) {
      this.heard = false;
    }
    if (distance >= 26 || this.heard) {
      return;
    }
    this.heard = true;
    const [name, volume, speed] = CUES[p.Name];
    this.hints.show(p, p.Name);
    this.score.focus(1.86);
    Sfx.at(p, name, { volume, speed, minDistance: 15, maxDistance: 52, looped: false });
    if (p.Name === 'Reloj') {
      // Los clics de cuerda permiten reconocer los dos latidos en altavoces pequeños.
      const tick = (rate: number) => {
        if (this.source === p && p.IsDescendantOf(Workspace)) {
          Sfx.at(p, 'ui.tick', { volume: 0.15, speed: rate, minDistance: 15, maxDistance: 52 });
        }
      };
      tick(0.62);
      task.delay(1 / speed, () => tick(0.47));
    }
  }
}
