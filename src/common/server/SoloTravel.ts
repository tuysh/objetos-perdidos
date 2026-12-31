// Un traslado por persona. TeleportAsync puede devolver el control antes de que se
// desconecte el jugador o llegue TeleportInitFailed.
import { Players, TeleportService } from '@rbxts/services';

const DEPARTURE_LIMIT = 30; // (no está en el anexo) segundos sin salida ni aviso de Roblox.

export class SoloTravel {
  private readonly pending = new Map<Player, object>();

  constructor(
    private readonly destination: number,
    private readonly failed: (player: Player, problem: unknown) => void,
  ) {}

  start() {
    TeleportService.TeleportInitFailed.Connect((player, _result, problem, placeId) => {
      const ticket = this.pending.get(player);
      if (ticket && placeId === this.destination) this.fail(player, ticket, problem);
    });
    Players.PlayerRemoving.Connect((player) => this.pending.delete(player));
  }

  has(player: Player) {
    return this.pending.has(player);
  }

  send(player: Player, options?: TeleportOptions) {
    if (this.has(player) || player.Parent !== Players) return;
    const ticket = {};
    this.pending.set(player, ticket);
    const [ok, problem] = pcall(() => TeleportService.TeleportAsync(this.destination, [player], options));
    if (!ok) {
      this.fail(player, ticket, problem);
    } else {
      task.delay(DEPARTURE_LIMIT, () => this.fail(player, ticket, 'Tiempo de salida agotado'));
    }
  }

  private fail(player: Player, ticket: object, problem: unknown) {
    if (this.pending.get(player) !== ticket) return;
    this.pending.delete(player);
    if (player.Parent === Players) this.failed(player, problem);
  }
}
