// Los Otros: figuras sin cara que deambulan de día (Config.OTHERS_COUNT) y te dicen una frase.
// También la fila de la Batida (evento "Batida": dejarlos cavar o llevarlos lejos) y, con la
// pala del cobertizo (evento "Pala"), se detienen a mirarte cada vez que cavas.
import { Players, RunService } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { DayNight } from 'game/server/cycle/DayNight';
import { Digging } from 'game/server/economy/Digging';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { NpcDialogues } from 'game/shared/story/NpcDialogues';
import { Dialogue } from './Dialogue';
import { figure, flat, flatDist, getRoot, ground, nameTag, npcFolder, talkPrompt } from './NpcKit';

const BATIDA_ID = 'Batida';
const TRUTH_BATIDA_LET = 10;
const VICTIM_BATIDA_DISTRACT = 10;

interface WalkerState {
  model: Model;
  base: CFrame;
  target: Vector3;
  pauseUntil: number;
  speed: number;
  height: number;
  faceTo?: Vector3;
}

interface BatidaMember {
  model: Model;
  base: CFrame;
  pauseUntil: number;
  height: number;
  faceTo?: Vector3;
}

interface BatidaLine {
  members: BatidaMember[];
  dir: Vector3;
  answered: Set<Player>;
  done: boolean;
  leaving: boolean;
}

function randomFieldPoint(): Vector3 {
  const half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN;
  while (true) {
    const point = new Vector3(math.random(-half, half), 0, math.random(-half, half));
    if (point.Magnitude > Config.REFUGE_RADIUS + 15) {
      return point;
    }
  }
}

function buildOtherFigure(
  id: string,
  position: Vector3,
  scaleBonus = 0,
): {
  model: Model;
  base: CFrame;
  height: number;
} {
  const grey = math.random(205, 235);
  const groundY = ground(position.X, position.Z);
  const feet = new CFrame(position.X, groundY, position.Z);
  const { model, head } = figure(
    id,
    feet,
    {
      scale: 0.9 + math.random() * 0.35 + scaleBonus,
      skin: Color3.fromRGB(grey, grey - 5, grey - 10),
      cloth: Color3.fromHSV(math.random(), 0.12, 0.55 + math.random() * 0.3),
      pants: Color3.fromRGB(grey - 120, grey - 120, grey - 115),
      faceless: true,
      arms: 1.15, // un poco más largos de lo normal
    },
    'otro',
  );
  nameTag(head, NpcDialogues.others.speaker, Color3.fromRGB(200, 200, 200));
  const base = model.GetPivot();
  return {
    model,
    base,
    height: base.Position.Y - groundY,
  };
}

class OthersNpcs {
  private readonly walkers: WalkerState[] = [];
  private batida?: BatidaLine;

  start() {
    DayNight.dayStarted.connect(() => this.spawnDaily());
    DayNight.nightStarted.connect(() => {
      this.despawnDaily();
      this.stopBatida();
    });
    if (DayNight.getPhase() === 'Day') {
      task.defer(() => this.spawnDaily());
    }
    RunService.Heartbeat.Connect((dt) => this.tick(math.min(dt, 0.1)));
  }

  spawnDaily() {
    const copy = NpcDialogues.others;
    for (let i = 1; i <= Config.OTHERS_COUNT; i++) {
      const id = `Otro${i}`;
      if (npcFolder.FindFirstChild(id)) {
        continue;
      }

      const point = randomFieldPoint();
      const { model, base, height } = buildOtherFigure(id, point);
      const walker: WalkerState = {
        model,
        base,
        target: randomFieldPoint(),
        pauseUntil: 0,
        speed: 3 + math.random() * 2,
        height,
      };

      Dialogue.define(id, {
        speaker: copy.speaker,
        talk: (player) => {
          const root = getRoot(player);
          if (root) {
            walker.pauseUntil = os.clock() + 8;
            walker.faceTo = root.Position;
          }
          const line = copy.lines[math.random(0, copy.lines.size() - 1)];
          Dialogue.send(player, id, [line], copy.bye);
        },
        choose: (player) => {
          Dialogue.close(player);
        },
        position: () => walker.base.Position,
      });

      this.walkers.push(walker);
      talkPrompt(model, id);
    }
  }

  despawnDaily() {
    for (const walker of this.walkers) {
      Dialogue.undefine(walker.model.Name);
      walker.model.Destroy();
    }
    this.walkers.clear();
  }

  // La pala del cobertizo: los que te ven se detienen a mirarte.
  stareAt(player: Player, position: Vector3) {
    for (const walker of this.walkers) {
      if (flatDist(walker.base.Position, position) < 90) {
        walker.faceTo = position;
        walker.pauseUntil = os.clock() + 6;
      }
    }
    if (this.batida) {
      for (const member of this.batida.members) {
        member.faceTo = position;
        member.pauseUntil = os.clock() + 6;
      }
    }
    if (math.random() < 0.2) {
      const lines = NpcDialogues.others.shovelStare;
      Remotes.Notify.fireClient(player, lines[math.random(0, lines.size() - 1)]);
    }
  }

  // Una fila de Los Otros barre el campo de lado a lado.
  startBatida() {
    if (this.batida) {
      return;
    }
    const cfg = Config.EVENT.Batida;
    const half = Config.MAP_SIZE / 2 - 40;
    const angle = math.random() * math.pi * 2;
    const dir = new Vector3(math.cos(angle), 0, math.sin(angle));
    const side = new Vector3(-dir.Z, 0, dir.X);
    const startPos = dir.mul(-half);

    const line: BatidaLine = {
      members: [],
      dir,
      answered: new Set<Player>(),
      done: false,
      leaving: false,
    };
    this.batida = line;

    for (let i = 1; i <= cfg.count; i++) {
      const pos = startPos.add(side.mul((i - (cfg.count + 1) / 2) * 7));
      const id = `Batida${i}`;
      const { model, base, height } = buildOtherFigure(id, pos, 0.1);
      line.members.push({
        model,
        base,
        pauseUntil: 0,
        height,
      });
      talkPrompt(model, BATIDA_ID);
    }

    Dialogue.define(BATIDA_ID, {
      speaker: NpcDialogues.batida.speaker,
      talk: (player) => {
        if (this.batida && !this.batida.answered.has(player) && !this.batida.done) {
          Dialogue.send(player, BATIDA_ID, NpcDialogues.batida.ask, NpcDialogues.batida.options);
        } else {
          Dialogue.send(player, BATIDA_ID, NpcDialogues.batida.done, NpcDialogues.others.bye);
        }
      },
      choose: (player, option) => this.chooseBatida(player, option),
      position: () => this.batida?.members[0]?.base.Position,
    });
  }

  stopBatida() {
    if (!this.batida) {
      return;
    }
    for (const member of this.batida.members) {
      member.model.Destroy();
    }
    this.batida = undefined;
    Dialogue.undefine(BATIDA_ID);
  }

  private chooseBatida(player: Player, option: string) {
    const line = this.batida;
    if (!line || line.answered.has(player) || line.done) {
      Dialogue.send(player, BATIDA_ID, NpcDialogues.batida.done, NpcDialogues.others.bye);
      return;
    }
    line.answered.add(player);
    Collection.giveSkin(player, 'gorro_batida');

    if (option === 'let') {
      // Te dan 2–3 cosas que encuentren.
      const [minGifts, maxGifts] = Config.EVENT.Batida.gifts;
      const count = math.random(minGifts, maxGifts);
      for (let i = 1; i <= count; i++) {
        Digging.giveItem(player, math.random() < 0.3 ? 'uncommon' : 'common');
      }
      Run.addMeter(TRUTH_BATIDA_LET);
      Dialogue.send(player, BATIDA_ID, NpcDialogues.batida.let, NpcDialogues.others.bye);
    } else if (option === 'distract') {
      const night = DayNight.getDay();
      const cfg = Config.EVENT.Batida;
      const victimBonus = Run.isVictim() ? 1 + Config.VICTIM_DONATION_BONUS : 1;
      const gift = (cfg.donateBase + cfg.donatePerNight * night) * victimBonus;
      PlayerData.addMoney(player, gift);
      Run.addMeter(-VICTIM_BATIDA_DISTRACT);
      Dialogue.send(player, BATIDA_ID, NpcDialogues.batida.distract, NpcDialogues.others.bye);
      // Se los lleva lejos: la fila da la vuelta y se va.
      line.dir = line.dir.mul(-1);
      line.leaving = true;
    } else {
      Dialogue.close(player);
      return;
    }
    Run.fragment('la_batida');
  }

  private tick(dt: number) {
    const now = os.clock();
    for (const walker of this.walkers) {
      if (walker.model.Parent) {
        this.moveWalker(walker, now, dt);
      }
    }
    if (this.batida) {
      this.moveBatida(this.batida, now, dt);
    }
  }

  // Camina hacia un punto al azar; al llegar se para unos segundos y, a veces, se queda mirando a
  // un jugador cercano.
  private moveWalker(walker: WalkerState, now: number, dt: number) {
    const position = walker.base.Position;
    let nextBase: CFrame | undefined;

    if (now < walker.pauseUntil) {
      if (walker.faceTo) {
        nextBase = CFrame.lookAt(position, new Vector3(walker.faceTo.X, position.Y, walker.faceTo.Z));
      }
    } else {
      walker.faceTo = undefined;
      const toTarget = flat(walker.target).sub(flat(position));
      if (toTarget.Magnitude < 2) {
        this.arrive(walker, position, now);
      } else {
        const step = flat(position).add(toTarget.Unit.mul(math.min(toTarget.Magnitude, walker.speed * dt)));
        const nextPosition = new Vector3(step.X, ground(step.X, step.Z) + walker.height, step.Z);
        nextBase = CFrame.lookAt(nextPosition, nextPosition.add(toTarget.Unit));
      }
    }

    if (nextBase && nextBase !== walker.base) {
      walker.base = nextBase;
      walker.model.PivotTo(nextBase);
    }
  }

  private arrive(walker: WalkerState, position: Vector3, now: number) {
    walker.target = randomFieldPoint();
    walker.pauseUntil = now + math.random(2, 6);
    if (math.random() >= 0.4) {
      return;
    }
    for (const player of Players.GetPlayers()) {
      const root = getRoot(player);
      if (root && flatDist(root.Position, position) < 60) {
        walker.faceTo = root.Position;
        walker.pauseUntil = now + math.random(5, 9);
        return;
      }
    }
  }

  // La fila de la batida avanza recto (más rápido si se va); al llegar al borde del mapa termina.
  private moveBatida(line: BatidaLine, now: number, dt: number) {
    const half = Config.MAP_SIZE / 2 - 10;
    const speed = line.leaving ? 6 : 2.5;
    for (const member of line.members) {
      if (!member.model.Parent) {
        continue;
      }
      const position = member.base.Position;
      let nextBase: CFrame | undefined;

      if (now < member.pauseUntil && member.faceTo) {
        nextBase = CFrame.lookAt(position, new Vector3(member.faceTo.X, position.Y, member.faceTo.Z));
      } else {
        const step = flat(position).add(line.dir.mul(speed * dt));
        if (math.max(math.abs(step.X), math.abs(step.Z)) > half) {
          line.done = true;
        } else {
          const nextPosition = new Vector3(step.X, ground(step.X, step.Z) + member.height, step.Z);
          nextBase = CFrame.lookAt(nextPosition, nextPosition.add(line.dir));
        }
      }

      if (nextBase && nextBase !== member.base) {
        member.base = nextBase;
        member.model.PivotTo(nextBase);
      }
    }
    if (line.done && line.leaving) {
      this.stopBatida();
    }
  }
}

export const Others = new OthersNpcs();
