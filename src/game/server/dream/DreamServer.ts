// Una sesión de capítulo por servidor reservado. No se reinicia el reloj de supervivencia aquí.
import { Players, RunService, TeleportService, Workspace } from '@rbxts/services';
import { Places } from 'common/shared/Places';
import type { Action, Stage } from 'game/shared/appearances/dream/Stage';
import { DREAM } from 'game/shared/Config';
import { hasPending } from 'game/shared/dream/Album';
import { generateMap, MAP_COUNT } from 'game/shared/dream/Map';
import { Remotes } from 'game/shared/Remotes';
import { prompt as promptText } from 'game/shared/story/Dream';
import { Journey } from './Journey';
import { inReach } from './Passages';
import { Travel } from './Travel';
import * as World from './World';

const update = Remotes.DreamUpdate;

class Chapter {
  private readonly people: Player[] = [];
  private readonly travel: Travel;
  private readonly nextSync = new Map<Player, number>();
  private readonly nextExit = new Map<Player, number>();

  constructor(
    private readonly run: Journey,
    private readonly rooms: World.Rooms,
  ) {
    this.travel = new Travel(rooms, run, (line, player) => this.changed(line, player));
  }

  start(folder: Folder) {
    this.travel.start();
    for (const [, room] of pairs(this.rooms)) {
      for (const [id, action] of pairs(room.actions)) {
        this.attach(room, id, action);
      }
    }
    World.refresh(this.rooms, this.run);
    folder.Parent = Workspace;
    Remotes.DreamIntent.onServer((player, op, value) => this.intent(player, op, value));
    TeleportService.TeleportInitFailed.Connect((player) => {
      if (this.travel.ending(player)) {
        update.fireClient(player, { kind: 'Line', id: 'Failed' });
      }
    });
    Players.PlayerRemoving.Connect((player) => this.leave(player));
    Players.PlayerAdded.Connect((player) => this.join(player));
    for (const player of Players.GetPlayers()) {
      this.join(player);
    }

    let elapsed = 0;
    RunService.Heartbeat.Connect((dt) => {
      elapsed += dt;
      if (elapsed >= DREAM.tick) {
        elapsed = 0;
        this.travel.tick((player, room, id) => this.interact(player, room, id));
      }
    });
  }

  private join(player: Player) {
    if (this.people.includes(player)) {
      return;
    }
    this.people.push(player);
    World.sleepers(this.rooms.Bedroom, this.people);
    task.spawn(() => this.travel.spawn(player));
  }

  private leave(player: Player) {
    this.travel.leave(player);
    this.nextSync.delete(player);
    this.nextExit.delete(player);
    const index = this.people.indexOf(player);
    if (index >= 0) {
      this.people.remove(index);
      World.sleepers(this.rooms.Bedroom, this.people);
    }
  }

  private changed(line: string | undefined, actor: Player) {
    this.run.credit(actor.Name);
    World.refresh(this.rooms, this.run);
    const tablePrompt = this.rooms.Field.actions.Table.prompt;
    if (tablePrompt) {
      tablePrompt.ActionText = promptText('Table', hasPending(this.run))[0];
    }
    // Todos ven el reflejo caminar y el haz moverse. La pista en primera persona
    // solo se lee donde se activó, sin borrar el billete de otro viajero.
    update.fireAll({ kind: 'Album', data: this.run.album(), cue: line });
    if (line) {
      update.fireClient(actor, { kind: 'Line', id: line });
    }
    const view = this.rooms.Bedroom.views.Bed;
    if (line === 'Memory' && view) {
      update.fireClient(actor, { kind: 'View', id: line, ...view });
    }
  }

  private attach(room: Stage, id: string, action: Action) {
    const [verb, name] = promptText(id);
    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = verb;
    prompt.ObjectText = name;
    prompt.MaxActivationDistance = action.radius;
    prompt.RequiresLineOfSight = false; // También bajo la mesa y tras el papel.
    prompt.KeyboardKeyCode = Enum.KeyCode.E;
    prompt.GamepadKeyCode = Enum.KeyCode.ButtonX;
    prompt.Parent = action.part;
    action.prompt = prompt;
    prompt.Triggered.Connect((player) => {
      const state = this.travel.ready(player);
      if (!state || state.room !== room.name || !prompt.Enabled) {
        return;
      }
      if (os.clock() < state.nextAction || !inReach(room, action, state.root.Position)) {
        return;
      }
      state.nextAction = os.clock() + DREAM.actionCooldown;
      this.interact(player, room, id);
    });
  }

  private interact(player: Player, room: Stage, id: string) {
    if (room.name === 'Park' && this.travel.play(player, id)) {
      return;
    }
    const { line, changed } = this.run.act(id);
    if (!line) {
      return;
    }
    if (line === 'End') {
      this.travel.finish(player);
      return;
    }
    if (changed) {
      this.changed(line, player);
    } else {
      update.fireClient(player, { kind: 'Line', id: line });
    }
    const view = room.views[id];
    if (view) {
      update.fireClient(player, { kind: 'View', id, ...view });
    }
  }

  private intent(player: Player, op: unknown, value: unknown) {
    if (!typeIs(op, 'string') || !this.people.includes(player)) {
      return;
    }
    if (op === 'Ready') {
      this.travel.confirm(player, value);
    } else if (op === 'Sync' && os.clock() >= (this.nextSync.get(player) ?? 0)) {
      this.nextSync.set(player, os.clock() + DREAM.syncCooldown);
      update.fireClient(player, { kind: 'Album', data: this.run.album() });
      update.fireClient(player, { kind: 'Company', data: this.travel.company() });
      const state = this.travel.ready(player);
      if (state) {
        update.fireClient(player, { kind: 'Here', room: state.room, pose: state.root.CFrame });
      }
    } else if (op === 'Negative') {
      this.travel.negative(player, value);
    } else if (op === 'Photo') {
      this.travel.move(player);
    } else if (op === 'Stay') {
      this.travel.stay(player);
    } else if (
      op === 'Lobby' &&
      this.travel.ending(player) &&
      os.clock() >= (this.nextExit.get(player) ?? 0)
    ) {
      this.nextExit.set(player, os.clock() + DREAM.exitCooldown);
      this.wake(player);
    }
  }

  private wake(player: Player) {
    if (RunService.IsStudio() || Places.LOBBY === 0) {
      update.fireClient(player, { kind: 'Line', id: 'Studio' });
      return;
    }
    const [ok] = pcall(() => TeleportService.TeleportAsync(Places.LOBBY, [player]));
    if (!ok && player.Parent === Players) {
      update.fireClient(player, { kind: 'Line', id: 'Failed' });
    }
  }
}

class DreamSystem {
  start(beds: number) {
    const rng = new Random();
    const map = generateMap(DREAM.mapId ?? rng.NextInteger(0, MAP_COUNT - 1));
    const stitch = map.stitches[rng.NextInteger(0, map.stitches.size() - 1)];
    const run = new Journey(map, stitch);
    const { rooms, folder } = World.build(run, beds, rng);
    World.host(rooms.Field);
    if (RunService.IsStudio()) {
      print(string.format('[Dream] Mapa %03d · Vigilia', map.seed));
    }
    new Chapter(run, rooms).start(folder);
  }
}

export const DreamServer = new DreamSystem();
