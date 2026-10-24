// Fantasma de la mejor partida (docs/modo-dificil.md, secciones 11 y 14).
// Una muestra cada 2 s, cuantizada. Solo se guarda si esta partida supera el récord duro,
// y solo se manda de noche, al dueño, si no lo apagó.
import { Players } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { DayNight } from 'game/server/cycle/DayNight';
import { livingRoot } from 'game/server/economy/digging/Field';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';

const H = Config.HardMode;

class GhostSystem {
  private started = false;
  private readonly samples = new Map<Player, Map<number, number[]>>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    DayNight.nightStarted.connect(() => this.sendAll(DayNight.getDay()));
    Collection.loaded.connect((player) => {
      if (DayNight.getPhase() === 'Night') {
        this.send(player, DayNight.getDay());
      }
    });
    Remotes.GhostSetting.onServer((player, off) => this.onSetting(player, off));
    Players.PlayerRemoving.Connect((player) => this.samples.delete(player));
    Run.restarted.connect(() => this.samples.clear());
    task.spawn(() => this.loop());
  }

  // Antes de guardar el récord: si esta partida es la mejor, se queda su ruta.
  saveIfBest(player: Player, survived: number) {
    if (survived <= Collection.records(player, 'hard').best) {
      return;
    }
    const routes = this.samples.get(player);
    if (!routes) {
      return;
    }
    const file = this.encode(survived, routes);
    if (file !== undefined) {
      Collection.setGhost(player, file, survived);
    }
  }

  private onSetting(player: Player, off: unknown) {
    if (!Run.isHard() || !typeIs(off, 'boolean')) {
      return;
    }
    Collection.setGhostOff(player, off);
    if (off) {
      Remotes.GhostRoute.fireClient(player, 0, []);
      return;
    }
    this.send(player, DayNight.getDay());
  }

  private sendAll(night: number) {
    for (const player of Players.GetPlayers()) {
      this.send(player, night);
    }
  }

  private send(player: Player, night: number) {
    const saved = Collection.ghost(player);
    if (saved.off) {
      Remotes.GhostRoute.fireClient(player, 0, []);
      return;
    }
    Remotes.GhostRoute.fireClient(player, night, this.read(saved.route, night));
  }

  private loop() {
    while (true) {
      task.wait(H.GHOST_SAMPLE_SECONDS);
      if (Run.isHard() && DayNight.getPhase() === 'Night') {
        this.sample(DayNight.getDay());
      }
    }
  }

  private sample(night: number) {
    for (const player of Players.GetPlayers()) {
      const root = livingRoot(player);
      if (!root) {
        continue;
      }
      let nights = this.samples.get(player);
      if (!nights) {
        nights = new Map();
        this.samples.set(player, nights);
      }
      let route = nights.get(night);
      if (!route) {
        route = [];
        nights.set(night, route);
      }
      route.push(this.quant(root.Position.X));
      route.push(this.quant(root.Position.Z));
    }
  }

  private quant(value: number): number {
    return math.clamp(math.floor(value / H.GHOST_QUANT_STUDS), -32768, 32767);
  }

  // "noche:x,z,x,z|noche:x,z". La noche más vieja se cae si no cabe.
  private encode(survived: number, routes: Map<number, number[]>): string | undefined {
    const nights: number[] = [];
    for (const [night] of routes) {
      if (night <= survived) {
        nights.push(night);
      }
    }
    nights.sort((a, b) => a < b);
    const pieces: string[] = [];
    for (const night of nights) {
      const route = routes.get(night);
      if (route !== undefined && route.size() > 0) {
        pieces.push(`${night}:${route.join(',')}`);
      }
    }
    while (pieces.size() > 1 && pieces.join('|').size() > H.GHOST_MAX_BYTES) {
      pieces.remove(0);
    }
    if (pieces.size() === 0 || pieces.join('|').size() > H.GHOST_MAX_BYTES) {
      return undefined;
    }
    return pieces.join('|');
  }

  private read(raw: string | undefined, night: number): number[] {
    if (raw === undefined) {
      return [];
    }
    const prefix = `${night}:`;
    for (const piece of raw.split('|')) {
      if (piece.sub(1, prefix.size()) !== prefix) {
        continue;
      }
      const out: number[] = [];
      for (const token of piece.sub(prefix.size() + 1).split(',')) {
        const value = tonumber(token);
        if (value !== undefined) {
          out.push(value);
        }
      }
      return out;
    }
    return [];
  }
}

export const Ghost = new GhostSystem();
