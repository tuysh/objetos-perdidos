// El Cartero (evento del mazo "Cartero", docs/diseno-loop.md 6.1). Aparece en su puesto con un
// encargo: llevar un sobre a un marco de puerta del campo antes del atardecer (paga 60–120).
// Si traes la Estampilla del Pasillo (world/Liminal), te da la Carta (fragmento "carta") y el hijo
// se lo lleva para siempre. Lo usa events/Cartero (spawn al amanecer, despawn al anochecer).
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { Digging } from 'game/server/economy/Digging';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { Liminal } from 'game/server/world/Liminal';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { type ChoiceOption, Remotes } from 'game/shared/Remotes';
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

const ID = 'Cartero';
const COPY = NpcDialogues.cartero;
const OPTIONS = COPY.options;
const FAREWELL_TIMEOUT = 25; // si no cierra el agradecimiento, el hijo viene igual
const TAKEN_DELAY = 4;
const BEACON_DELAY = 6;
const BLUE = Color3.fromRGB(52, 66, 92);

// Buzón solitario y una pila de cartas inclinada.
function buildBooth(cf: CFrame): Model {
  const booth = new Instance('Model');
  booth.Name = 'PuestoCartero';
  booth.Parent = Workspace;
  part(
    booth,
    'Poste',
    new Vector3(0.35, 3.4, 0.35),
    cf.mul(new CFrame(3.5, 1.7, 0)),
    Color3.fromRGB(70, 70, 72),
    Enum.Material.Metal,
  );
  part(
    booth,
    'Buzon',
    new Vector3(1.4, 1.3, 2.2),
    cf.mul(new CFrame(3.5, 4, 0)),
    BLUE,
    Enum.Material.Metal,
  );
  part(
    booth,
    'Bandera',
    new Vector3(0.1, 0.9, 0.4),
    cf.mul(new CFrame(4.25, 4.5, 0.6)),
    Color3.fromRGB(150, 30, 30),
    Enum.Material.Metal,
  );
  for (let i = 0; i <= 13; i++) {
    const lean = new CFrame(-3.4 + i * 0.05, 0.05 + i * 0.13, i * 0.02).mul(
      CFrame.Angles(0, math.rad(math.random(-15, 15)), math.rad(i * 0.8)),
    );
    const paper = Color3.fromRGB(235 - i * 3, 228 - i * 3, 205 - i * 4);
    part(
      booth,
      'Carta',
      new Vector3(1.3, 0.1, 0.9),
      cf.mul(lean),
      paper,
      Enum.Material.Fabric,
    );
  }
  return booth;
}

class CarteroNpc {
  private booth?: Model;
  private model?: Model;
  private leftover: BasePart[] = []; // lo que suelta cuando se lo llevan
  private readonly envelopes = new Map<Player, Model>(); // el buzón de destino del sobre que lleva cada quien
  private readonly doneToday = new Set<Player>(); // ya entregó su sobre hoy
  private letterGiven = false; // ya dio la Carta: esperando a que se lo lleven
  private farewell?: () => void; // cerrar el agradecimiento ("...") adelanta al hijo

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
      this.clearEnvelope(player);
      this.doneToday.delete(player);
    });
  }

  // Aparece el día de su carta.
  spawn() {
    if (this.model || isTaken(ID)) {
      return;
    }
    this.doneToday.clear();
    this.letterGiven = false;
    const cf = standingFacingRefuge(Config.NPC_CARTERO_POS);
    this.booth = buildBooth(cf);
    const { model, torso, head } = figure(
      ID,
      cf,
      {
        scale: 0.95,
        skin: Color3.fromRGB(205, 180, 160),
        cloth: BLUE,
        pants: Color3.fromRGB(40, 45, 58),
        eyes: 0.12,
      },
      'cartero',
    );
    const mustache = part(
      model,
      'Bigote',
      new Vector3(0.8, 0.18, 0.12),
      head.CFrame.mul(new CFrame(0, -0.25, -0.6)),
      Color3.fromRGB(200, 200, 200),
    );
    const hat = part(
      model,
      'Gorra',
      new Vector3(1.35, 0.4, 1.4),
      head.CFrame.mul(new CFrame(0, 0.75, -0.05)),
      BLUE,
      Enum.Material.Fabric,
    );
    const visor = part(
      model,
      'Visera',
      new Vector3(1.2, 0.08, 0.5),
      head.CFrame.mul(new CFrame(0, 0.58, -0.8)),
      Color3.fromRGB(25, 25, 30),
    );
    wear(head, [
      mustache,
      hat,
      visor,
    ]);
    const bag = part(
      model,
      'Bolsa',
      new Vector3(1.1, 1.2, 0.5),
      torso.CFrame.mul(new CFrame(1.1, -0.9, 0.2)),
      Color3.fromRGB(105, 70, 40),
      Enum.Material.Fabric,
    );
    nameTag(head, COPY.speaker, Color3.fromRGB(200, 210, 235));
    this.leftover = [
      hat,
      bag,
    ];
    this.model = model;
    talkPrompt(model, ID);
  }

  // Al anochecer se va (y los sobres sin entregar ya no valen).
  despawn() {
    for (const [player] of this.envelopes) {
      this.clearEnvelope(player);
      Remotes.Notify.fireClient(player, COPY.late);
    }
    Dialogue.closeFor(ID);
    if (this.model && !isTaken(ID)) {
      this.model.Destroy();
    }
    this.model = undefined;
    this.booth?.Destroy();
    this.booth = undefined;
  }

  private talk(player: Player) {
    if (isTaken(ID) || !this.model) {
      return;
    }
    let lines: string[];
    let options: ChoiceOption[];
    if (this.envelopes.has(player)) {
      lines = COPY.waiting;
      options = [
        ...OPTIONS.waiting,
      ];
    } else if (this.doneToday.has(player)) {
      lines = COPY.done;
      options = [
        ...OPTIONS.done,
      ];
    } else {
      lines = COPY.intro;
      options = [
        ...OPTIONS.intro,
      ];
    }
    if (readPlayer(player, 'Estampilla')) {
      lines = [
        ...lines,
        COPY.stampAsk,
      ];
      options.unshift(OPTIONS.stamp);
    }
    Dialogue.send(player, ID, lines, options);
  }

  private choose(player: Player, option: string) {
    if (
      option === 'need' &&
      !this.envelopes.has(player) &&
      !this.doneToday.has(player)
    ) {
      this.giveEnvelope(player);
      Dialogue.send(player, ID, COPY.need, OPTIONS.afterNeed);
    } else if (
      option === 'stamp' &&
      readPlayer(player, 'Estampilla') &&
      !this.letterGiven
    ) {
      this.letterGiven = true;
      this.giveLetter(player);
      Dialogue.send(player, ID, COPY.thanks, OPTIONS.thanks);
      this.scheduleFarewell(player);
    } else if (option === 'end' && this.farewell) {
      Dialogue.close(player);
      this.farewell();
    } else {
      Dialogue.close(player);
    }
  }

  // El sobre va a un marco de puerta del campo: ahí aparece un buzón que solo usa su dueño.
  private giveEnvelope(player: Player) {
    const doors = Liminal.doorFrames();
    if (doors.size() === 0) {
      return;
    }
    const door = doors[math.random(0, doors.size() - 1)];
    const drop = ItemsLook.build(
      'Sobre',
      door
        .mul(new CFrame(0, 3.2, -0.6))
        .mul(CFrame.Angles(math.rad(-80), 0, 0)),
      1.6,
    );
    const hitbox = new Instance('Part');
    hitbox.Anchored = true;
    hitbox.CanCollide = false;
    hitbox.Transparency = 1;
    hitbox.Size = new Vector3(4, 6, 2);
    hitbox.CFrame = door.mul(new CFrame(0, 3, 0));
    hitbox.Parent = drop;
    const glow = new Instance('PointLight');
    glow.Color = Color3.fromRGB(255, 220, 240);
    glow.Range = 12;
    glow.Brightness = 1.2;
    glow.Parent = hitbox;
    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = COPY.deliverPrompt;
    prompt.ObjectText = COPY.speaker;
    prompt.KeyboardKeyCode = Enum.KeyCode.E;
    prompt.RequiresLineOfSight = false;
    prompt.MaxActivationDistance = 9;
    prompt.Parent = hitbox;
    prompt.Triggered.Connect((who) => {
      if (who !== player || !this.envelopes.has(player)) {
        return;
      }
      const [low, high] = Config.EVENT.Cartero.reward;
      const reward = math.random(low, high);
      PlayerData.addMoney(player, reward);
      Remotes.Notify.fireClient(player, COPY.delivered(reward));
      this.clearEnvelope(player);
      this.doneToday.add(player);
    });
    drop.Parent = Workspace;
    this.envelopes.set(player, drop);
    Remotes.Marker.fireClient(player, {
      key: 'envelope',
      position: hitbox.Position,
      label: COPY.envelopeMarker,
    });
    Remotes.Notify.fireClient(player, NpcDialogues.notifies.envelope);
  }

  private clearEnvelope(player: Player) {
    const drop = this.envelopes.get(player);
    if (!drop) {
      return;
    }
    drop.Destroy();
    this.envelopes.delete(player);
    Remotes.Marker.fireClient(player, {
      key: 'envelope',
    });
  }

  private giveLetter(player: Player) {
    writePlayer(player, 'Estampilla', undefined);
    Collection.giveCollectible(player, Config.QUEST_ITEMS.Cartero.reward);
    Run.fragment(Config.QUEST_ITEMS.Cartero.fragment);
    Collection.award(player, 'cartero');
    // El Cartero vio dónde enterraron algo: un destello perfecto
    task.delay(BEACON_DELAY, () => {
      if (!player.Parent) {
        return;
      }
      Digging.flash(player, {
        perfect: true,
      });
      Remotes.Notify.fireClient(player, NpcDialogues.notifies.beacon);
    });
  }

  // Al cerrar el agradecimiento o a los FAREWELL_TIMEOUT s (lo que pase primero): la carta se
  // abre en su pantalla y TAKEN_DELAY s después el hijo viene por el Cartero.
  private scheduleFarewell(player: Player) {
    let done = false;
    const farewell = () => {
      if (done) {
        return;
      }
      done = true;
      if (player.Parent) {
        Remotes.Letter.fireClient(player);
      }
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
    takeNpc(ID, model, this.leftover, NpcDialogues.notifies.takenCartero);
  }
}

export const Cartero = new CarteroNpc();
