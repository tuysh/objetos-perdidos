// El día que no termina (docs/diseno-loop.md, 6.2): no hay noche; el día dura
// EVENT.DiaSinFin.lengthMult veces más y la luz quema (burn de daño por segundo fuera de la sombra,
// ×TRUTH_BURN_MULT con Verdad). El refugio es sombra. Cuenta como noche sobrevivida con el bono
// ×bonusMult (Nights lee Run.dayFlags.dawnMult) y ese día la venta vale ×sellMult (Shop).
// Fragmento "luz_quema".
import { Lighting, Players, Workspace } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import {
  readPlayer,
  writeCharacter,
  writePlayer,
} from 'game/shared/WorldState';
import { type LivingBody, livingBody } from './CardKit';
import type { DeckEvent } from './DeckEvent';

const BURN_TICK = 0.5;
const SUN_RAY_LENGTH = 400;
const RAY_LIFT = 1.5; // el rayo hacia el sol sale un poco arriba de la raíz

// ¿Algo tapa el sol sobre este jugador?
function inShade(body: LivingBody): boolean {
  if (Config.isInRefuge(body.root.Position)) {
    return true;
  }
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  params.FilterDescendantsInstances = [
    body.character,
  ];
  const origin = body.root.Position.add(new Vector3(0, RAY_LIFT, 0));
  return (
    Workspace.Raycast(
      origin,
      Lighting.GetSunDirection().mul(SUN_RAY_LENGTH),
      params,
    ) !== undefined
  );
}

class EndlessDayCard implements DeckEvent {
  private burnLoop?: thread;

  start() {
    const card = Config.EVENT.DiaSinFin;
    DayNight.endlessDay(card.lengthMult);
    Run.dayFlags.sellMult = card.sellMult;
    Run.dayFlags.dawnMult = card.bonusMult;
    Run.fragment('luz_quema');
    Remotes.Notify.fireAll(EventCopy.lines.burnStart);
    this.burnLoop = task.spawn(() => {
      while (true) {
        this.burnTick(task.wait(BURN_TICK));
      }
    });
  }

  stop() {
    if (this.burnLoop) {
      task.cancel(this.burnLoop);
    }
    this.burnLoop = undefined;
    for (const player of Players.GetPlayers()) {
      writePlayer(player, 'Burning', undefined);
    }
  }

  private burnTick(dt: number) {
    const damagePerSecond =
      Config.EVENT.DiaSinFin.burn *
      (Run.isTruth() ? Config.TRUTH_BURN_MULT : 1);
    for (const player of Players.GetPlayers()) {
      const body = livingBody(player);
      if (!body) {
        continue;
      }
      const burning = !inShade(body);
      if (burning) {
        writeCharacter(body.character, 'LastHit', 'Luz');
        body.humanoid.TakeDamage(damagePerSecond * dt);
      }
      // Burning lo muestra el HUD; el aviso sale solo al empezar a quemarse
      if ((readPlayer(player, 'Burning') === true) !== burning) {
        writePlayer(player, 'Burning', burning);
        if (burning) {
          Remotes.Notify.fireClient(player, EventCopy.lines.burning);
        }
      }
    }
  }
}

export const DiaSinFinEvent = new EndlessDayCard();
