// El visitante de la manta (evento de noche "Visitante", docs/diseno-loop.md 6.1 y 10).
//   "¿No la oyes?" Sí/No: decir que sí suma al contador "le creíste" (se guarda entre partidas,
//   Collection counter "visitorBelieved") y esa noche el hijo va EVENT.Visitante.sonSlow más lento.
//   Con VISITOR_BELIEVE_TO_UNLOCK sí, da el fragmento "manta" y empieza a pedir cosas.
//   Peticiones: cada una cuenta una vez para siempre (Collection set "requests"). Con
//   VISITOR_REQUESTS_NEEDED cumplidas, la siguiente Noche Roja con el visitante presente es el Final 3.
// Cómo se cumple cada petición (ventana = el día o la noche siguiente a pedirla):
//   NoDeliver  no entregar nada a Sol en todo el día   NoNote   no leer la nota ese día
//   NoSniff    no usar F (olfato de Eco) ese día       LightsOff dejar las Luces apagadas toda la noche
//   NoGreen    el siguiente día de Lugar verde, no cavar ahí
//   HangUp     colgar la Llamada de las 3:17           LastCandle darle tu última Vela (diálogo)
import { Players } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { Companion } from 'game/server/creatures/Companion';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Consumables } from 'game/server/economy/Consumables';
import { Endings } from 'game/server/run/Endings';
import { Run } from 'game/server/run/Run';
import { World } from 'game/server/world/World';
import * as VisitorLook from 'game/shared/appearances/Visitor';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { NpcDialogues, type VisitorRequest } from 'game/shared/story/NpcDialogues';
import { readPlayer } from 'game/shared/WorldState';
import { Dialogue } from './Dialogue';
import { ground, nameTag, npcFolder, sound, talkPrompt } from './NpcKit';

const ID = 'Visitante';
const COPY = NpcDialogues.visitor;
const OPTIONS = COPY.options;
const FINAL3_CHECK_DELAY = 8;

interface PendingRequest {
  id: string;
  line: string;
  stage: 'wait' | 'open';
  broke: boolean;
}

function believedCount(player: Player): number {
  return Collection.counter(player, 'visitorBelieved');
}

function hasUnlockedRequests(player: Player): boolean {
  return believedCount(player) >= Config.VISITOR_BELIEVE_TO_UNLOCK;
}

// Siguiente petición sin cumplir de este jugador (o undefined si ya cumplió todas).
function nextUnfulfilledRequest(player: Player): VisitorRequest | undefined {
  for (const req of COPY.requests) {
    if (!Collection.has(player, 'requests', req.id)) {
      return req;
    }
  }
  return undefined;
}

function buildVisitorModel(pose: CFrame): { model: Model; body: BasePart } {
  const visitor = VisitorLook.build(ID, pose);
  visitor.model.Parent = npcFolder;
  return visitor;
}

class BlanketVisitor {
  private currentModel?: Model;
  private readonly answeredTonight = new Set<Player>();
  private readonly pendingByPlayer = new Map<Player, PendingRequest>();

  start() {
    Dialogue.define(ID, {
      speaker: COPY.speaker,
      talk: (player) => this.talk(player),
      choose: (player, option) => this.choose(player, option),
      position: () => this.currentModel?.GetPivot().Position,
    });

    // Ventanas de las peticiones: abren al día/noche siguiente y se cumplen al cerrarse sin romperse.
    DayNight.dayStarted.connect(() => {
      for (const [player, req] of this.pendingByPlayer) {
        if (req.id === 'LightsOff' && req.stage === 'open') {
          if (!req.broke && World.has('Luces')) {
            this.fulfill(player, req.id);
          } else {
            req.stage = 'wait';
            req.broke = false;
          }
        } else if (
          req.stage === 'wait' &&
          (req.id === 'NoDeliver' || req.id === 'NoNote' || req.id === 'NoSniff')
        ) {
          req.stage = 'open';
          req.broke = false;
        }
      }
    });

    DayNight.duskStarted.connect(() => {
      for (const [player, req] of this.pendingByPlayer) {
        if (req.stage === 'open' && (req.id === 'NoDeliver' || req.id === 'NoNote' || req.id === 'NoSniff')) {
          if (req.broke) {
            req.stage = 'wait';
            req.broke = false;
          } else {
            this.fulfill(player, req.id);
          }
        }
      }
    });

    DayNight.nightStarted.connect(() => {
      for (const [, req] of this.pendingByPlayer) {
        if (req.id === 'LightsOff' && req.stage === 'wait') {
          req.stage = 'open';
          req.broke = World.lightsOn();
        }
      }
    });

    World.changed.connect(() => {
      if (World.lightsOn()) {
        for (const [player] of this.pendingByPlayer) {
          this.broke(player, 'LightsOff');
        }
      }
    });

    World.delivered.connect((player) => {
      this.broke(player, 'NoDeliver');
    });

    World.noteRead.connect((player) => {
      this.broke(player, 'NoNote');
    });

    Companion.sniffed.connect((player) => {
      this.broke(player, 'NoSniff');
    });

    Players.PlayerRemoving.Connect((player) => {
      this.answeredTonight.delete(player);
      this.pendingByPlayer.delete(player);
    });
  }

  // Una petición cumplida cuenta para todos los presentes (docs/diseno-loop.md, sección 12).
  fulfill(player: Player, requestId: string) {
    const req = this.pendingByPlayer.get(player);
    if (!req || req.id !== requestId) {
      return;
    }

    for (const other of Players.GetPlayers()) {
      Collection.completeRequest(other, requestId);
      if (this.pendingByPlayer.get(other)?.id === requestId) {
        this.pendingByPlayer.delete(other);
      }
      Remotes.Notify.fireClient(other, COPY.requestDone);
    }
  }

  // Algo rompió la petición en curso (entregó, leyó la nota, usó F, prendió las luces, cavó ahí).
  broke(player: Player, requestId: string) {
    const req = this.pendingByPlayer.get(player);
    if (req && req.id === requestId && req.stage === 'open') {
      req.broke = true;
    }
  }

  pending(player: Player): string | undefined {
    return this.pendingByPlayer.get(player)?.id;
  }

  present(): boolean {
    return this.currentModel !== undefined;
  }

  model(): Model | undefined {
    return this.currentModel;
  }

  spawn() {
    if (this.currentModel) {
      return;
    }
    this.answeredTonight.clear();

    const center = Config.REFUGE_CENTER;
    const pos = new Vector3(center.X + 11, 0, center.Z + 9); // junto a la mesa de Sol
    const y = ground(pos.X, pos.Z) + 0.4;
    const cf = CFrame.lookAt(new Vector3(pos.X, y, pos.Z), new Vector3(center.X, y, center.Z));

    const { model, body } = buildVisitorModel(cf);
    nameTag(body, COPY.speaker, Color3.fromRGB(190, 190, 210));
    this.currentModel = model;
    talkPrompt(model, ID);

    const cry = sound(body, 'cry.sob', 0.35, true, undefined, 45);
    cry.Play();

    // A veces un sollozo más fuerte.
    task.spawn(() => {
      while (this.currentModel === model && model.Parent) {
        task.wait(math.random(8, 18));
        if (this.currentModel !== model) {
          break;
        }
        cry.Volume = 0.8;
        cry.PlaybackSpeed *= 0.92;
        task.wait(2.5);
        cry.Volume = 0.25;
        cry.PlaybackSpeed /= 0.92;
      }
    });

    // Final 3: con todo cumplido, la siguiente Noche Roja con el visitante presente.
    task.delay(FINAL3_CHECK_DELAY, () => {
      if (this.currentModel !== model || !Nights.has('Roja')) {
        return;
      }
      for (const player of Players.GetPlayers()) {
        if (
          hasUnlockedRequests(player) &&
          Collection.count(player, 'requests') >= Config.VISITOR_REQUESTS_NEEDED
        ) {
          Endings.final3(player, model);
          return;
        }
      }
    });
  }

  despawn() {
    Dialogue.closeFor(ID);
    this.currentModel?.Destroy();
    this.currentModel = undefined;
  }

  private talk(player: Player) {
    if (!this.currentModel) {
      return;
    }
    const extraLine = COPY.extra[math.random(0, COPY.extra.size() - 1)];
    const lines: string[] = [COPY.open[0], COPY.open[1], extraLine];
    const options = this.answeredTonight.has(player) ? [...OPTIONS.bye] : [...OPTIONS.open];

    if (hasUnlockedRequests(player)) {
      if (!this.pendingByPlayer.has(player)) {
        const nextReq = nextUnfulfilledRequest(player);
        if (nextReq) {
          this.pendingByPlayer.set(player, {
            id: nextReq.id,
            line: nextReq.line,
            stage: 'wait',
            broke: false,
          });
        }
      }
      const pendingReq = this.pendingByPlayer.get(player);
      if (pendingReq) {
        lines.push(pendingReq.line);
        if (pendingReq.id === 'LastCandle' && (readPlayer(player, 'Item_Vela') ?? 0) >= 1) {
          options.unshift(OPTIONS.candle);
        }
      }
    }

    Dialogue.send(player, ID, lines, options);
  }

  private choose(player: Player, option: string) {
    if (option === 'yes' && !this.answeredTonight.has(player)) {
      this.answeredTonight.add(player);
      Run.nightFlags.sonSlow = Config.EVENT.Visitante.sonSlow;

      const before = believedCount(player);
      Collection.addCounter(player, 'visitorBelieved', 1);
      const lines = [...COPY.yes];
      if (before + 1 === Config.VISITOR_BELIEVE_TO_UNLOCK) {
        for (const line of COPY.unlocked) {
          lines.push(line);
        }
        Run.fragment('manta');
      }
      Dialogue.send(player, ID, lines, OPTIONS.bye);
    } else if (option === 'no' && !this.answeredTonight.has(player)) {
      this.answeredTonight.add(player);
      Dialogue.send(player, ID, COPY.no, OPTIONS.bye);
    } else if (option === 'why') {
      const options = this.answeredTonight.has(player) ? OPTIONS.bye : OPTIONS.open;
      Dialogue.send(player, ID, COPY.why, options);
    } else if (option === 'candle') {
      if (Consumables.take(player, 'Vela')) {
        if ((readPlayer(player, 'Item_Vela') ?? 0) === 0) {
          this.fulfill(player, 'LastCandle');
          Remotes.Notify.fireClient(player, NpcDialogues.notifies.candleGone);
        }
        Dialogue.send(player, ID, COPY.candleThanks, OPTIONS.bye);
      } else {
        Dialogue.close(player);
      }
    } else {
      Dialogue.close(player);
    }
  }
}

export const Visitor = new BlanketVisitor();
