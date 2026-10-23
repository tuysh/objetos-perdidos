// Piscina llena al amanecer (docs/diseno-loop.md, 6.2): una de las piscinas vacías del campo
// (world/Liminal) amanece llena de agua oscura. Algo brilla al fondo; bajo el agua se pierden
// EVENT.Piscina.damage de salud por segundo. Premio: un raro seguro y lostChance de objeto perdido
// (cuenta para la piedad). Fragmento "la_piscina"; bajar al fondo = Verdad +10.
import { Players, Workspace } from '@rbxts/services';
import { Digging } from 'game/server/economy/Digging';
import { Run } from 'game/server/run/Run';
import { Liminal } from 'game/server/world/Liminal';
import * as EventProps from 'game/shared/appearances/EventProps';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { writeCharacter } from 'game/shared/WorldState';
import { cardPrompt, livingBody } from './CardKit';
import type { DeckEvent, EventContext } from './DeckEvent';

const TAKE_SECONDS = 2.5; // mantener la tecla bajo el agua cuesta salud
const WATER_SIZE = new Vector3(13, 1.4, 9);
const WATER_LIFT = 0.2;
const DAMAGE_TICK = 0.5;
const ABOVE_SURFACE = 1.5; // la raíz cuenta como "bajo el agua" hasta esta altura sobre la superficie
const TRUTH_PRIZE = 10;

// ¿Este punto está dentro del agua (o justo encima)?
function isUnderWater(water: BasePart, position: Vector3): boolean {
  const relative = water.CFrame.PointToObjectSpace(position);
  const half = water.Size.div(2);
  return (
    math.abs(relative.X) <= half.X &&
    math.abs(relative.Z) <= half.Z &&
    relative.Y <= half.Y + ABOVE_SURFACE
  );
}

class FullPoolCard implements DeckEvent {
  private folder?: Folder;
  private damageLoop?: thread;
  private readonly warned = new Set<Player>(); // ya vieron el aviso de bajar al agua

  eligible() {
    return Liminal.pools().size() > 0;
  }

  start(context: EventContext) {
    const pools = Liminal.pools();
    if (pools.size() === 0) {
      return;
    }
    const pool = pools[context.rng.NextInteger(0, pools.size() - 1)];
    const folder = new Instance('Folder');
    folder.Name = 'PiscinaLlena';
    folder.Parent = Workspace;
    this.folder = folder;
    const { water, shine } = EventProps.poolWater(
      pool.mul(new CFrame(0, WATER_LIFT, 0)),
      WATER_SIZE,
      folder,
    );
    MapIcons.add(water, 'pool');
    const prize = pool.Position.add(new Vector3(0, 1, 0));
    const prompt = cardPrompt(shine, {
      action: EventCopy.prompts.poolShine,
      hold: TAKE_SECONDS,
      distance: 6,
    });
    prompt.Triggered.Connect((player) => {
      return this.takePrize(player, shine, prize);
    });
    this.warned.clear();
    this.damageLoop = task.spawn(() => {
      while (true) {
        this.hurtSwimmers(water, task.wait(DAMAGE_TICK));
      }
    });
  }

  stop() {
    if (this.damageLoop) {
      task.cancel(this.damageLoop);
    }
    this.damageLoop = undefined;
    this.folder?.Destroy();
    this.folder = undefined;
  }

  private takePrize(player: Player, shine: BasePart, at: Vector3) {
    if (!shine.Parent) {
      return; // ya lo sacó otro
    }
    shine.Destroy();
    Digging.giveItem(player, 'rare', at);
    if (math.random() < Config.EVENT.Piscina.lostChance) {
      Digging.grantLost(player, at, 'piscina');
    }
    Run.addMeter(TRUTH_PRIZE);
    Run.fragment('la_piscina');
    Remotes.Notify.fireClient(player, EventCopy.lines.poolPrize);
  }

  private hurtSwimmers(water: BasePart, dt: number) {
    for (const player of Players.GetPlayers()) {
      const body = livingBody(player);
      if (!body || !isUnderWater(water, body.root.Position)) {
        continue;
      }
      if (!this.warned.has(player)) {
        this.warned.add(player);
        Remotes.Notify.fireClient(player, EventCopy.lines.poolDive);
      }
      writeCharacter(body.character, 'LastHit', 'Agua');
      body.humanoid.TakeDamage(Config.EVENT.Piscina.damage * dt);
    }
  }
}

export const PiscinaEvent = new FullPoolCard();
