// Destellos y marcas en el campo (solo los ve quien los mira: hay que hablar para ubicar algo).
//   Destello (Remotes.Beacon): un brillo breve, como una estrella, hacia un objeto perdido.
//     style.bright = el real (los falsos de la Noche de Ecos son más tenues)
//     style.long   = Noche Ciega: dura el doble     style.sound = Noche Silenciosa: suena una nota
//   Marca fija (Remotes.Marker): un bulto, una parte robada o el sobre del Cartero. Sin position se quita.
//   Lámpara nivel 3: resalta los objetos sueltos cercanos.
import { Players, TweenService, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { type BeaconStyle, type FixedMarker, Remotes } from 'game/shared/Remotes';
import { readPlayer } from 'game/shared/WorldState';

const BEACON_COLOR = Color3.fromRGB(255, 235, 170);
const FAKE_BEACON_COLOR = Color3.fromRGB(200, 190, 210);
const MARKER_STAR_COLOR = Color3.fromRGB(220, 180, 255);
const MARKER_TEXT_COLOR = Color3.fromRGB(240, 220, 255);
const LOOT_GLOW_COLOR = Color3.fromRGB(255, 220, 160);
const LOOT_GLOW_LAMP_LEVEL = 3;
const BEACON_HEIGHT = 6;
const MARKER_HEIGHT = 4;

// Una parte invisible en el aire de la que cuelga un BillboardGui.
function makeAnchor(position: Vector3, parent: Instance): Part {
  const anchor = new Instance('Part');
  anchor.Anchored = true;
  anchor.CanCollide = false;
  anchor.CanQuery = false;
  anchor.CanTouch = false;
  anchor.Transparency = 1;
  anchor.Size = Vector3.one;
  anchor.Position = position;
  anchor.Parent = parent;
  return anchor;
}

function makeBillboard(anchor: Part, size: UDim2, maxDistance: number): BillboardGui {
  const billboard = new Instance('BillboardGui');
  billboard.AlwaysOnTop = true;
  billboard.LightInfluence = 0;
  billboard.Size = size;
  billboard.MaxDistance = maxDistance;
  billboard.Parent = anchor;
  return billboard;
}

// Desvanece (o aparece) las piezas de un icono de Ui.icon.
function fadeIcon(icon: Frame, transparency: number, info: TweenInfo) {
  for (const piece of icon.GetChildren()) {
    if (piece.IsA('Frame')) {
      TweenService.Create(piece, info, { BackgroundTransparency: transparency }).Play();
    }
  }
}

class Beacons {
  private readonly folder: Folder;
  private readonly fixedMarkers = new Map<string, Part>();
  private readonly lootGlows = new Map<Model, Highlight>();

  constructor() {
    this.folder = new Instance('Folder');
    this.folder.Name = 'Beacons';
    this.folder.Parent = Workspace;
  }

  start() {
    Remotes.Beacon.onClient((position, style) => {
      if (typeIs(position, 'Vector3')) {
        this.flash(position, style);
      }
    });
    Remotes.Marker.onClient((marker) => {
      if (typeIs(marker.key, 'string')) {
        this.setFixedMarker(marker);
      }
    });
    task.spawn(() => {
      for (;;) {
        task.wait(1);
        this.updateLootGlows();
      }
    });
  }

  // ---------- Destellos ----------

  // La estrella crece, brilla un momento, se encoge y se apaga.
  private flash(position: Vector3, style: BeaconStyle) {
    const isReal = style.bright !== false;
    const holdSeconds = style.long ? 0.6 : 0.3;
    const shrinkSeconds = style.long ? 1.8 : 0.9;
    const peakSize = isReal ? 84 : 56;

    const anchor = makeAnchor(position.add(new Vector3(0, BEACON_HEIGHT, 0)), this.folder);
    const billboard = makeBillboard(anchor, UDim2.fromOffset(48, 48), 2000);
    const color = isReal ? BEACON_COLOR : FAKE_BEACON_COLOR;
    const star = Ui.icon('sparkle', 48, color, billboard);
    star.Size = UDim2.fromScale(1, 1);
    star.Position = UDim2.fromScale(0.5, 0.5);
    Ui.tintIcon(star, color, 1);

    if (style.sound) {
      // Una nota de la nana, desde donde brilla
      Sfx.at(anchor, 'beacon', { volume: 1.2, minDistance: 60, maxDistance: 1200 });
    }

    task.spawn(() => {
      fadeIcon(star, isReal ? 0 : 0.35, new TweenInfo(0.25));
      const grow = TweenService.Create(billboard, new TweenInfo(0.25), {
        Size: UDim2.fromOffset(peakSize, peakSize),
      });
      grow.Play();
      grow.Completed.Wait();
      task.wait(holdSeconds);

      fadeIcon(star, 1, new TweenInfo(shrinkSeconds));
      const shrink = TweenService.Create(billboard, new TweenInfo(shrinkSeconds), {
        Size: UDim2.fromOffset(20, 20),
      });
      shrink.Play();
      shrink.Completed.Wait();
      task.wait(2);
      anchor.Destroy();
    });
  }

  // ---------- Marcas fijas ----------

  // Una estrella lila que late despacio, con su nombre debajo. Sin posición, se quita.
  private setFixedMarker(marker: FixedMarker) {
    this.fixedMarkers.get(marker.key)?.Destroy();
    this.fixedMarkers.delete(marker.key);
    if (!marker.position) {
      return;
    }

    const anchor = makeAnchor(marker.position.add(new Vector3(0, MARKER_HEIGHT, 0)), this.folder);
    const billboard = makeBillboard(anchor, UDim2.fromOffset(120, 54), 1500);

    const star = Ui.icon('sparkle', 30, MARKER_STAR_COLOR, billboard);
    star.Position = new UDim2(0.5, 0, 0, 15);
    const pulse = new TweenInfo(1.2, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true);
    fadeIcon(star, 0.5, pulse);

    const label = new Instance('TextLabel');
    label.BackgroundTransparency = 1;
    label.Position = UDim2.fromOffset(0, 30);
    label.Size = new UDim2(1, 0, 0, 20);
    label.Text = marker.label ?? '';
    label.TextScaled = true;
    label.TextColor3 = MARKER_TEXT_COLOR;
    label.TextStrokeTransparency = 0.4;
    label.FontFace = Fonts.title;
    label.Parent = billboard;

    this.fixedMarkers.set(marker.key, anchor);
  }

  // ---------- Lámpara nivel 3 ----------

  // Un contorno suave sobre los objetos sueltos que quedan al alcance de la luz.
  private updateLootGlows() {
    const nearbyLoot = this.lootInLampRange();
    for (const item of nearbyLoot) {
      if (!this.lootGlows.has(item)) {
        const highlight = new Instance('Highlight');
        highlight.FillTransparency = 1;
        highlight.OutlineColor = LOOT_GLOW_COLOR;
        highlight.Parent = item;
        this.lootGlows.set(item, highlight);
      }
    }
    for (const [item, highlight] of this.lootGlows) {
      if (!nearbyLoot.has(item) || !item.Parent) {
        highlight.Destroy();
        this.lootGlows.delete(item);
      }
    }
  }

  private lootInLampRange(): Set<Model> {
    const nearby = new Set<Model>();
    const player = Players.LocalPlayer;
    const lampLevel = readPlayer(player, 'Lv_Lamp') ?? 0;
    const root = player.Character?.FindFirstChild('HumanoidRootPart');
    const glints = Workspace.FindFirstChild('Glints');
    if (lampLevel < LOOT_GLOW_LAMP_LEVEL || !root?.IsA('BasePart') || !glints) {
      return nearby;
    }

    const lampRange = Config.LAMP_RANGE[Config.LAMP_RANGE.size() - 1];
    for (const item of glints.GetChildren()) {
      if (!item.IsA('Model') || item.GetAttribute('Loose') === undefined || !item.PrimaryPart) {
        continue;
      }
      if (item.PrimaryPart.Position.sub(root.Position).Magnitude <= lampRange) {
        nearby.add(item);
      }
    }
    return nearby;
  }
}

export function startBeacons() {
  new Beacons().start();
}
