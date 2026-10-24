// La caja de diálogo (client/DialogueUi): cualquier sistema del servidor le habla a un jugador
// con unas líneas y botones. Quien habla se registra con define(id, definición); el jugador solo
// puede elegir un botón que se le ofreció, y solo si sigue vivo (y cerca, si se sabe dónde está).
// La usan los NPC (npcs/*: su prompt de "Hablar" llama a talk) y la Alcantarilla (el premio).
import { Players } from '@rbxts/services';
import { Signal } from 'common/shared/Signal';
import { type ChoiceOption, Remotes } from 'game/shared/Remotes';

const TALK_RANGE = 16; // para elegir, a esta distancia como mucho de `position`
const ACTION_COOLDOWN = 0.3; // entre hablar y elegir (o elegir dos veces): sin dobles clics

export interface DialogueDefinition {
  speaker: string;
  // Al usar su prompt de "Hablar" (NpcKit.talkPrompt).
  talk?: (player: Player) => void;
  // Eligió uno de los botones que se le ofrecieron.
  choose: (player: Player, optionId: string) => void;
  // Dónde está quien habla. Sin ella (o si devuelve undefined) se puede elegir desde donde sea.
  position?: () => Vector3 | undefined;
}

interface Offer {
  npcId: string;
  optionIds: Set<string>;
}

class DialogueBoxes {
  // Habló o eligió una opción de verdad (el anti-AFK del modo difícil lo escucha).
  readonly acted = new Signal<[player: Player]>();
  private readonly definitions = new Map<string, DialogueDefinition>();
  private readonly offers = new Map<Player, Offer>(); // la caja que cada jugador tiene abierta
  private readonly lastActionAt = new Map<Player, number>();

  start() {
    Remotes.DialogueChoice.onServer((player, npcId, optionId) => this.onChoice(player, npcId, optionId));
    Players.PlayerRemoving.Connect((player) => {
      this.offers.delete(player);
      this.lastActionAt.delete(player);
    });
  }

  define(npcId: string, definition: DialogueDefinition) {
    this.definitions.set(npcId, definition);
  }

  undefine(npcId: string) {
    this.definitions.delete(npcId);
    this.closeFor(npcId);
  }

  speakerOf(npcId: string): string | undefined {
    return this.definitions.get(npcId)?.speaker;
  }

  send(player: Player, npcId: string, lines: string[], options: ChoiceOption[]) {
    this.offers.set(player, {
      npcId,
      optionIds: new Set(options.map((option) => option.id)),
    });
    const speaker = this.speakerOf(npcId) ?? '?';
    Remotes.Dialogue.fireClient(player, {
      npc: npcId,
      speaker,
      lines,
      options,
    });
  }

  close(player: Player) {
    this.offers.delete(player);
    Remotes.Dialogue.fireClient(player, undefined);
  }

  // Cierra la caja a todos los que hablaban con `npcId` (se fue, o se lo llevaron).
  closeFor(npcId: string) {
    for (const player of Players.GetPlayers()) {
      if (this.offers.get(player)?.npcId === npcId) {
        this.close(player);
      }
    }
  }

  // El jugador usó el prompt de "Hablar" de `npcId`.
  talk(player: Player, npcId: string) {
    if (this.isTooSoon(player)) {
      return;
    }
    this.acted.fire(player);
    this.definitions.get(npcId)?.talk?.(player);
  }

  private onChoice(player: Player, npcId: unknown, optionId: unknown) {
    if (!typeIs(npcId, 'string') || !typeIs(optionId, 'string')) {
      return;
    }
    if (this.isTooSoon(player)) {
      return;
    }
    const offer = this.offers.get(player);
    const definition = this.definitions.get(npcId);
    if (!offer || offer.npcId !== npcId || !offer.optionIds.has(optionId) || !definition) {
      return;
    }
    if (!this.isInReach(player, definition)) {
      this.close(player);
      return;
    }
    this.offers.delete(player);
    this.acted.fire(player);
    definition.choose(player, optionId);
  }

  private isTooSoon(player: Player): boolean {
    const now = os.clock();
    const last = this.lastActionAt.get(player);
    if (last !== undefined && now - last < ACTION_COOLDOWN) {
      return true;
    }
    this.lastActionAt.set(player, now);
    return false;
  }

  // Sigue vivo y, si se sabe dónde está quien habla, a TALK_RANGE como mucho.
  private isInReach(player: Player, definition: DialogueDefinition): boolean {
    const character = player.Character;
    const humanoid = character?.FindFirstChildOfClass('Humanoid');
    const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    if (!humanoid || !root || humanoid.Health <= 0) {
      return false;
    }
    const where = definition.position?.();
    return where === undefined || root.Position.sub(where).Magnitude <= TALK_RANGE;
  }
}

export const Dialogue = new DialogueBoxes();
