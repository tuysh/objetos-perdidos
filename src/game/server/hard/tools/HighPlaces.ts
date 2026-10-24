// Lugares altos del modo difícil (tools/):
// 3 lugares fijos en el terreno + la Torre del refugio si está comprada.
// Marcados con 'escalera' en el mapa (MapIcons).
// El cazador no sube; aguanta 40 s (crujido) y a los 60 s cede y te tira.
// No se puede usar el mismo lugar dos noches seguidas.
import { Players, Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Sfx from 'common/shared/Sfx';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import { World } from 'game/server/world/World';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { onWorldChanged, writePlayer } from 'game/shared/WorldState';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { Learning } from '../heat/Learning';

const H = Config.HardMode;
const FIXED_LOCATIONS = [new Vector2(140, 160), new Vector2(-180, 120), new Vector2(-120, -180)];

export interface HighPlace {
  id: string;
  kind: 'fixed' | 'tower';
  model: Model;
  platform: BasePart;
  basePos: Vector3;
  topPos: Vector3;
  holder?: Player;
  since?: number;
  warned?: boolean;
  lastNightUsed?: number;
  broken: boolean;
}

class HighPlaceSystem {
  private places = new Map<string, HighPlace>();
  private placesFolder?: Folder;
  private timerRunning = false;

  start() {
    this.setupPlaces();

    if (!this.timerRunning) {
      this.timerRunning = true;
      task.spawn(() => this.runHoldTimer());
    }

    const hookPlayer = (player: Player) => {
      player.CharacterAdded.Connect(() => {
        writePlayer(player, 'HighOn', undefined);
        this.clearHolder(player);
      });
    };
    for (const player of Players.GetPlayers()) {
      hookPlayer(player);
    }
    Players.PlayerAdded.Connect(hookPlayer);
    Players.PlayerRemoving.Connect((player) => this.clearHolder(player));

    DayNight.dayStarted.connect(() => {
      // Al amanecer repara los lugares rotos
      for (const [, place] of this.places) {
        place.broken = false;
        place.warned = false;
      }
    });

    onWorldChanged('Part_Torre', (state) => {
      if (state === 'owned' && !this.places.has('tower')) {
        this.buildTower();
      }
    });

    Run.restarted.connect(() => {
      this.reset();
      this.setupPlaces();
    });
  }

  private clearHolder(player: Player) {
    for (const [, place] of this.places) {
      if (place.holder === player) {
        place.holder = undefined;
        place.since = undefined;
      }
    }
  }

  private setupPlaces() {
    this.placesFolder?.Destroy();
    this.placesFolder = new Instance('Folder');
    this.placesFolder.Name = 'HighPlaces';
    this.placesFolder.Parent = Workspace;

    // 3 lugares altos fijos
    for (let i = 0; i < FIXED_LOCATIONS.size(); i++) {
      const loc = FIXED_LOCATIONS[i];
      const id = `high_fixed_${i + 1}`;
      this.buildStructure(id, 'fixed', loc.X, loc.Y, 15);
    }

    // Si la torre ya está comprada
    if (World.partState('Torre') === 'owned') {
      this.buildTower();
    }
  }

  private buildTower() {
    if (this.places.has('tower')) {
      return;
    }
    // Torre junto al refugio (borde este)
    this.buildStructure('tower', 'tower', 28, 0, 16);
  }

  private buildStructure(id: string, kind: 'fixed' | 'tower', x: number, z: number, height: number) {
    if (!this.placesFolder) {
      return;
    }
    const groundY = TerrainGen.groundAt(x, z);
    const basePos = new Vector3(x, groundY + 1, z);
    const topPos = new Vector3(x, groundY + height + 1, z);

    const model = new Instance('Model');
    model.Name = id;
    model.Parent = this.placesFolder;

    // 4 postes de soporte
    const postColor = Color3.fromRGB(120, 95, 70);
    const postSize = new Vector3(0.8, height, 0.8);
    const halfW = 3.5;
    const offsets = [
      new Vector3(-halfW, height / 2, -halfW),
      new Vector3(halfW, height / 2, -halfW),
      new Vector3(-halfW, height / 2, halfW),
      new Vector3(halfW, height / 2, halfW),
    ];
    for (const off of offsets) {
      LowPoly.part(
        {
          Color: postColor,
          Material: Enum.Material.Wood,
          Parent: model,
        },
        {
          Size: postSize,
          CFrame: new CFrame(new Vector3(x, groundY, z).add(off)),
          Anchored: true,
        },
      );
    }

    // Plataforma superior
    const platform = LowPoly.part(
      {
        Color: Color3.fromRGB(150, 120, 85),
        Material: Enum.Material.WoodPlanks,
        Parent: model,
      },
      {
        Name: 'Platform',
        Size: new Vector3(8, 1, 8),
        CFrame: new CFrame(new Vector3(x, groundY + height, z)),
        Anchored: true,
      },
    );
    model.PrimaryPart = platform;

    // Marcador en el mapa
    MapIcons.add(platform, 'escalera');

    // Prompt en la base para Subir
    const basePart = LowPoly.part(
      {
        Transparency: 1,
        CanCollide: false,
        Parent: model,
      },
      {
        Name: 'BaseTrigger',
        Size: new Vector3(3, 3, 3),
        CFrame: new CFrame(basePos),
        Anchored: true,
      },
    );

    const upPrompt = new Instance('ProximityPrompt');
    upPrompt.ActionText = 'Subir';
    upPrompt.ObjectText = kind === 'tower' ? 'Torre de vigilancia' : 'Lugar alto';
    upPrompt.KeyboardKeyCode = Enum.KeyCode.E;
    upPrompt.HoldDuration = 0;
    upPrompt.MaxActivationDistance = 9;
    upPrompt.Parent = basePart;

    upPrompt.Triggered.Connect((player) => this.climbUp(player, id));

    // Prompt arriba para Bajar
    const downPrompt = new Instance('ProximityPrompt');
    downPrompt.ActionText = 'Bajar';
    downPrompt.ObjectText = kind === 'tower' ? 'Torre de vigilancia' : 'Lugar alto';
    downPrompt.KeyboardKeyCode = Enum.KeyCode.E;
    downPrompt.HoldDuration = 0;
    downPrompt.MaxActivationDistance = 9;
    downPrompt.Parent = platform;

    downPrompt.Triggered.Connect((player) => this.climbDown(player, id));

    const highPlace: HighPlace = {
      id,
      kind,
      model,
      platform,
      basePos,
      topPos,
      broken: false,
    };
    this.places.set(id, highPlace);
  }

  private climbUp(player: Player, id: string) {
    const place = this.places.get(id);
    if (!place) {
      return;
    }
    const currentNight = DayNight.getDay();

    if (place.broken) {
      Remotes.Notify.fireClient(player, 'La estructura está rota por esta noche.');
      return;
    }
    if (place.holder !== undefined && place.holder !== player) {
      Remotes.Notify.fireClient(player, 'La plataforma ya está ocupada.');
      return;
    }
    // Si se usó la noche anterior: rechaza con aviso
    if (
      place.lastNightUsed !== undefined &&
      place.lastNightUsed === currentNight - 1 &&
      DayNight.getPhase() === 'Night'
    ) {
      Remotes.Notify.fireClient(player, 'El hijo vigila este lugar desde anoche...');
      return;
    }

    const character = player.Character;
    const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    if (!character || !root) {
      return;
    }

    // Teletransporte arriba
    root.CFrame = new CFrame(place.topPos);
    writePlayer(player, 'HighOn', place.id);
    Learning.noteHighPlace(place.id);

    place.holder = player;
    place.since = os.clock();
    place.warned = false;
    place.lastNightUsed = currentNight;

    Sfx.at(place.topPos, 'step.wood', { volume: 0.8, maxDistance: 30 });
  }

  private climbDown(player: Player, id: string) {
    const place = this.places.get(id);
    if (!place) {
      return;
    }

    const character = player.Character;
    const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    if (!character || !root) {
      return;
    }

    root.CFrame = new CFrame(place.basePos);
    writePlayer(player, 'HighOn', undefined);

    if (place.holder === player) {
      place.holder = undefined;
      place.since = undefined;
    }

    Sfx.at(place.basePos, 'step.wood', { volume: 0.8, maxDistance: 30 });
  }

  // Temporizador por ocupante: a los 40 s cruje, a los 60 s cede y te tira
  private runHoldTimer() {
    for (;;) {
      task.wait(0.5);
      const now = os.clock();

      for (const [, place] of this.places) {
        if (!place.holder || place.since === undefined) {
          continue;
        }

        const player = place.holder;
        if (!player.IsDescendantOf(Workspace.Parent!)) {
          place.holder = undefined;
          continue;
        }
        const character = player.Character;
        const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
        if (!character || !root) {
          place.holder = undefined;
          continue;
        }

        const elapsed = now - place.since;
        if (elapsed >= H.HIGH_HOLD_TIME && !place.warned) {
          place.warned = true;
          Sfx.at(place.topPos, 'door.open', { volume: 0.9, speed: 1.6, maxDistance: 60 });
          Remotes.Notify.fireClient(player, 'La estructura cruje...');
        }

        if (elapsed >= H.HIGH_FALL_TIME) {
          place.holder = undefined;
          place.broken = true;

          // Teletransporta al suelo sin daño
          root.CFrame = new CFrame(place.basePos);
          writePlayer(player, 'HighOn', undefined);

          Sfx.at(place.basePos, 'door.open', { volume: 1, speed: 0.8, maxDistance: 80 });
          Remotes.Notify.fireClient(player, 'La estructura ha cedido.');
        }
      }
    }
  }

  // Rompe un lugar alto intacto al azar (usado por el Hijo Mayor).
  breakOne(night: number): boolean {
    const intact: HighPlace[] = [];
    for (const [, place] of this.places) {
      if (!place.broken) {
        intact.push(place);
      }
    }
    if (intact.size() === 0) {
      return false;
    }
    const rng = Run.rng('break_high', night);
    const chosen = intact[rng.NextInteger(0, intact.size() - 1)];
    chosen.broken = true;

    if (chosen.holder) {
      const player = chosen.holder;
      const character = player.Character;
      const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
      chosen.holder = undefined;
      chosen.since = undefined;
      if (root) {
        root.CFrame = new CFrame(chosen.basePos);
        writePlayer(player, 'HighOn', undefined);
      }
      Remotes.Notify.fireClient(player, HardStory.highPlaceBroken);
    }

    Sfx.at(chosen.basePos, 'door.open', { volume: 1, speed: 0.8, maxDistance: 80 });
    return true;
  }

  reset() {
    this.placesFolder?.Destroy();
    this.placesFolder = undefined;
    for (const [, place] of this.places) {
      place.holder = undefined;
      place.since = undefined;
    }
    this.places.clear();
    for (const player of Players.GetPlayers()) {
      writePlayer(player, 'HighOn', undefined);
    }
  }
}

export const HighPlaces = new HighPlaceSystem();
