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
import * as LowPoly from 'common/shared/LowPoly';
import * as Rig from 'common/shared/Rig';
import { Companion } from 'game/server/creatures/Companion';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Consumables } from 'game/server/economy/Consumables';
import { Endings } from 'game/server/run/Endings';
import { Run } from 'game/server/run/Run';
import { World } from 'game/server/world/World';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import {
  NpcDialogues,
  type VisitorRequest,
} from 'game/shared/story/NpcDialogues';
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

function buildVisitorModel(cf: CFrame): {
  model: Model;
  body: BasePart;
} {
  // No usa NpcFigure: es alguien encogido bajo una manta. Esqueleto "npc" con estilo
  // "visitante": cada cliente lo hace sollozar (common/client/animation).
  const model = new Instance('Model');
  model.Name = ID;
  model.SetAttribute('Rig', 'npc');
  model.SetAttribute('Style', 'visitante');

  const blanketColor = Color3.fromRGB(104, 94, 110);
  const paleColor = Color3.fromRGB(214, 208, 204);
  const body = LowPoly.part(
    {
      Name: 'Manta',
      Transparency: 1,
      Parent: model,
    },
    {
      Size: new Vector3(2.6, 2.8, 2.4),
      CFrame: cf.mul(new CFrame(0, 1.4, 0)),
    },
  );
  model.PrimaryPart = body;

  const dress = (bone: BasePart, build: (look: Model) => void) => {
    const look = new Instance('Model');
    look.Name = `Look${bone.Name}`;
    look.Parent = model;
    build(look);
    Rig.dressBone(look, bone);
  };

  const mound = Rig.addBone(
    model,
    'Bulto',
    body,
    new CFrame(0, -1.2, 0),
    undefined,
    'Body',
  );
  dress(mound, (look) => {
    const fabric: LowPoly.PartProps = {
      Color: blanketColor,
      Material: Enum.Material.Fabric,
      Parent: look,
    };
    LowPoly.blob(
      cf.mul(new CFrame(0, 1.3, 0.1)),
      new Vector3(2.8, 2.7, 2.5),
      fabric,
      {
        jitter: 0.18,
        seed: 5,
      },
    );
    LowPoly.blob(
      cf.mul(new CFrame(0, 0.35, 0.2)),
      new Vector3(3.2, 0.8, 2.9),
      fabric,
      {
        jitter: 0.2,
        seed: 9,
      },
    );
  });

  const head = Rig.addBone(
    model,
    'Head',
    mound,
    new CFrame(0, 2.05, -0.45).mul(CFrame.Angles(math.rad(-25), 0, 0)),
    new Vector3(1.6, 1.6, 1.6),
    'Neck',
  );
  dress(head, (look) => {
    const fabric: LowPoly.PartProps = {
      Color: blanketColor,
      Material: Enum.Material.Fabric,
      Parent: look,
    };
    LowPoly.blob(
      head.CFrame.mul(new CFrame(0, 0.1, 0.15)),
      new Vector3(1.9, 1.75, 1.9),
      fabric,
      {
        jitter: 0.12,
        seed: 3,
      },
    ); // capucha
    const face = head.CFrame.mul(new CFrame(0, -0.05, -0.72));
    LowPoly.blob(
      face,
      new Vector3(0.75, 0.88, 0.3),
      {
        Color: paleColor,
        Parent: look,
      },
      {
        detail: 'octa',
      },
    );
    for (const side of [
      -1,
      1,
    ]) {
      LowPoly.part(
        {
          Color: Color3.fromRGB(40, 30, 40),
          Parent: look,
        },
        {
          Size: new Vector3(0.1, 0.06, 0.04),
          CFrame: face
            .mul(new CFrame(side * 0.15, 0.1, -0.15))
            .mul(CFrame.Angles(0, 0, math.rad(side * -18))),
        },
      );
      LowPoly.part(
        {
          Color: Color3.fromRGB(150, 170, 200),
          Material: Enum.Material.Glass,
          Parent: look,
        },
        {
          Size: new Vector3(0.04, 0.3, 0.03),
          CFrame: face.mul(new CFrame(side * 0.15, -0.1, -0.16)),
        },
      );
    }
  });

  for (const side of [
    -1,
    1,
  ]) {
    // Manos que aprietan la manta.
    const tag = side < 0 ? 'L' : 'R';
    const hand = Rig.addBone(
      model,
      `Mano${tag}`,
      mound,
      new CFrame(0.5 * side, 0.7, -1.25),
      undefined,
      `Shoulder${tag}`,
    );
    dress(hand, (look) => {
      LowPoly.blob(
        hand.CFrame,
        new Vector3(0.42, 0.5, 0.4),
        {
          Color: paleColor,
          Parent: look,
        },
        {
          detail: 'octa',
          jitter: 0.15,
          seed: side + 2,
        },
      );
    });
  }

  model.Parent = npcFolder;
  return {
    model,
    body,
  };
}

class BlanketVisitor {
  private currentModel?: Model;
  private readonly answeredTonight = new Set<Player>();
  private readonly pendingByPlayer = new Map<Player, PendingRequest>();

  start() {
    Dialogue.define(ID, {
      speaker: COPY.speaker,
      talk: (player) => {
        return this.talk(player);
      },
      choose: (player, option) => {
        return this.choose(player, option);
      },
      position: () => {
        return this.currentModel?.GetPivot().Position;
      },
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
          (req.id === 'NoDeliver' ||
            req.id === 'NoNote' ||
            req.id === 'NoSniff')
        ) {
          req.stage = 'open';
          req.broke = false;
        }
      }
    });

    DayNight.duskStarted.connect(() => {
      for (const [player, req] of this.pendingByPlayer) {
        if (
          req.stage === 'open' &&
          (req.id === 'NoDeliver' ||
            req.id === 'NoNote' ||
            req.id === 'NoSniff')
        ) {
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
    const cf = CFrame.lookAt(
      new Vector3(pos.X, y, pos.Z),
      new Vector3(center.X, y, center.Z),
    );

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
    const lines: string[] = [
      COPY.open[0],
      COPY.open[1],
      extraLine,
    ];
    const options = this.answeredTonight.has(player)
      ? [
          ...OPTIONS.bye,
        ]
      : [
          ...OPTIONS.open,
        ];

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
        if (
          pendingReq.id === 'LastCandle' &&
          (readPlayer(player, 'Item_Vela') ?? 0) >= 1
        ) {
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
      const lines = [
        ...COPY.yes,
      ];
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
      const options = this.answeredTonight.has(player)
        ? OPTIONS.bye
        : OPTIONS.open;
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
