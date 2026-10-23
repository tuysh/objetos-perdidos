// Lugar verde (docs/diseno-loop.md, 6.1): un parche de pasto demasiado verde. Cavar ahí toma
// EVENT.LugarVerde.hits golpes y se oye una respiración bajo la tierra. El primer hoyo: con 1+ días
// sin objeto perdido, uno seguro; si no, un raro (los siguientes, un común). Fragmento
// "pasto_verde", Verdad +5. Petición "NoGreen" del visitante (npcs/Visitor): no cavar aquí ese día.
import { Players, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import type { Connection } from 'common/shared/Signal';
import { Digging } from 'game/server/economy/Digging';
import { Visitor } from 'game/server/npcs/Visitor';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as EventProps from 'game/shared/appearances/EventProps';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { flatDistance } from './CardKit';
import type { DeckEvent, EventContext } from './DeckEvent';

const RADIUS = 7;
const SPECIAL_KEY = 'verde'; // el lugar especial en Digging
const FIELD_MARGIN = 40; // studs desde el borde del mapa
const REFUGE_CLEARANCE = 80;
const TRUTH_FIRST_HOLE = 5;

// Centro del parche al azar (Y = 0), lejos del refugio.
function pickCenter(rng: Random): Vector3 {
  const half = Config.MAP_SIZE / 2 - FIELD_MARGIN;
  while (true) {
    const center = new Vector3(
      rng.NextInteger(-half, half),
      0,
      rng.NextInteger(-half, half),
    );
    if (center.sub(Config.REFUGE_CENTER).Magnitude > REFUGE_CLEARANCE) {
      return center;
    }
  }
}

// El parche, con un punto invisible encima que sale en el mapa y respira.
function buildPatch(center: Vector3): Model {
  const model = new Instance('Model');
  model.Name = 'LugarVerde';
  EventProps.greenPatch(center, RADIUS, model, TerrainGen.groundAt);
  model.Parent = Workspace;
  const anchor = new Instance('Part');
  anchor.Anchored = true;
  anchor.CanCollide = false;
  anchor.Transparency = 1;
  anchor.Position = new Vector3(
    center.X,
    TerrainGen.groundAt(center.X, center.Z) + 1,
    center.Z,
  );
  anchor.Parent = model;
  MapIcons.add(anchor, 'green');
  Sfx.loop('son.breath', anchor, {
    volume: 0.7,
    speed: 0.7,
    minDistance: 6,
    maxDistance: 45,
  });
  return model;
}

class GreenPatchCard implements DeckEvent {
  private model?: Model;
  private center = Vector3.zero;
  private digConnection?: Connection;
  private readonly diggers = new Set<Player>(); // cavaron aquí hoy: no cumplen la petición NoGreen
  private firstHoleDone = false;

  start(context: EventContext) {
    this.center = pickCenter(context.rng);
    this.model = buildPatch(this.center);
    this.diggers.clear();
    this.firstHoleDone = false;
    Digging.addSpecial(
      SPECIAL_KEY,
      this.center,
      RADIUS,
      Config.EVENT.LugarVerde.hits,
      (player, at) => {
        return this.onHoleDone(player, at);
      },
    );
    this.digConnection = Digging.dug.connect((player, at, hits) => {
      return this.onDig(player, at, hits);
    });
  }

  // Al atardecer: quien tenía la petición NoGreen y no cavó aquí, la cumplió.
  dusk() {
    for (const player of Players.GetPlayers()) {
      if (Visitor.pending(player) === 'NoGreen' && !this.diggers.has(player)) {
        Visitor.fulfill(player, 'NoGreen');
      }
    }
  }

  stop() {
    Digging.removeSpecial(SPECIAL_KEY);
    this.digConnection?.disconnect();
    this.digConnection = undefined;
    this.model?.Destroy();
    this.model = undefined;
  }

  private onDig(player: Player, at: Vector3, hits: number) {
    if (flatDistance(at, this.center) > RADIUS) {
      return;
    }
    this.diggers.add(player);
    if (hits === 1) {
      Remotes.Notify.fireClient(player, EventCopy.lines.verdeDig);
      Remotes.Notify.fireClient(player, EventCopy.lines.verdeBreath);
    }
  }

  private onHoleDone(player: Player, at: Vector3) {
    if (this.firstHoleDone) {
      Digging.giveItem(player, 'common', at);
      return;
    }
    this.firstHoleDone = true;
    const gotLost =
      Run.pityDays() >= 1 &&
      Digging.grantLost(player, at, 'verde') !== undefined;
    if (!gotLost) {
      Digging.giveItem(player, 'rare', at);
    }
    Run.fragment('pasto_verde');
    Run.addMeter(TRUTH_FIRST_HOLE);
  }
}

export const LugarVerdeEvent = new GreenPatchCard();
