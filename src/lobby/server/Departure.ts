// Una confirmación reserva un servidor solo para quien la envía. Dos personas
// junto a la misma cama pueden salir a la vez y elegir destinos distintos.
import { Players, RunService, TeleportService } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { MODIFIERS, modifierById } from 'common/shared/Catalog';
import { type Destination, isDestination, tripFor } from 'common/shared/GameMode';
import { Places } from 'common/shared/Places';
import { BED_REACH } from 'lobby/shared/Config';
import { Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';
import { Room } from './Room';

function atBed(player: Player) {
  const root = player.Character?.FindFirstChild('HumanoidRootPart');
  const humanoid = player.Character?.FindFirstChildOfClass('Humanoid');
  return (
    player.Parent === Players &&
    humanoid !== undefined &&
    humanoid.Health > 0 &&
    root?.IsA('BasePart') &&
    root.Position.sub(Room.bed.CFrame.Position).Magnitude <= BED_REACH
  );
}

function allowedMods(player: Player, mode: Destination, request: unknown[]) {
  const mods: string[] = [];
  if (mode === 'dream') {
    return mods;
  }
  for (let i = 0; i < math.min(request.size(), MODIFIERS.size()); i++) {
    const id = request[i];
    if (!typeIs(id, 'string') || mods.includes(id)) {
      continue;
    }
    const modifier = modifierById.get(id);
    if (!modifier?.modes.includes(mode)) {
      continue;
    }
    if (mode === 'hard' || Collection.has(player, 'achievements', modifier.unlockedBy)) {
      mods.push(id);
    }
  }
  return mods;
}

class SoloDeparture {
  private readonly departing = new Set<Player>();

  start() {
    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = Story.action;
    prompt.ObjectText = Story.solo;
    prompt.MaxActivationDistance = BED_REACH;
    prompt.KeyboardKeyCode = Enum.KeyCode.E;
    prompt.RequiresLineOfSight = false;
    prompt.Triggered.Connect((player) => {
      if (!this.departing.has(player) && atBed(player)) {
        Remotes.OpenTicket.fireClient(player);
      }
    });
    prompt.Parent = Room.bed;

    Remotes.Depart.onServer((player, mode, mods) => {
      if (this.departing.has(player) || !isDestination(mode) || !typeIs(mods, 'table')) {
        return;
      }
      if (!atBed(player)) {
        Remotes.Notice.fireClient(player, Story.doorFar);
        return;
      }
      this.launch(player, mode, allowedMods(player, mode, mods as unknown[]));
    });
    TeleportService.TeleportInitFailed.Connect((player, _result, message, placeId) => {
      if (placeId === Places.GAME) {
        this.failed(player, message);
      }
    });
    Players.PlayerRemoving.Connect((player) => this.departing.delete(player));
  }

  private launch(player: Player, mode: Destination, mods: string[]) {
    if (RunService.IsStudio() || Places.GAME === 0) {
      Remotes.Notice.fireClient(player, RunService.IsStudio() ? Story.doorStudio : Story.doorNotConfigured);
      return;
    }
    this.departing.add(player);
    Remotes.Notice.fireClient(player, Story.doorOpening);
    const options = new Instance('TeleportOptions');
    options.ShouldReserveServer = true;
    options.SetTeleportData(tripFor(mode, 1, mods));
    const [ok, problem] = pcall(() => TeleportService.TeleportAsync(Places.GAME, [player], options));
    if (!ok) {
      this.failed(player, problem);
    }
  }

  private failed(player: Player, problem: unknown) {
    if (!this.departing.has(player)) {
      return;
    }
    this.departing.delete(player);
    warn('[Departure]', player.Name, problem);
    Remotes.Notice.fireClient(player, Story.doorFailed);
  }
}

export const Departure = new SoloDeparture();
