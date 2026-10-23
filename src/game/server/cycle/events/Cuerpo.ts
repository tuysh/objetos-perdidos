// El cuerpo con tu ropa (docs/diseno-loop.md, 6.2): un ciclo anterior. Solo sale si alguien presente
// ya terminó una partida. Su ropa, boca abajo en el campo y acomodada como si alguien siguiera
// adentro, sobre pasto más verde. Al tocarla se desinfla despacio y quien la toca se lleva
// EVENT.Cuerpo.moneyShare del dinero de aquella partida (tope moneyCap) y un nivel gratis de una
// mejora al azar. Fragmento "ciclo_anterior"; Verdad +15. Una vez por partida (Config.CARDS).
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as EventProps from 'game/shared/appearances/EventProps';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { cardPrompt } from './CardKit';
import type { DeckEvent, EventContext } from './DeckEvent';

const FIELD_MARGIN = 50; // studs desde el borde del mapa
const REFUGE_CLEARANCE = 90; // más cerca del centro se corre (+120, -120)
const CLEARANCE_SHIFT = 120;
const PATCH_RADIUS = 4;
const HITBOX_SIZE = new Vector3(4, 2, 6);
const DEFAULT_SHIRT = Color3.fromRGB(120, 140, 200);
const DEFAULT_PANTS = Color3.fromRGB(60, 60, 80);
const DEFLATE_STEPS = 30;
const DEFLATE_PER_STEP = 0.022;
const DEFLATE_MIN_SCALE = 0.35;
const DEFLATE_INTERVAL = 0.1;
const TRUTH_TOUCHED = 15;

// El primer jugador presente que ya terminó una partida: es su ropa.
function previousRunner(): Player | undefined {
  return Players.GetPlayers().find((player) => {
    return (
      Collection.counter(player, 'runsFinished') >= 1 &&
      Collection.lastRun(player) !== undefined
    );
  });
}

function outfitColors(player: Player): [
  shirt: Color3,
  pants: Color3,
] {
  const bodyColors = player.Character?.FindFirstChildOfClass('BodyColors');
  return bodyColors
    ? [
        bodyColors.TorsoColor3,
        bodyColors.LeftLegColor3,
      ]
    : [
        DEFAULT_SHIRT,
        DEFAULT_PANTS,
      ];
}

function deflate(clothes: Model) {
  for (let step = 1; step <= DEFLATE_STEPS; step++) {
    if (!clothes.Parent) {
      return;
    }
    clothes.ScaleTo(math.max(DEFLATE_MIN_SCALE, 1 - step * DEFLATE_PER_STEP));
    task.wait(DEFLATE_INTERVAL);
  }
}

// Sube un nivel gratis de una mejora al azar que no esté al máximo. Devuelve su nombre.
function giftUpgrade(player: Player): string | undefined {
  const profile = PlayerData.get(player);
  if (!profile) {
    return undefined;
  }
  const options = Config.UPGRADE_ORDER.filter((id) => {
    return profile.upgrades[id] < Config.UPGRADES[id].costs.size();
  });
  if (options.size() === 0) {
    return undefined;
  }
  const id = options[math.random(0, options.size() - 1)];
  profile.upgrades[id] += 1;
  PlayerData.sync(player);
  return Config.UPGRADES[id].name;
}

class PreviousBodyCard implements DeckEvent {
  private clothes?: Model;
  private patch?: Model;

  eligible() {
    return previousRunner() !== undefined;
  }

  start(context: EventContext) {
    const owner = previousRunner();
    if (!owner) {
      return;
    }
    const half = Config.MAP_SIZE / 2 - FIELD_MARGIN;
    let x = context.rng.NextInteger(-half, half);
    let z = context.rng.NextInteger(-half, half);
    if (new Vector2(x, z).Magnitude < REFUGE_CLEARANCE) {
      x += CLEARANCE_SHIFT;
      z -= CLEARANCE_SHIFT;
    }
    const position = new Vector3(x, TerrainGen.groundAt(x, z), z);
    const patch = new Instance('Model');
    patch.Name = 'PastoMasVerde';
    EventProps.greenPatch(position, PATCH_RADIUS, patch, TerrainGen.groundAt);
    patch.Parent = Workspace;
    this.patch = patch;

    const [shirt, pants] = outfitColors(owner);
    const facing = CFrame.Angles(0, context.rng.NextNumber() * 6, 0);
    const clothes = EventProps.clothes(
      new CFrame(position).mul(facing),
      shirt,
      pants,
      Workspace,
    );
    this.clothes = clothes;
    const hitbox = new Instance('Part');
    hitbox.Anchored = true;
    hitbox.CanCollide = false;
    hitbox.Transparency = 1;
    hitbox.Size = HITBOX_SIZE;
    hitbox.CFrame = clothes.GetPivot().mul(new CFrame(0, 1, -1));
    hitbox.Parent = clothes;
    const prompt = cardPrompt(hitbox, {
      action: EventCopy.prompts.bodyTouch,
      hold: 1,
      distance: 8,
    });
    prompt.Triggered.Connect((player) => {
      if (!prompt.Parent) {
        return; // ya la tocó otro
      }
      prompt.Destroy();
      this.touch(player, owner, clothes);
    });
  }

  stop() {
    this.clothes?.Destroy();
    this.clothes = undefined;
    this.patch?.Destroy();
    this.patch = undefined;
  }

  // El dinero sale de la partida anterior del dueño de la ropa, pero se lo lleva quien la toca.
  private touch(player: Player, owner: Player, clothes: Model) {
    task.spawn(deflate, clothes);
    Remotes.Notify.fireClient(player, EventCopy.lines.bodyFound);
    const card = Config.EVENT.Cuerpo;
    const previousMoney = Collection.lastRun(owner)?.money ?? 0;
    const money = math.min(
      card.moneyCap,
      math.floor(previousMoney * card.moneyShare),
    );
    PlayerData.addMoney(player, money);
    const gift = giftUpgrade(player) ?? EventCopy.lines.bodyNoGift;
    Remotes.Notify.fireClient(player, EventCopy.lines.bodyGift(money, gift));
    Run.fragment('ciclo_anterior');
    Run.addMeter(TRUTH_TOUCHED);
  }
}

export const CuerpoEvent = new PreviousBodyCard();
