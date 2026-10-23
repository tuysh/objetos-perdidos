// La Oculista (evento del mazo "Oculista", docs/diseno-loop.md 6.1). Aparece en su puesto:
//   · Prueba de la vista: leer la 3.ª línea de la tabla en 20 s → esta noche tus destellos tienen
//     EVENT.Oculista.beaconErr grados menos de error.
//   · El ojo: se le cayó en el Nido. Con el encargo activo, el ojo aparece cuando el Nido se abre
//     (npcs/Nest). Si se lo traes: Ojo de la Luna (destellos ×2, fragmento "ojo") y el hijo se la lleva.
// Estado del encargo en el atributo del jugador QuestOculista: undefined | "active" | "hasitem" | "done".
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { NpcDialogues } from 'game/shared/story/NpcDialogues';
import { readPlayer, writePlayer } from 'game/shared/WorldState';
import { Dialogue } from './Dialogue';
import {
  figure,
  isTaken,
  nameTag,
  part,
  standingFacingRefuge,
  takeNpc,
  talkPrompt,
  wear,
} from './NpcKit';

const ID = 'Oculista';
const COPY = NpcDialogues.oculista;
const OPTIONS = COPY.options;
const FAREWELL_TIMEOUT = 25;
const TAKEN_DELAY = 4;

function buildBooth(cf: CFrame): Model {
  const booth = new Instance('Model');
  booth.Name = 'PuestoOculista';
  booth.Parent = Workspace;

  const metal = Color3.fromRGB(150, 150, 155);
  for (const side of [
    -1,
    1,
  ]) {
    part(
      booth,
      'Pata',
      new Vector3(0.25, 5, 0.25),
      cf.mul(new CFrame(-4 + side * 1.3, 2.5, 0.5)),
      metal,
      Enum.Material.Metal,
    );
  }

  const chart = part(
    booth,
    'Tabla',
    new Vector3(3, 4, 0.15),
    cf.mul(new CFrame(-4, 4.5, 0.5)).mul(CFrame.Angles(0, math.rad(180), 0)),
    Color3.fromRGB(245, 245, 240),
  );
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Front;
  gui.PixelsPerStud = 60;
  gui.Parent = chart;

  const text = new Instance('TextLabel');
  text.Size = UDim2.fromScale(1, 1);
  text.BackgroundTransparency = 1;
  text.Text = COPY.eyeChart;
  text.TextColor3 = new Color3(0, 0, 0);
  text.TextScaled = true;
  text.Font = Enum.Font.Arimo;
  text.Parent = gui;

  const seat = cf.mul(new CFrame(3, 0, -1.5));
  part(
    booth,
    'Asiento',
    new Vector3(2, 0.3, 2),
    seat.mul(new CFrame(0, 1.8, 0)),
    Color3.fromRGB(120, 30, 35),
    Enum.Material.Fabric,
  );
  part(
    booth,
    'Respaldo',
    new Vector3(2, 2.2, 0.3),
    seat.mul(new CFrame(0, 3, 0.9)),
    Color3.fromRGB(120, 30, 35),
    Enum.Material.Fabric,
  );
  for (const x of [
    -1,
    1,
  ]) {
    for (const z of [
      -1,
      1,
    ]) {
      part(
        booth,
        'PataSilla',
        new Vector3(0.2, 1.7, 0.2),
        seat.mul(new CFrame(0.8 * x, 0.85, 0.8 * z)),
        metal,
        Enum.Material.Metal,
      );
    }
  }
  return booth;
}

class OculistaNpc {
  private booth?: Model;
  private model?: Model;
  private leftover: BasePart[] = [];
  private readonly testingStartedAt = new Map<Player, number>();
  private readonly testedToday = new Set<Player>();
  private eyeGiven = false;
  private farewell?: () => void;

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
        return this.model?.GetPivot().Position;
      },
    });
    Players.PlayerRemoving.Connect((player) => {
      this.testingStartedAt.delete(player);
      this.testedToday.delete(player);
    });
    Run.restarted.connect(() => {
      this.eyeGiven = false;
    });
  }

  spawn() {
    if (this.model || isTaken(ID)) {
      return;
    }
    this.testedToday.clear();
    const cf = standingFacingRefuge(Config.NPC_OCULISTA_POS);
    this.booth = buildBooth(cf);

    const metal = Color3.fromRGB(150, 150, 155);
    const { model, head } = figure(
      ID,
      cf,
      {
        scale: 1.05,
        skin: Color3.fromRGB(225, 210, 200),
        cloth: Color3.fromRGB(235, 238, 240),
        pants: Color3.fromRGB(60, 62, 70),
        eyes: 0.3, // ojos enormes, nunca parpadean
      },
      'oculista',
    );
    const hair = part(
      model,
      'Pelo',
      new Vector3(1.3, 0.5, 1.3),
      head.CFrame.mul(new CFrame(0, 0.55, 0.1)),
      Color3.fromRGB(40, 30, 28),
    );
    const glasses = part(
      model,
      'Lentes',
      new Vector3(1.3, 0.55, 0.12),
      head.CFrame.mul(new CFrame(0, 0.12, -0.68)),
      Color3.fromRGB(180, 220, 255),
      Enum.Material.Glass,
    );
    glasses.Transparency = 0.5;
    const mirror = part(
      model,
      'Espejo',
      new Vector3(0.12, 0.6, 0.6),
      head.CFrame.mul(new CFrame(0, 0.75, -0.55)).mul(
        CFrame.Angles(0, math.rad(90), 0),
      ),
      metal,
      Enum.Material.Metal,
      Enum.PartType.Cylinder,
    );
    wear(head, [
      hair,
      glasses,
      mirror,
    ]);
    nameTag(head, COPY.speaker, Color3.fromRGB(230, 240, 255));
    this.leftover = [
      glasses,
      mirror,
    ];
    this.model = model;
    talkPrompt(model, ID);
  }

  despawn() {
    Dialogue.closeFor(ID);
    this.testingStartedAt.clear();
    if (this.model && !isTaken(ID)) {
      this.model.Destroy();
    }
    this.model = undefined;
    this.booth?.Destroy();
    this.booth = undefined;
  }

  // Recoger el ojo en el Nido (lo llama npcs/Nest).
  takeEye(player: Player) {
    const state = readPlayer(player, 'QuestOculista');
    if (state === 'active') {
      writePlayer(player, 'QuestOculista', 'hasitem');
      Remotes.Notify.fireClient(
        player,
        NpcDialogues.notifies.eyeHas(Config.QUEST_ITEMS.Oculista.name),
      );
    } else if (state === 'hasitem' || state === 'done') {
      Remotes.Notify.fireClient(player, NpcDialogues.notifies.eyeDuplicate);
    } else {
      Remotes.Notify.fireClient(player, NpcDialogues.notifies.eyeNotYours);
    }
  }

  // ¿Alguien tiene el encargo activo? (el Nido pone el ojo solo entonces).
  questActive(): boolean {
    for (const player of Players.GetPlayers()) {
      if (readPlayer(player, 'QuestOculista') === 'active') {
        return true;
      }
    }
    return false;
  }

  private talk(player: Player) {
    if (isTaken(ID) || !this.model) {
      return;
    }
    const state = readPlayer(player, 'QuestOculista');
    const options =
      state === undefined
        ? [
            ...OPTIONS.intro,
          ]
        : [
            ...OPTIONS.introDone,
          ];
    let lines = COPY.intro;
    if (state === 'hasitem') {
      lines = COPY.hasItem;
      options.unshift(OPTIONS.give);
    } else if (state === 'active') {
      lines = COPY.waiting;
    }
    Dialogue.send(player, ID, lines, options);
  }

  private choose(player: Player, option: string) {
    if (option === 'test') {
      if (this.testedToday.has(player)) {
        Dialogue.send(player, ID, COPY.testDone, OPTIONS.bye);
        return;
      }
      this.testingStartedAt.set(player, os.clock());
      Dialogue.send(player, ID, COPY.test, COPY.testOptions);
    } else if (option === 'a1' || option === 'a2' || option === 'a3') {
      const started = this.testingStartedAt.get(player);
      this.testingStartedAt.delete(player);
      this.testedToday.add(player);
      if (started === undefined) {
        Dialogue.close(player);
      } else if (os.clock() - started > Config.EVENT.Oculista.testTime) {
        Dialogue.send(player, ID, COPY.testLate, OPTIONS.bye);
      } else if (option === COPY.testAnswer) {
        if (!Run.nightFlags.beaconErrorBonus) {
          Run.nightFlags.beaconErrorBonus = new Map<number, number>();
        }
        const bonusMap = Run.nightFlags.beaconErrorBonus;
        bonusMap.set(
          player.UserId,
          (bonusMap.get(player.UserId) ?? 0) + Config.EVENT.Oculista.beaconErr,
        );
        Dialogue.send(player, ID, COPY.testPass, OPTIONS.bye);
      } else {
        Dialogue.send(player, ID, COPY.testFail, OPTIONS.bye);
      }
    } else if (
      option === 'need' &&
      readPlayer(player, 'QuestOculista') === undefined
    ) {
      writePlayer(player, 'QuestOculista', 'active');
      Dialogue.send(player, ID, COPY.need, OPTIONS.afterNeed);
    } else if (
      option === 'give' &&
      readPlayer(player, 'QuestOculista') === 'hasitem' &&
      !this.eyeGiven
    ) {
      this.eyeGiven = true;
      writePlayer(player, 'QuestOculista', 'done');
      writePlayer(player, 'OjoLuna', true);
      Collection.giveCollectible(player, Config.QUEST_ITEMS.Oculista.reward);
      Collection.award(player, 'oculista');
      Run.fragment(Config.QUEST_ITEMS.Oculista.fragment);
      Dialogue.send(player, ID, COPY.thanks, OPTIONS.thanks);
      this.scheduleFarewell();
    } else if (option === 'end' && this.farewell) {
      Dialogue.close(player);
      this.farewell();
    } else {
      Dialogue.close(player);
    }
  }

  private scheduleFarewell() {
    let done = false;
    const farewell = () => {
      if (done) {
        return;
      }
      done = true;
      task.delay(TAKEN_DELAY, () => {
        return this.leaveWithSon();
      });
    };
    this.farewell = farewell;
    task.delay(FAREWELL_TIMEOUT, farewell);
  }

  private leaveWithSon() {
    const model = this.model;
    if (!model) {
      return;
    }
    this.model = undefined;
    takeNpc(ID, model, this.leftover, NpcDialogues.notifies.takenOculista);
  }
}

export const Oculista = new OculistaNpc();
