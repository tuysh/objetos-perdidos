// HardShelter (docs/modo-dificil.md, sección 7): en la Fase 2 el refugio ya no es seguro.
// Al atardecer calcula la probabilidad de irrupción (80 % base menos las mejoras instaladas,
// más el aprendizaje 'te encierras'). Si sale, avisa con sirena, parpadeos y 'Esta noche puede entrar'.
// Durante la noche programa la entrada del hijo con alarma 5 s antes y llamada a HardHunt.breach.
// También provee el gancho crackHook a Death para agrietar partes del refugio y autocurarlas tras 3 noches limpias.

import { Players, RunService } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Death } from 'game/server/run/Death';
import { PlayerData, type PlayerProfile } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { World } from 'game/server/world/World';
import { HardHunt } from 'game/server/hard/hunt/HardHunt';
import { Intel } from 'game/server/hard/hunt/Intel';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { SystemLines as Lines } from 'game/shared/story/SystemLines';

const H = Config.HardMode;

class HardShelterSystem {
  private started = false;
  private phaseId = 0;
  private mayEnterTonight = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;

    // Gancho de muerte para agrietar mejoras propias o mejoras duras del refugio
    Death.crackHook = (profile) => this.onPlayerDied(profile);

    DayNight.duskStarted.connect(() => this.onDusk());
    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.dayStarted.connect(() => this.onDay());
    Run.restarted.connect(() => this.reset());

    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  isBreachingTonight(): boolean {
    return this.mayEnterTonight;
  }

  // Atardecer de Fase 2: cálculo de probabilidad de irrupción
  private onDusk() {
    if (!Run.isHard() || !Run.isSurvival()) {
      this.mayEnterTonight = false;
      return;
    }

    const night = DayNight.getDay();
    // Suma de reducciones de mejoras duras instaladas ('owned' resta su valor completo, 'cracked' la mitad)
    let reductionSum = 0;
    for (const [id, upgradeData] of pairs(H.SHELTER_UPGRADES)) {
      const state = World.partState(id as string);
      const reduction = upgradeData[1];
      if (state === 'owned') {
        reductionSum += reduction;
      } else if (state === 'cracked') {
        reductionSum += reduction / 2;
      }
    }

    const campBonus = Intel.campBonus() ?? 0;
    const base = H.SHELTER_BREACH_BASE;
    const chance = math.clamp(base - reductionSum + campBonus, H.SHELTER_BREACH_MIN, 1.0);

    const rng = Run.rng('breach', night);
    const roll = rng.NextNumber();
    this.mayEnterTonight = roll < chance;

    if (this.mayEnterTonight) {
      Nights.announcers.push(() => HardStory.shelterMayEnter);

      // Alarma sonora y sirena visual de advertencia
      World.flashSirenAlways();

      // 3 parpadeos de las luces del refugio
      task.spawn(() => {
        for (let i = 0; i < 3; i++) {
          task.wait(0.35);
          World.setLights(false);
          task.wait(0.35);
          World.setLights(true);
        }
      });
    }
  }

  // Inicio de la noche: programación del momento de irrupción
  private onNight() {
    this.phaseId += 1;
    const phaseId = this.phaseId;

    if (!Run.isHard() || !Run.isSurvival() || !this.mayEnterTonight) {
      return;
    }

    // Ofrenda u otros eventos pueden prohibir la entrada
    if (Run.nightFlags.noEntry) {
      return;
    }

    const night = DayNight.getDay();
    const rng = Run.rng('breach_window', night);
    const windowMin = H.BREACH_WINDOW[0];
    const windowMax = H.BREACH_WINDOW[1];
    const fraction = rng.NextNumber() * (windowMax - windowMin) + windowMin;
    const nightDuration = Run.rules().nightLength(night);
    const entryDelay = math.max(Config.ALARM_WARNING + 1, nightDuration * fraction);

    // Alarma 5 s antes de la irrupción
    task.delay(entryDelay - Config.ALARM_WARNING, () => {
      if (!this.isNight(phaseId) || Run.nightFlags.noEntry) {
        return;
      }
      World.alarm(HardStory.shelterBreachAlarm);
      Remotes.Notify.fireAll(HardStory.shelterBreachAlarm);
    });

    // Irrupción del hijo al refugio
    task.delay(entryDelay, () => {
      if (!this.isNight(phaseId) || Run.nightFlags.noEntry) {
        return;
      }
      HardHunt.breach(Config.BREACH_DURATION);
      const center = Config.REFUGE_CENTER;
      Sfx.at(new Vector3(center.X, 0, center.Z), 'door.open', { volume: 1.5, maxDistance: 120 });
      Remotes.Notify.fireAll(HardStory.doorKnock);
    });
  }

  private onDay() {
    this.phaseId += 1;
    this.mayEnterTonight = false;
    this.healRefugeCracks();
  }

  // Gancho para que la muerte agriete mejoras del jugador o del refugio proporcionalmente
  private onPlayerDied(profile: PlayerProfile): { id: string; message: string } | undefined {
    // Candidatos del jugador (mejoras con nivel > 0 que no estén ya agrietadas)
    const playerCandidates = Config.UPGRADE_ORDER.filter(
      (id) => (profile.upgrades[id] ?? 0) > 0 && !profile.cracked.has(id),
    );
    // Candidatos de mejoras duras del refugio que estén actualmente 'owned'
    const refugeCandidates = Config.HARD_PART_ORDER.filter((id) => World.partState(id) === 'owned');

    const total = playerCandidates.size() + refugeCandidates.size();
    if (total === 0) {
      return undefined;
    }

    const pick = math.random(0, total - 1);
    if (pick < playerCandidates.size()) {
      const id = playerCandidates[pick];
      profile.cracked.add(id);
      return { id, message: Lines.death.cracked(Config.UPGRADES[id].name) };
    }

    const refugeId = refugeCandidates[pick - playerCandidates.size()];
    World.crack(refugeId);
    return { id: refugeId, message: Lines.death.cracked(Config.REFUGE_PARTS[refugeId].name) };
  }

  // Autocuración: tras 3 noches seguidas sin capturas, las partes duras del refugio se reparan solas
  private healRefugeCracks() {
    let maxClean = 0;
    for (const player of Players.GetPlayers()) {
      const profile = PlayerData.get(player);
      if (profile && profile.cleanNights > maxClean) {
        maxClean = profile.cleanNights;
      }
    }

    if (maxClean >= H.CRACK_SELF_HEAL_NIGHTS) {
      let healedAny = false;
      for (const id of Config.HARD_PART_ORDER) {
        if (World.partState(id) === 'cracked') {
          World.repair(id);
          healedAny = true;
        }
      }
      if (healedAny) {
        Remotes.Notify.fireAll(HardStory.refugeHealed);
      }
    }
  }

  private isNight(phaseId: number): boolean {
    return this.phaseId === phaseId && DayNight.getPhase() === 'Night';
  }

  private reset() {
    this.phaseId += 1;
    this.mayEnterTonight = false;
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as {
      hardBreach?: (force?: boolean) => void;
    };
    globals.hardBreach = (force = true) => {
      this.mayEnterTonight = force;
      print(`[HardShelter] mayEnterTonight fijado a: ${force}`);
    };
  }
}

export const HardShelter = new HardShelterSystem();
