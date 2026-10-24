// Escondites y salidas del refugio en el modo difícil (docs/modo-dificil.md, secciones 7, 12 y 13).
// 3 escondites dentro del refugio (armario, escritorio, ducto) y 2 salidas (ventana, trampilla).
// Regla de justicia: nunca se rompe ni se aprende el último escondite libre.
// Anti-campeo: a los 45 s el hijo empieza a olfatear cerca; a los 60 s lo revisa y golpea.
import { Players, RunService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { livingRoot } from 'game/server/economy/digging/Field';
import { Presence } from 'game/server/hard/Presence';
import { Intel } from 'game/server/hard/hunt/Intel';
import { Run } from 'game/server/run/Run';
import { addPrompt, onFloor } from 'game/server/world/refuge/RefugeKit';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as HardRefuge from 'game/shared/appearances/HardRefuge';
import * as Config from 'game/shared/Config';
import { HardStory } from 'game/shared/story/hard/HardStory';

const H = Config.HardMode;

// Adónde da cada salida (relativo al centro del refugio, fuera del borde de REFUGE_RADIUS).
const WINDOW_EXIT_OFFSET = new Vector3(0, 0, -36);
const TRAPDOOR_EXIT_OFFSET = new Vector3(36, 0, 22);
const EXIT_STAND_HEIGHT = 3; // el HumanoidRootPart queda a esta altura sobre el suelo al salir
const FRONT_EXIT_DIST = 3; // studs delante de la pieza donde se deja al que sale de un escondite
const FRONT_EXIT_HEIGHT = 1.5;

export type HideoutKind = 'closet' | 'desk' | 'duct' | 'field';
export type ExitKind = 'window' | 'trapdoor';

export interface Hideout {
  id: string;
  kind: HideoutKind;
  position: Vector3;
  inside: Vector3;
  exit: Vector3; // por dónde sale el ocupante: delante de la pieza, nunca dentro de su geometría
  anchorPart: BasePart;
  model: Instance;
  prompt: ProximityPrompt;
  broken: boolean;
  uses: number;
  occupiedBy?: Player;
  enteredAt?: number;
  hunterSince?: number; // desde cuándo hay un hijo dentro del alcance de su respiración
  isShelter: boolean;
}

export interface ShelterExit {
  id: string;
  kind: ExitKind;
  position: Vector3;
  destination: Vector3;
  anchorPart: BasePart;
  model: Instance;
  prompt: ProximityPrompt;
  usedNight?: number;
}

class HideoutSystem {
  readonly used = new Signal<[id: string, player: Player]>();
  readonly broken = new Signal<[id: string]>();

  private started = false;
  private folder?: Folder;
  private readonly hideouts = new Map<string, Hideout>();
  private readonly exits = new Map<string, ShelterExit>();
  private isLearnedHook: (id: string) => boolean = () => false;
  // Los pone HardServer (Hideouts no importa a HardHunt: sería un ciclo). Sin hijo cerca no hay golpe.
  private hunterNearHook: (position: Vector3) => boolean = () => false;
  private hunterStrikeHook: (player: Player) => boolean = () => false;
  private nextFieldId = 1;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    this.buildRefuge();
    Run.restarted.connect(() => this.reset());
    this.watchPlayers();
    task.spawn(() => this.antiCampLoop());
    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  setIsLearnedHook(hook: (id: string) => boolean) {
    this.isLearnedHook = hook;
  }

  setHunterHooks(near: (position: Vector3) => boolean, strike: (player: Player) => boolean) {
    this.hunterNearHook = near;
    this.hunterStrikeHook = strike;
  }

  // --- Posiciones y consultas públicas ---

  position(id: string): Vector3 | undefined {
    return this.hideouts.get(id)?.position;
  }

  get(id: string): Hideout | undefined {
    return this.hideouts.get(id);
  }

  // Escondites del refugio que siguen en pie (§13: siempre queda al menos uno).
  shelterStanding(): number {
    let count = 0;
    for (const [, hideout] of this.hideouts) {
      if (hideout.isShelter && !hideout.broken) {
        count += 1;
      }
    }
    return count;
  }

  // Salidas que esta noche todavía no se usaron.
  freeExits(): number {
    const night = DayNight.getDay();
    let count = 0;
    for (const [, exit] of this.exits) {
      if (exit.usedNight !== night) {
        count += 1;
      }
    }
    return count;
  }

  all(): Hideout[] {
    const list: Hideout[] = [];
    for (const [_, h] of this.hideouts) {
      list.push(h);
    }
    return list;
  }

  occupied(): { hideout: Hideout; player: Player }[] {
    const list: { hideout: Hideout; player: Player }[] = [];
    for (const [_, h] of this.hideouts) {
      if (h.occupiedBy) {
        list.push({ hideout: h, player: h.occupiedBy });
      }
    }
    return list;
  }

  // --- Reglas de justicia (§13) ---

  // No se puede romper si es el último escondite libre del refugio.
  canBreak(id: string): boolean {
    const target = this.hideouts.get(id);
    if (!target || target.broken) {
      return false;
    }
    if (!target.isShelter) {
      return true;
    }
    let unbrokenShelterCount = 0;
    for (const [_, h] of this.hideouts) {
      if (h.isShelter && !h.broken) {
        unbrokenShelterCount += 1;
      }
    }
    return unbrokenShelterCount > 1;
  }

  // No se puede aprender si es el último escondite sin romper y sin aprender.
  canLearn(id: string): boolean {
    const target = this.hideouts.get(id);
    if (!target || target.broken) {
      return false;
    }
    if (!target.isShelter) {
      return true;
    }
    let unlearnedCount = 0;
    for (const [_, h] of this.hideouts) {
      if (h.isShelter && !h.broken && !this.isLearnedHook(h.id)) {
        unlearnedCount += 1;
      }
    }
    return unlearnedCount > 1;
  }

  breakHideout(id: string): boolean {
    const target = this.hideouts.get(id);
    if (!target || target.broken || !this.canBreak(id)) {
      return false;
    }
    target.broken = true;
    target.prompt.Enabled = false;
    if (target.occupiedBy) {
      this.unhide(target);
    }
    HardRefuge.breakHideoutVisuals(target.model);
    this.broken.fire(id);
    return true;
  }

  break(id: string): boolean {
    return this.breakHideout(id);
  }

  // --- Escondites de campo (carta del mazo) ---

  spawnField(position: Vector3): string {
    const id = `field_${this.nextFieldId++}`;
    if (!this.folder) {
      this.folder = new Instance('Folder');
      this.folder.Name = 'HardHideouts';
      this.folder.Parent = Workspace;
    }
    const cf = new CFrame(position);
    const anchor = HardRefuge.fieldHideout(cf, this.folder);
    const prompt = addPrompt(
      anchor,
      HardStory.hidePrompt,
      (player) => this.onPromptTriggered(id, player),
      Enum.KeyCode.E,
    );
    const hideout: Hideout = {
      id,
      kind: 'field',
      position,
      inside: position.add(new Vector3(0, 1.2, 0)),
      exit: position.add(new Vector3(0, FRONT_EXIT_HEIGHT, 0)),
      anchorPart: anchor,
      model: anchor.Parent ?? anchor,
      prompt,
      broken: false,
      uses: 0,
      isShelter: false,
    };
    this.hideouts.set(id, hideout);
    return id;
  }

  removeField(id: string) {
    const target = this.hideouts.get(id);
    if (target && !target.isShelter) {
      if (target.occupiedBy) {
        this.unhide(target);
      }
      target.model.Destroy();
      this.hideouts.delete(id);
      this.broken.fire(id); // Learning olvida el hábito de un escondite que ya no existe
    }
  }

  // --- Construcción del refugio ---

  private buildRefuge() {
    this.folder?.Destroy();
    this.hideouts.clear();
    this.exits.clear();

    const folder = new Instance('Folder');
    folder.Name = 'HardHideouts';
    folder.Parent = Workspace;
    this.folder = folder;

    // 1. Armario (-24, -8)
    const closetCf = onFloor(-24, -8);
    const closetAnchor = HardRefuge.closet(closetCf, folder);
    this.registerShelterHideout(
      'closet',
      'closet',
      closetCf,
      closetCf.Position.add(closetCf.LookVector.mul(-0.5)).add(new Vector3(0, 1.5, 0)),
      closetAnchor,
    );

    // 2. Escritorio (22, -12)
    const deskCf = onFloor(22, -12);
    const deskAnchor = HardRefuge.desk(deskCf, folder);
    this.registerShelterHideout(
      'desk',
      'desk',
      deskCf,
      deskCf.Position.add(deskCf.LookVector.mul(-0.4)).add(new Vector3(0, 1.0, 0)),
      deskAnchor,
    );

    // 3. Ducto (-20, 20)
    const ductCf = onFloor(-20, 20);
    const ductAnchor = HardRefuge.duct(ductCf, folder);
    this.registerShelterHideout(
      'duct',
      'duct',
      ductCf,
      ductCf.Position.add(ductCf.LookVector.mul(-0.6)).add(new Vector3(0, 0.8, 0)),
      ductAnchor,
    );

    // Salida 1: Ventana trasera (0, -27)
    const windowCf = onFloor(0, -27);
    const windowAnchor = HardRefuge.rearWindow(windowCf, folder);
    const windowDest = Config.REFUGE_CENTER.add(WINDOW_EXIT_OFFSET);
    this.registerExit('window', 'window', windowCf.Position, windowDest, windowAnchor);

    // Salida 2: Trampilla (22, 18)
    const trapCf = onFloor(22, 18);
    const trapAnchor = HardRefuge.trapdoor(trapCf, folder);
    const trapDest = Config.REFUGE_CENTER.add(TRAPDOOR_EXIT_OFFSET);
    this.registerExit('trapdoor', 'trapdoor', trapCf.Position, trapDest, trapAnchor);
  }

  private registerShelterHideout(
    id: string,
    kind: HideoutKind,
    cf: CFrame,
    inside: Vector3,
    anchor: BasePart,
  ) {
    // onFloor() mira hacia el centro del refugio: por ahí dan las puertas y la rejilla.
    const exit = cf.Position.add(cf.LookVector.mul(FRONT_EXIT_DIST)).add(
      new Vector3(0, FRONT_EXIT_HEIGHT, 0),
    );
    const prompt = addPrompt(
      anchor,
      HardStory.hidePrompt,
      (player) => this.onPromptTriggered(id, player),
      Enum.KeyCode.E,
    );
    const hideout: Hideout = {
      id,
      kind,
      position: cf.Position,
      inside,
      exit,
      anchorPart: anchor,
      model: anchor.Parent ?? anchor,
      prompt,
      broken: false,
      uses: 0,
      isShelter: true,
    };
    this.hideouts.set(id, hideout);
  }

  private registerExit(
    id: string,
    kind: ExitKind,
    position: Vector3,
    destination: Vector3,
    anchor: BasePart,
  ) {
    const prompt = addPrompt(
      anchor,
      HardStory.leavePrompt,
      (player) => this.useExit(id, player),
      Enum.KeyCode.E,
    );
    const exit: ShelterExit = {
      id,
      kind,
      position,
      destination,
      anchorPart: anchor,
      model: anchor.Parent ?? anchor,
      prompt,
    };
    this.exits.set(id, exit);
  }

  // --- Lógica de uso ---

  private onPromptTriggered(id: string, player: Player) {
    const hideout = this.hideouts.get(id);
    if (!hideout) {
      return;
    }
    if (hideout.occupiedBy === player) {
      this.unhide(hideout);
    } else if (!hideout.occupiedBy && !hideout.broken) {
      this.hide(hideout, player);
    }
  }

  private hide(hideout: Hideout, player: Player) {
    const root = livingRoot(player);
    if (!root || hideout.broken || hideout.occupiedBy) {
      return;
    }
    // Los prompts del refugio alcanzan 10 studs: desde fuera no se puede saltar la puerta.
    if (hideout.isShelter && !Config.isInRefuge(root.Position)) {
      return;
    }
    hideout.occupiedBy = player;
    hideout.enteredAt = os.clock();
    hideout.uses += 1;

    root.CFrame = new CFrame(hideout.inside).mul(CFrame.Angles(0, math.rad(180), 0));
    root.Anchored = true;
    Presence.setHidden(player, hideout.id);
    hideout.prompt.ActionText = HardStory.leavePrompt;
    this.used.fire(hideout.id, player);
  }

  private unhide(hideout: Hideout) {
    const player = hideout.occupiedBy;
    if (!player) {
      return;
    }
    hideout.occupiedBy = undefined;
    hideout.enteredAt = undefined;
    hideout.hunterSince = undefined;
    hideout.prompt.ActionText = HardStory.hidePrompt;
    Presence.setHidden(player, undefined);
    Intel.clearSniff();

    const root = livingRoot(player);
    if (root) {
      root.Anchored = false;
      root.CFrame = new CFrame(hideout.exit);
    }
  }

  private useExit(id: string, player: Player) {
    const exit = this.exits.get(id);
    if (!exit) {
      return;
    }
    // «Una vez por noche»: solo cuentan los usos de noche (el día N y la noche N comparten número).
    const night = DayNight.getPhase() === 'Night' ? DayNight.getDay() : undefined;
    if (night !== undefined && exit.usedNight === night) {
      return;
    }
    const root = livingRoot(player);
    if (!root || !Config.isInRefuge(root.Position)) {
      return;
    }
    exit.usedNight = night ?? exit.usedNight;
    const ground = TerrainGen.groundAt(exit.destination.X, exit.destination.Z);
    root.CFrame = new CFrame(exit.destination.X, ground + EXIT_STAND_HEIGHT, exit.destination.Z);
    // El ruido de la puerta lo hace Presence al cruzar el borde del refugio (doc §5): aquí no se repite.
  }

  // --- Bucle anti-campeo (0.5 s) ---

  // Solo de noche: de día no hay hijo que revise nada. A los HIDE_MAX_TIME s huele; a los
  // HIDE_CHECK_TIME s lo revisa, y el golpe solo sale si un hijo está cerca (§12, §13).
  private antiCampLoop() {
    while (true) {
      task.wait(H.HIDE_CHECK_TICK);
      if (DayNight.getPhase() !== 'Night') {
        continue;
      }
      const now = os.clock();
      for (const [_, hideout] of this.hideouts) {
        if (!hideout.occupiedBy || hideout.enteredAt === undefined) {
          continue;
        }
        const duration = now - hideout.enteredAt;
        if (duration >= H.HIDE_CHECK_TIME) {
          this.checkCamper(hideout, now);
        } else if (duration >= H.HIDE_MAX_TIME) {
          Intel.sniffAt(hideout.inside);
        }
      }
    }
  }

  // Revisa el escondite por exceso de tiempo: sin hijo cerca no pasa nada, y con uno debe llevar
  // SIGNAL_MIN_TIME s oyéndose (su respiración) antes del golpe.
  private checkCamper(hideout: Hideout, now: number) {
    if (!this.hunterNearHook(hideout.inside)) {
      hideout.hunterSince = undefined;
      return;
    }
    if (hideout.hunterSince === undefined) {
      hideout.hunterSince = now;
    }
    if (now - hideout.hunterSince >= H.SIGNAL_MIN_TIME) {
      this.strikeCamper(hideout);
    }
  }

  // Saca al jugador y el hijo asesta el golpe (con el tope de un golpe cada 6 s de HardHunt).
  private strikeCamper(hideout: Hideout) {
    const player = hideout.occupiedBy;
    if (!player || !this.hunterStrikeHook(player)) {
      return;
    }
    this.unhide(hideout);
    Intel.clearSniff();

    const root = player.Character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    if (root) {
      Sfx.at(root, 'son.growl', { volume: 2 });
    }
  }

  private watchPlayers() {
    const hook = (player: Player) => {
      player.CharacterRemoving.Connect(() => {
        for (const [_, h] of this.hideouts) {
          if (h.occupiedBy === player) {
            this.unhide(h);
          }
        }
      });
    };
    for (const player of Players.GetPlayers()) {
      hook(player);
    }
    Players.PlayerAdded.Connect(hook);
    Players.PlayerRemoving.Connect((player) => {
      for (const [_, h] of this.hideouts) {
        if (h.occupiedBy === player) {
          this.unhide(h);
        }
      }
    });
  }

  private reset() {
    Intel.clearSniff();
    this.buildRefuge();
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardHideouts?: () => void };
    globals.hardHideouts = () => {
      print(`=== [Hard Hideouts (${this.hideouts.size()})] ===`);
      for (const [id, h] of this.hideouts) {
        print(
          `  ${id}: usos ${h.uses}, roto: ${h.broken}, ocupado: ${h.occupiedBy?.Name ?? 'nadie'}, canBreak: ${this.canBreak(id)}, canLearn: ${this.canLearn(id)}`,
        );
      }
    };
  }
}

export const Hideouts = new HideoutSystem();
