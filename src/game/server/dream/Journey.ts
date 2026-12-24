// Todo el grupo conserva los hallazgos, incluso si se marcha quien los encontró.
// Las operaciones son síncronas. Dos interacciones simultáneas otorgan un solo hallazgo.
import { DREAM, VIGIL } from 'game/shared/Config';
import {
  type AlbumData,
  complete,
  DISCOVERY,
  developed,
  hasPhoto,
  type Marks,
  missingSignal,
  remaining,
  series,
} from 'game/shared/dream/Album';
import type { DreamMap, Exit, SceneId } from 'game/shared/dream/Map';

import { ticket } from 'game/shared/dream/Search';

export interface Change {
  line?: string;
  changed?: boolean;
}

export class Journey {
  readonly flags: Marks = {};
  readonly found: Marks = {};
  readonly delivered: AlbumData['delivered'] = {};
  private readonly credits: AlbumData['credits'] = {};
  private readonly collected: string[] = [];
  count = 0;
  private readonly crossed = new Set<number>();
  private first?: SceneId;
  private readonly clues = new Map<string, string>();
  private readonly needs = new Map<string, string>();

  constructor(
    readonly map: DreamMap,
    readonly stitch: number,
  ) {
    for (const [, [clue, item]] of pairs(DISCOVERY)) {
      this.clues.set(clue, item);
      this.needs.set(item, clue);
    }
  }

  // Una acción puede revelar la última foto y conceder una señal a la vez.
  // El servidor anota las dos antes de enviar el álbum a los demás.
  credit(name: string) {
    for (const id of this.collected) {
      this.credits[id] ??= name;
    }
    for (const [id] of pairs(this.flags)) {
      if (id === 'HallCorner' || id === 'PoolCorner' || id === 'Feather' || id === 'Petal' || series(id)) {
        this.credits[id] ??= name;
      }
    }
  }

  album(): AlbumData {
    const positions: AlbumData['positions'] = { Field: [1.5, 0] };
    const links = this.map.links.filter((_, i) => this.crossed.has(i + 1));
    this.map.rows.forEach((row, y) => {
      row.forEach((room, x) => {
        for (const [, step] of pairs(this.map.routes[room])) {
          if (step && this.crossed.has(step.id)) {
            positions[room] = [x + 1, y + 1];
            break;
          }
        }
      });
    });
    return {
      positions,
      links,
      count: this.count,
      flags: this.flags,
      found: this.found,
      credits: this.credits,
      delivered: this.delivered,
    };
  }

  visible(id: string): boolean {
    if (id.sub(1, 6) === 'Ticket') {
      return this.flags[id] === true && !this.flags.Shadow;
    }
    if (id === 'Letter') {
      return this.flags.Shadow === true;
    }
    if (id === 'Ninth') {
      return developed(this.flags);
    }
    if (id === 'Feather' || id === 'Petal') {
      return this.flags[id] === true;
    }
    for (const prefix of ['Proof', 'Negative', 'Evidence']) {
      if (id.sub(1, prefix.size()) === prefix) {
        return this.flags[`Print${id.sub(prefix.size() + 1)}`] === true;
      }
    }
    if (id === 'Latch') {
      return this.count < DREAM.total;
    }
    if (id === 'LastPath' || id === 'EnterHouse') {
      return this.count === DREAM.total;
    }
    if (id === 'ExtraPillow' || id === 'ExtraBed') {
      return this.delivered.Foto !== undefined;
    }
    if (id.sub(1, 6) === 'Trace_') {
      return this.delivered[id.sub(7)] !== undefined;
    }
    if (id === 'Lid') {
      return !this.flags.Skip;
    }
    if (id === 'OpenDesk') {
      return this.flags.Skip === true;
    }
    if (id === 'Llave') {
      return this.count === DREAM.total - 1 && complete(this.flags) && !this.found.Llave;
    }
    if (id === 'Sealed') {
      return !this.found.Llave;
    }
    if (id === 'Window') {
      return this.found.Llave === true;
    }
    const clue = this.needs.get(id);
    return clue !== undefined && this.flags[clue] === true && !this.found[id] && !this.flags[id];
  }

  // Cuando el papel se levanta, queda solo la acción de la esquina.
  available(id: string): boolean {
    if (id.sub(1, 4) === 'Case') {
      return !this.flags.Shadow && ticket(this.flags) !== undefined;
    }
    if (id === 'Shadow') {
      return !this.flags.Shadow;
    }
    if (id === 'Beacon') {
      return !this.flags.Lit;
    }
    if (id === 'Follow') {
      return !!this.flags.Lit && !this.flags.Beacon;
    }
    if (this.needs.has(id) || id === 'Ninth' || id === 'Llave' || id === 'Window' || id === 'EnterHouse') {
      return this.visible(id);
    }
    if (id === 'Chair' || id === 'Lift') {
      return !this.flags[id];
    }
    if (id.sub(1, 4) === 'Door') {
      return !this.flags.Lift;
    }
    if (id.sub(1, 4) === 'Rest') {
      return !this.flags.Swing;
    }
    const target = this.clues.get(id);
    return target === undefined || !(this.flags[target] || this.found[target]);
  }

  // Solo al confirmar la llegada. La foto no dibuja una ruta ficticia.
  arrive(origin: SceneId, step?: Exit): Change {
    if (origin === 'Bedroom') {
      if (!hasPhoto(this.flags) || this.found.Foto) {
        return {};
      }
      this.found.Foto = true;
      this.collected.push('Foto');
      return { line: 'Foto', changed: true };
    }
    if (!step) {
      return {};
    }
    const fresh = !this.crossed.has(step.id);
    this.crossed.add(step.id);
    if (step.id === this.stitch) {
      if (!this.first) {
        this.first = origin;
      } else if (this.first !== origin && !this.flags.Memory) {
        this.flags.Memory = true;
        return { line: 'Memory', changed: true };
      }
    }
    return { changed: fresh };
  }

  private offer(): Change {
    const before = this.count;
    for (const id of this.collected) {
      if (!this.delivered[id]) {
        this.count++;
        this.delivered[id] = this.count;
      }
    }
    const changed = before !== this.count;
    if (this.count === DREAM.total) {
      return { line: 'Path', changed };
    }
    if (this.count === DREAM.total - 1) {
      return { line: missingSignal(this.flags) ?? 'Under', changed };
    }
    if (!changed) {
      if (this.found.Foto) {
        return { line: 'More' };
      }
      return { line: hasPhoto(this.flags) ? 'Together' : 'Note' };
    }
    if (this.delivered.Foto && !this.flags.Pillow) {
      this.flags.Pillow = true;
      return { line: 'Pillow', changed };
    }
    return { line: 'Given', changed };
  }

  signal(id: 'Petal' | 'Feather'): Change {
    if (this.flags[id]) {
      return {};
    }
    this.flags[id] = true;
    return { line: id, changed: true };
  }

  private checkBag(id: string): Change {
    const number = ticket(this.flags);
    if (number === undefined) {
      return {};
    }
    if (id !== `Case${number}`) {
      return { line: `Mismatch${number}` };
    }
    this.flags.Shadow = true;
    return { line: 'Shadow', changed: true };
  }

  private beam(): Change {
    const line = this.flags.Surf ? 'Beacon' : 'Surf';
    this.flags[line] = true;
    return { line, changed: true };
  }

  act(id: string): Change {
    if (!this.available(id)) {
      return {};
    }
    if (id === 'Shadow') {
      const key = `Ticket${(this.map.seed % VIGIL.tags) + 1}`;
      const changed = !this.flags[key];
      this.flags[key] = true;
      return { line: key, changed };
    }
    if (id.sub(1, 4) === 'Case') {
      return this.checkBag(id);
    }
    if (id === 'Beacon') {
      this.flags.Lit = true;
      return { line: 'Lit', changed: true };
    }
    if (id === 'Follow') {
      return this.beam();
    }
    const sign = series(id);
    if (sign) {
      const changed = !this.flags[id];
      this.flags[id] = true;
      if (changed && remaining(this.flags, sign).isEmpty()) {
        const awarded = this.signal(sign).changed;
        if (developed(this.flags)) {
          return { line: 'Developed', changed };
        }
        if (awarded) {
          return { line: sign === 'Feather' ? 'Silver' : 'Gold', changed };
        }
      }
      return { line: id, changed };
    }
    if (id === 'Contact') {
      return { line: this.flags.Feather ? 'ContactDone' : 'Contact' };
    }
    if (id === 'Ninth') {
      return { line: id };
    }
    if (id === 'Table') {
      return this.offer();
    }
    if (id === 'Lock' || id === 'Eco' || id.sub(1, 4) === 'Rest' || id.sub(1, 4) === 'Door') {
      return { line: id };
    }
    if (this.clues.has(id)) {
      const changed = !this.flags[id];
      this.flags[id] = true;
      return { line: id, changed };
    }
    if (!this.visible(id)) {
      return {};
    }
    if (id === 'HallCorner' || id === 'PoolCorner') {
      this.flags[id] = true;
      return { line: hasPhoto(this.flags) ? 'Together' : id, changed: true };
    }
    if (this.needs.has(id) || id === 'Llave') {
      this.found[id] = true;
      this.collected.push(id);
      return { line: id, changed: true };
    }
    if (id === 'EnterHouse') {
      return { line: 'End' };
    }
    if (id === 'Window') {
      return { line: id };
    }
    return {};
  }
}
