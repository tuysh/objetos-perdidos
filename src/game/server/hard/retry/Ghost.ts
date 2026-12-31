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

// Solo se conserva como números la noche en curso. Las terminadas se comprimen una vez y
// cuentan contra el mismo límite de bytes que la copia del DataStore, incluso sin batir la marca.
class Trail {
  private night = 0;
  private readonly points: number[] = [];
  private readonly finished: { night: number; text: string }[] = [];
  private bytes = 0;

  sample(night: number, position: Vector3) {
    if (night !== this.night) {
      this.seal();
      this.night = night;
    }
    this.points.push(this.quant(position.X), this.quant(position.Z));
  }

  file(survived: number): string | undefined {
    if (this.night <= survived) this.seal();
    const pieces: string[] = [];
    for (const piece of this.finished) {
      if (piece.night <= survived) pieces.push(piece.text);
    }
    return pieces.isEmpty() ? undefined : pieces.join('|');
  }

  private quant(value: number): number {
    return math.clamp(math.floor(value / H.GHOST_QUANT_STUDS), -32768, 32767);
  }

  private seal() {
    if (this.points.isEmpty()) return;
    const text = `${this.night}:${this.points.join(',')}`;
    this.points.clear();
    if (text.size() > H.GHOST_MAX_BYTES) return;
    this.finished.push({ night: this.night, text });
    this.bytes += text.size() + 1;
    // Se cuenta el separador de cada noche excepto el último.
    while (this.bytes - 1 > H.GHOST_MAX_BYTES && !this.finished.isEmpty()) {
      this.bytes -= this.finished[0].text.size() + 1;
      this.finished.remove(0);
    }
  }
}

class GhostSystem {
  private started = false;
  private readonly samples = new Map<Player, Trail>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    DayNight.nightStarted.connect(() => this.sendAll());
    DayNight.dayStarted.connect(() => this.sendAll());
    Collection.loaded.connect((player) => this.send(player));
    Remotes.GhostSetting.onServer((player, off) => this.onSetting(player, off));
    Players.PlayerRemoving.Connect((player) => this.samples.delete(player));
    Run.restarted.connect(() => {
      this.samples.clear();
      this.sendAll(true);
    });
    for (const player of Players.GetPlayers()) {
      if (Collection.isLoaded(player)) this.send(player);
    }
    task.spawn(() => this.loop());
  }

  // El amanecer ya escribió el nuevo récord. La pantalla final se ejecuta antes de escribirlo.
  saveIfBest(player: Player, survived: number, previousBest = Collection.records(player, 'hard').best) {
    if (survived <= previousBest) return;
    const file = this.samples.get(player)?.file(survived);
    if (file !== undefined) Collection.setGhost(player, file, survived);
  }

  private onSetting(player: Player, off: unknown) {
    if (!Run.isHard() || !typeIs(off, 'boolean') || !Collection.isLoaded(player)) return;
    if (Collection.ghost(player).off === off) return;
    Collection.setGhostOff(player, off);
    this.send(player);
  }

  private sendAll(reset = false) {
    for (const player of Players.GetPlayers()) this.send(player, reset);
  }

  private send(player: Player, reset = false) {
    const saved = Collection.ghost(player);
    // Cero significa desactivado. Una lista vacía lo borra de la escena sin apagar la preferencia.
    const night = saved.off ? 0 : math.max(1, DayNight.getDay());
    const visible =
      night > 0 &&
      !reset &&
      DayNight.getPhase() === 'Night' &&
      saved.nights === Collection.records(player, 'hard').best;
    Remotes.GhostRoute.fireClient(player, night, visible ? this.read(saved.route, night) : []);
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
      let trail = this.samples.get(player);
      if (!trail) {
        trail = new Trail();
        this.samples.set(player, trail);
      }
      trail.sample(night, root.Position);
    }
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
        if (value === undefined || value !== math.floor(value) || value < -32768 || value > 32767) return [];
        out.push(value);
      }
      return out.size() % 2 === 0 ? out : [];
    }
    return [];
  }
}

export const Ghost = new GhostSystem();
