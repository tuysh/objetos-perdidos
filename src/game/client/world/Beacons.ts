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
import {
  type BeaconStyle,
  type FixedMarker,
  Remotes,
} from 'game/shared/Remotes';
import { readPlayer } from 'game/shared/WorldState';

const BEACON_COLOR = Color3.fromRGB(255, 235, 170);
const FAKE_BEACON_COLOR = Color3.fromRGB(200, 190, 210);
const MARKER_STAR_COLOR = Color3.fromRGB(220, 180, 255);
const MARKER_TEXT_COLOR = Color3.fromRGB(240, 220, 255);

// Un destello dibujado (Ui.icon) que ocupa todo su BillboardGui y crece con él.
function makeSparkle(
  gui: BillboardGui,
  color: Color3,
  transparency: number,
): Frame {
  const star = Ui.icon('sparkle', 48, color, gui);
  star.Size = UDim2.fromScale(1, 1);
  star.Position = UDim2.fromScale(0.5, 0.5);
  Ui.tintIcon(star, color, transparency);
  return star;
}

function fadeSparkleTo(star: Frame, transparency: number, info: TweenInfo) {
  for (const piece of star.GetChildren()) {
    if (piece.IsA('Frame')) {
      TweenService.Create(piece, info, {
        BackgroundTransparency: transparency,
      }).Play();
    }
  }
}

function createAnchorAt(pos: Vector3, parent: Instance): Part {
  const anchor = new Instance('Part');
  anchor.Anchored = true;
  anchor.CanCollide = false;
  anchor.CanQuery = false;
  anchor.CanTouch = false;
  anchor.Transparency = 1;
  anchor.Size = Vector3.one;
  anchor.Position = pos;
  anchor.Parent = parent;
  return anchor;
}

export function startBeacons() {
  const player = Players.LocalPlayer;
  const folder = new Instance('Folder');
  folder.Name = 'Beacons';
  folder.Parent = Workspace;

  const markers = new Map<string, Part>();

  const showFlash = (pos: Vector3, style: BeaconStyle) => {
    const bright = style.bright !== false;
    const holdSeconds = style.long ? 0.6 : 0.3;
    const shrinkSeconds = style.long ? 1.8 : 0.9;
    const anchor = createAnchorAt(pos.add(new Vector3(0, 6, 0)), folder);

    const gui = new Instance('BillboardGui');
    gui.AlwaysOnTop = true;
    gui.LightInfluence = 0;
    gui.Size = UDim2.fromOffset(48, 48);
    gui.MaxDistance = 2000;
    gui.Parent = anchor;

    const star = makeSparkle(gui, bright ? BEACON_COLOR : FAKE_BEACON_COLOR, 1);
    const peakSize = bright ? 84 : 56;
    const growIn = TweenService.Create(gui, new TweenInfo(0.25), {
      Size: UDim2.fromOffset(peakSize, peakSize),
    });
    const shrink = TweenService.Create(gui, new TweenInfo(shrinkSeconds), {
      Size: UDim2.fromOffset(20, 20),
    });

    if (style.sound) {
      // Una nota de la nana, desde donde brilla
      Sfx.at(anchor, 'beacon', {
        volume: 1.2,
        minDistance: 60,
        maxDistance: 1200,
      });
    }

    task.spawn(() => {
      fadeSparkleTo(star, bright ? 0 : 0.35, new TweenInfo(0.25));
      growIn.Play();
      growIn.Completed.Wait();
      task.wait(holdSeconds);
      fadeSparkleTo(star, 1, new TweenInfo(shrinkSeconds));
      shrink.Play();
      shrink.Completed.Wait();
      task.wait(2);
      anchor.Destroy();
    });
  };

  const setFixedMarker = (marker: FixedMarker) => {
    const existing = markers.get(marker.key);
    if (existing) {
      existing.Destroy();
      markers.delete(marker.key);
    }
    if (!marker.position) {
      return;
    }

    const anchor = createAnchorAt(
      marker.position.add(new Vector3(0, 4, 0)),
      folder,
    );
    const gui = new Instance('BillboardGui');
    gui.AlwaysOnTop = true;
    gui.LightInfluence = 0;
    gui.Size = UDim2.fromOffset(120, 54);
    gui.MaxDistance = 1500;
    gui.Parent = anchor;

    const star = Ui.icon('sparkle', 30, MARKER_STAR_COLOR, gui);
    star.Position = new UDim2(0.5, 0, 0, 15);

    const text = new Instance('TextLabel');
    text.BackgroundTransparency = 1;
    text.Position = UDim2.fromOffset(0, 30);
    text.Size = new UDim2(1, 0, 0, 20);
    text.Text = marker.label ?? '';
    text.TextScaled = true;
    text.TextColor3 = MARKER_TEXT_COLOR;
    text.TextStrokeTransparency = 0.4;
    text.FontFace = Fonts.title;
    text.Parent = gui;

    // Late despacio para que se note entre las estrellas
    fadeSparkleTo(
      star,
      0.5,
      new TweenInfo(
        1.2,
        Enum.EasingStyle.Sine,
        Enum.EasingDirection.InOut,
        -1,
        true,
      ),
    );
    markers.set(marker.key, anchor);
  };

  // Lámpara nivel 3: un contorno suave sobre los objetos sueltos a menos del alcance de la luz.
  const runLootGlowLoop = () => {
    const highlighted = new Map<Model, Highlight>();
    const maxLampRange = Config.LAMP_RANGE[Config.LAMP_RANGE.size() - 1];

    for (;;) {
      task.wait(1);
      const lampLevel = readPlayer(player, 'Lv_Lamp') ?? 0;
      const root = player.Character?.FindFirstChild('HumanoidRootPart') as
        | BasePart
        | undefined;
      const glints = Workspace.FindFirstChild('Glints');
      const seen = new Set<Model>();

      if (lampLevel >= 3 && root && glints) {
        for (const item of glints.GetChildren()) {
          if (
            item.IsA('Model') &&
            item.GetAttribute('Loose') !== undefined &&
            item.PrimaryPart &&
            item.PrimaryPart.Position.sub(root.Position).Magnitude <=
              maxLampRange
          ) {
            seen.add(item);
            if (!highlighted.has(item)) {
              const highlight = new Instance('Highlight');
              highlight.FillTransparency = 1;
              highlight.OutlineColor = Color3.fromRGB(255, 220, 160);
              highlight.Parent = item;
              highlighted.set(item, highlight);
            }
          }
        }
      }

      for (const [model, highlight] of highlighted) {
        if (!seen.has(model) || !model.Parent) {
          highlight.Destroy();
          highlighted.delete(model);
        }
      }
    }
  };

  Remotes.Beacon.onClient((pos, style) => {
    if (typeIs(pos, 'Vector3')) {
      showFlash(pos, style);
    }
  });

  Remotes.Marker.onClient((marker) => {
    if (typeIs(marker.key, 'string')) {
      setFixedMarker(marker);
    }
  });

  task.spawn(runLootGlowLoop);
}
