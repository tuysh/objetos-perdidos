// Finales (docs/diseno-loop.md, sección 10) y fin de partida.
//   Final 1 «Lo que tú perdiste»: entregar los 8 objetos. Después, voto: "El bucle sigue" (la
//     cuenta de noches sigue y vuelven 8 objetos) o volver al lobby.
//   Final 2 «Ahora te toca que te busquen»: los 8 + la Carta y el Ojo en la colección de alguien
//     presente + Verdad (Run.isTruth). Al entregar el 8.º aparecen en la mesa y se vota si
//     ponerlos; si falta Verdad, la mesa los rechaza y queda el Final 1.
//   Final 3 (secreto): lo dispara npcs/Visitor la Noche Roja con el visitante presente.
//   Fin de partida: todos con sus grietas abiertas (Death.allOut).
// Todo final guarda récord, contador y la última partida (para «El cuerpo con tu ropa») y manda
// la pantalla final (client/FinalUi). Textos: story/Endings.
import { Players, RunService, TeleportService, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { achievementById, modifiersFor } from 'common/shared/Catalog';
import { FRAGMENTS } from 'common/shared/Fragments';
import type { GameMode } from 'common/shared/GameMode';
import { Places } from 'common/shared/Places';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { Death } from 'game/server/run/Death';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { RunRecords } from 'game/server/run/RunRecords';
import { Vote } from 'game/server/run/Vote';
import { World } from 'game/server/world/World';
import * as ItemsLook from 'game/shared/appearances/Items';
import { type FinalKind, type FinalScreen, type HardFinalInfo, Remotes } from 'game/shared/Remotes';
import { Endings as Copy } from 'game/shared/story/Endings';
import { writeWorld } from 'game/shared/WorldState';

const LOOP_VOTE_DELAY = 14; // lo que tarda en escribirse la pantalla final
const FINAL3_LOBBY_DELAY = 25;
// Lo que manda el botón de la pantalla final (Remotes.FinalChoice)
const CHOICE_LOBBY = 'lobby';
const CHOICE_AGAIN = 'again';

// Lo llena HardServer: guarda el fantasma y arma «cómo te encontró». Se llama antes del récord.
let finalHook: ((player: Player, survived: number) => HardFinalInfo | undefined) | undefined;

export function setFinalHook(hook: (player: Player, survived: number) => HardFinalInfo | undefined) {
  finalHook = hook;
}

// Noches que aguantaron: la de hoy solo cuenta si ya amaneció.
// En el modo difícil el día k (antes de su noche) cuenta k - 1 noches, igual que el bono del amanecer
// (Nights.onDay). El modo normal conserva su cuenta de siempre.
function survivedNights(): number {
  if (Run.isHard()) {
    return math.max(0, DayNight.getDay() - 1);
  }
  return math.max(0, DayNight.getDay() - (DayNight.getPhase() === 'Night' ? 1 : 0));
}

// Pista en silueta del primer fragmento que le falta (la meta siguiente).
function nextFragmentHint(player: Player): string | undefined {
  // En duro no hay fragmentos (Run.fragment no da nada).
  if (!Run.rules().storyOn) {
    return undefined;
  }
  return FRAGMENTS.find((fragment) => !Collection.has(player, 'fragments', fragment.id))?.hint;
}

// El primer modificador que le falta desbloquear, y cómo.
function nextModifier(player: Player): FinalScreen['nextMod'] {
  // En duro los modificadores se eligen sin logro de desbloqueo.
  if (!Run.rules().modsNeedUnlock) {
    return undefined;
  }
  const modifier = modifiersFor(Run.mode()).find(
    (candidate) => !Collection.has(player, 'achievements', candidate.unlockedBy),
  );
  if (!modifier) {
    return undefined;
  }
  return {
    name: modifier.name,
    unlock: achievementById.get(modifier.unlockedBy)?.desc ?? modifier.unlockedBy,
  };
}

// ¿Alguien presente tiene la Carta y el Ojo en su colección?
function someoneHasLetterAndEye(): boolean {
  return Players.GetPlayers().some(
    (player) => Collection.has(player, 'fragments', 'carta') && Collection.has(player, 'fragments', 'ojo'),
  );
}

// Guarda lo de la partida de un jugador y le manda su pantalla final.
function finishFor(player: Player, kind: FinalKind, survived: number) {
  const profile = PlayerData.get(player);
  const hardInfo = Run.isHard() ? finalHook?.(player, survived) : undefined;
  // Cada modo tiene sus récords: una partida dura nunca toca los normales (RunRecords).
  const before = Collection.records(player, Run.mode()).best;
  RunRecords.final(player, survived);
  Collection.addCounter(player, 'runsFinished', 1);
  if (profile) {
    Collection.setLastRun(player, profile.money);
    if (profile.stats.deaths === 0 && kind !== 'gameover') {
      Collection.award(player, 'sin_morir');
    }
  }
  const text = Copy[kind];
  Remotes.Final.fireClient(player, {
    kind,
    title: text.title,
    lines: text.lines,
    continued: text.continued,
    night: survived,
    best: math.max(before, survived),
    newBest: survived > before,
    missing: math.max(0, before - survived),
    fragments: Collection.count(player, 'fragments'),
    totalFragments: FRAGMENTS.size(),
    hint: nextFragmentHint(player),
    nextMod: nextModifier(player),
    hard: Run.isHard() ? (hardInfo ?? {}) : undefined, // la pantalla final del modo difícil trae «Otra vez»
  });
}

class EndingsSystem {
  // Terminó la partida o se vio un final (métricas)
  readonly ended = new Signal<[kind: FinalKind]>();
  // Alguien pulsó «Otra vez» (métrica del modo difícil).
  readonly retried = new Signal();
  private ending = false; // hay una pantalla final en curso
  private lobbyTimer: thread | undefined; // la cuenta para volver al lobby; «Otra vez» la cancela

  // El modo se sabe antes de arrancar (main.server.ts). En el difícil entregar el 8.º objeto no
  // termina la partida (Sol muere y empieza la supervivencia): ese gancho lo conecta HardServer.
  start(mode: GameMode) {
    if (mode === 'normal') {
      Run.allDelivered.connect(() => this.onAllDelivered());
    }
    Death.allOut.connect(() => this.onAllOut());
    // Botón de la pantalla final: cualquiera puede pedir volver al lobby (o, en duro, otra vez)
    Remotes.FinalChoice.onServer((_player, choice) => this.onFinalChoice(choice));
  }

  private onFinalChoice(choice: unknown) {
    if (!typeIs(choice, 'string') || !this.ending) {
      return;
    }
    if (choice === CHOICE_LOBBY) {
      this.toLobby();
    } else if (choice === CHOICE_AGAIN && Run.isHard()) {
      // El primer jugador que pulsa «Otra vez» reinicia la partida para todos.
      this.retried.fire();
      this.restart();
      Remotes.FinalClosed.fireAll();
    }
  }

  // Vuelve al lobby dentro de `seconds`; si ya había una cuenta, la reemplaza.
  private scheduleLobby(seconds: number) {
    this.cancelLobby();
    this.lobbyTimer = task.delay(seconds, () => {
      this.lobbyTimer = undefined;
      this.toLobby();
    });
  }

  private cancelLobby() {
    if (this.lobbyTimer !== undefined) {
      task.cancel(this.lobbyTimer);
      this.lobbyTimer = undefined;
    }
  }

  // Volver a la sala de espera (o, en Studio / sin lobby publicado, empezar otra vez aquí).
  toLobby() {
    if (!RunService.IsStudio() && Places.LOBBY !== 0) {
      const [ok, problem] = pcall(() => TeleportService.TeleportAsync(Places.LOBBY, Players.GetPlayers()));
      if (ok) {
        return;
      }
      warn('[Endings] no se pudo volver al lobby:', problem);
    }
    this.restart();
  }

  // Partida nueva en este mismo servidor: todo desde la Noche 1.
  restart() {
    this.cancelLobby();
    this.ending = false;
    Run.restart();
    PlayerData.resetAll();
    Death.reset();
    DayNight.restart();
  }

  // Final 3: la Luna roja, el refugio se apaga y la manta jala a lo oscuro a quien le creyó. Termina la partida.
  final3(player: Player, visitor: Model) {
    // En duro la historia está cortada: no hay Final 3 (Run.rules().storyOn).
    if (this.ending || !Run.rules().storyOn) {
      return;
    }
    this.ending = true;
    World.setLights(false);
    writeWorld('RedMoon', true);
    const survived = survivedNights();
    Collection.award(player, 'final_3');
    Collection.giveSkin(player, 'manta');
    for (const other of Players.GetPlayers()) {
      finishFor(other, 'final3', survived);
    }
    task.spawn(() => {
      const root = player.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
      if (!root || !visitor.PrimaryPart) {
        return;
      }
      for (let step = 1; step <= 30 && visitor.Parent; step++) {
        const from = visitor.GetPivot().Position;
        visitor.PivotTo(CFrame.lookAt(from.Lerp(root.Position, 0.08), root.Position));
        task.wait(0.1);
      }
    });
    this.ended.fire('final3');
    this.scheduleLobby(FINAL3_LOBBY_DELAY);
  }

  private onAllDelivered() {
    if (this.ending) {
      return;
    }
    this.ending = true;
    if (!someoneHasLetterAndEye()) {
      this.finalWithLoopVote('final1');
      return;
    }
    // La Carta y el Ojo aparecen en la mesa
    const solTable = World.solTable;
    const shown = new Instance('Folder');
    shown.Name = 'CartaYOjo';
    shown.Parent = Workspace;
    if (solTable) {
      ItemsLook.build('Sobre', solTable.album.mul(new CFrame(-0.9, 0.05, -0.6)), 1.4, shown);
      ItemsLook.build('Canica', solTable.album.mul(new CFrame(0.9, 0.05, -0.6)), 1.6, shown);
    }
    const vote = Copy.placeVote;
    Vote.ask(vote.question, vote.options, solTable?.anchor.Position, 'keep', (choice) => {
      shown.Destroy();
      if (choice === 'place' && Run.isTruth()) {
        this.finalWithLoopVote('final2');
        return;
      }
      if (choice === 'place') {
        Remotes.Notify.fireAll(Copy.rejected);
      }
      this.finalWithLoopVote('final1');
    });
  }

  // Final 1 o 2: premios para todos, pantalla final y, después, el voto del bucle.
  private finalWithLoopVote(kind: 'final1' | 'final2') {
    const survived = survivedNights();
    for (const player of Players.GetPlayers()) {
      Collection.award(player, 'final_1');
      if (kind === 'final2') {
        Collection.award(player, 'final_2');
      }
      Collection.award(player, 'ocho');
      Collection.giveSkin(player, 'papel_verde');
      finishFor(player, kind, survived);
    }
    this.ended.fire(kind);
    task.delay(LOOP_VOTE_DELAY, () => {
      const vote = Copy.loopVote;
      Vote.ask(vote.question, vote.options, undefined, 'loop', (choice) => {
        this.ending = false;
        if (choice === 'lobby') {
          this.toLobby();
        } else {
          Run.loop();
          Remotes.Notify.fireAll(Copy.loopStart);
        }
      });
    });
  }

  private onAllOut() {
    if (this.ending) {
      return;
    }
    this.ending = true;
    const survived = survivedNights();
    for (const player of Players.GetPlayers()) {
      finishFor(player, 'gameover', survived);
    }
    this.ended.fire('gameover');
    this.scheduleLobby(Run.rules().gameOverLobbyDelay);
  }
}

export const Endings = new EndingsSystem();
