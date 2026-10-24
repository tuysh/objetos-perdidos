// Eco, el acompañante: uno por jugador (docs/diseno-loop.md, secciones 3, 6.1 y 16.3; en coop
// cada quien tiene el suyo, sección 12). Aquí se lleva la cuenta de los Ecos y se les avisa lo que
// pasa (día, atardecer, noche, lo que hizo su dueño); cómo se porta cada uno está en ./Eco.
// Con el modificador "Sin Eco" no aparece.
// Lo usan: creatures/Sewer (deform), events/Tranquilo (setChatty), events/EcoPerdido (loseAll,
// findAll), events/MesaTres (bring) y npcs/Visitor (sniffed: la petición "no uses el olfato").
import { Players } from '@rbxts/services';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { Digging } from 'game/server/economy/Digging';
import { Shop } from 'game/server/economy/Shop';
import { Run } from 'game/server/run/Run';
import type * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EcoLines } from 'game/shared/story/EcoLines';
import { Eco } from './Eco';

const TICK = 0.4;

class CompanionSystem {
  // El jugador usó el olfato de su Eco (F).
  readonly sniffed = new Signal<[player: Player]>();
  // Gancho para el ladrido de Eco en modo difícil (EcoBark).
  barkHandler?: (player: Player, target: Vector3) => void;
  private readonly ecos = new Map<Player, Eco>();
  private chatty = false; // Día tranquilo: habla más

  getEco(player: Player): Eco | undefined {
    return this.ecos.get(player);
  }

  // Sube una etapa de deformidad (al escapar de la alcantarilla).
  deform(player: Player) {
    this.ecos.get(player)?.deform();
  }

  setChatty(on: boolean) {
    this.chatty = on;
  }

  // Eco se pierde: todos los Ecos (menos los huecos) amanecen lejos.
  loseAll() {
    for (const [, eco] of this.ecos) {
      eco.lose();
    }
  }

  found(player: Player) {
    this.ecos.get(player)?.found();
  }

  // Al terminar el día vuelven solos (aunque nadie los haya encontrado).
  findAll() {
    for (const [, eco] of this.ecos) {
      eco.comeBack();
    }
  }

  // Mesa para tres: Eco te trae algo, aunque no esté cerca (o no esté).
  bring(player: Player, tier: Config.ItemTier) {
    Digging.giveItem(player, tier);
    this.ecos.get(player)?.announceGift();
  }

  start() {
    Players.PlayerAdded.Connect((player) => this.addPlayer(player));
    for (const player of Players.GetPlayers()) {
      this.addPlayer(player);
    }
    Players.PlayerRemoving.Connect((player) => {
      this.ecos.get(player)?.removeBody();
      this.ecos.delete(player);
    });

    // Eco repite lo último que hiciste
    const remember = (player: Player, action: string) => {
      const eco = this.ecos.get(player);
      if (eco) {
        eco.lastAction = action;
      }
    };
    Remotes.Dig.onServer((player) => remember(player, EcoLines.actions.Dig));
    Remotes.AddMarker.onServer((player) => remember(player, EcoLines.actions.AddMarker));
    Shop.sold.connect((player) => remember(player, EcoLines.actions.Sell));
    Shop.bought.connect((player) => remember(player, EcoLines.actions.Buy));
    Remotes.MoonStare.onServer((player) => this.ecos.get(player)?.stareAtMoon());
    Remotes.EcoBark.onServer((player, x, y, z) => {
      if (typeIs(x, 'number') && typeIs(y, 'number') && typeIs(z, 'number') && this.barkHandler) {
        this.barkHandler(player, new Vector3(x, y, z));
      }
    });

    DayNight.dayStarted.connect(() => {
      const day = DayNight.getDay();
      for (const [, eco] of this.ecos) {
        eco.onDayStarted(day);
      }
    });
    DayNight.duskStarted.connect(() => {
      for (const [, eco] of this.ecos) {
        eco.onDusk();
      }
    });
    DayNight.nightStarted.connect(() => {
      for (const [, eco] of this.ecos) {
        eco.onNight();
      }
    });
    Run.restarted.connect(() => {
      for (const [player, eco] of this.ecos) {
        eco.removeBody();
        this.ecos.set(player, new Eco(player, this.sniffed));
      }
    });

    task.spawn(() => {
      for (;;) {
        task.wait(TICK);
        for (const [, eco] of this.ecos) {
          eco.update(this.chatty);
        }
      }
    });
  }

  private addPlayer(player: Player) {
    this.ecos.set(player, new Eco(player, this.sniffed));
    player.CharacterAdded.Connect((character) => {
      const humanoid = character.WaitForChild('Humanoid', 10);
      if (humanoid?.IsA('Humanoid')) {
        humanoid.Jumping.Connect((active) => {
          const eco = this.ecos.get(player); // puede ser otro tras una partida nueva
          if (active && eco) {
            eco.lastAction = EcoLines.jumped;
          }
        });
      }
      character.WaitForChild('HumanoidRootPart', 10);
      task.wait(0.5);
      this.ecos.get(player)?.spawn();
    });
    if (player.Character) {
      this.ecos.get(player)?.spawn();
    }
  }
}

export const Companion = new CompanionSystem();
