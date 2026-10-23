// Cerca del borde del mapa sale un aviso a máquina (primero hay que encontrar las cosas de Sol),
// uno distinto cada vez. Aquí también se cuenta el logro "casa": caminar 300 studs hacia la casa
// lejana (los dos miran dónde estás respecto al borde).
import { Players, RunService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { readWorld } from 'game/shared/WorldState';

const LINES = WorldCopy.border;
const WARNING_STARTS_AT = Config.MAP_SIZE / 2 - Config.BORDER_WARN_DISTANCE;
// Más lejos que esto es la sala secreta u otro sitio fuera del mapa: sin aviso
const OUTSIDE_THE_MAP = Config.MAP_SIZE / 2 + 50;
const SECONDS_BETWEEN_WARNINGS = 8;
const LETTER_DELAY = 0.04;
const SECONDS_ON_SCREEN = 4;
const HOUSE_WALK_FOR_ACHIEVEMENT = 300;
// Un salto mayor que esto entre cuadros (teletransporte, reaparecer) no cuenta como caminar
const MAX_STEP = 5;

// Qué tan lejos del centro estás, en el eje en que más te alejaste (el mapa es cuadrado).
function distanceFromCenter(position: Vector3): number {
  return math.max(math.abs(position.X), math.abs(position.Z));
}

class BorderWarning {
  private readonly box: Frame;
  private readonly label: TextLabel;
  private readonly flash: Frame;
  private wasNearBorder = false;
  private lastShownAt = -math.huge;
  private nextLineIndex = 0;
  // Cada aviso nuevo (o esconderlo) sube este número: así se detiene el que se estaba escribiendo.
  private showToken = 0;

  constructor() {
    const gui = Ui.screenGui('Border', true);
    gui.DisplayOrder = 40;

    this.box = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(0.6, 0.12),
        Position: UDim2.fromScale(0.5, 0.9),
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundColor3: new Color3(0, 0, 0),
        BackgroundTransparency: 0.35,
        BorderSizePixel: 0,
        Visible: false,
      },
      gui,
    );
    Ui.make('UICorner', { CornerRadius: new UDim(0, 6) }, this.box);
    this.label = Ui.label(
      {
        TextColor3: new Color3(1, 1, 1),
        Size: new UDim2(1, -24, 1, -16),
        Position: UDim2.fromOffset(12, 8),
        FontFace: Fonts.typewriter,
        TextWrapped: true,
      },
      this.box,
    );
    this.flash = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: new Color3(1, 1, 1),
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
      },
      gui,
    );
  }

  update(position: Vector3) {
    const distance = distanceFromCenter(position);
    const isNearBorder = distance > WARNING_STARTS_AT && distance < OUTSIDE_THE_MAP;
    if (isNearBorder && os.clock() - this.lastShownAt >= SECONDS_BETWEEN_WARNINGS) {
      this.show();
    } else if (this.wasNearBorder && !isNearBorder) {
      this.hide();
    }
    this.wasNearBorder = isNearBorder;
  }

  // Un destello blanco y la siguiente frase, letra por letra; se va sola a los 4 s.
  private show() {
    this.showToken += 1;
    const myToken = this.showToken;
    this.lastShownAt = os.clock();
    const text = LINES[this.nextLineIndex % LINES.size()];
    this.nextLineIndex += 1;

    this.label.Text = text;
    this.label.MaxVisibleGraphemes = 0;
    this.box.Visible = true;
    this.flash.BackgroundTransparency = 0.9;
    TweenService.Create(this.flash, new TweenInfo(0.4), { BackgroundTransparency: 1 }).Play();

    task.spawn(() => {
      const [length] = utf8.len(text);
      const letterCount = typeIs(length, 'number') ? length : text.size();
      for (let visible = 1; visible <= letterCount; visible++) {
        if (this.showToken !== myToken) {
          return;
        }
        this.label.MaxVisibleGraphemes = visible;
        task.wait(LETTER_DELAY);
      }
      task.wait(SECONDS_ON_SCREEN);
      if (this.showToken === myToken) {
        this.hide();
      }
    });
  }

  private hide() {
    this.showToken += 1;
    this.box.Visible = false;
  }
}

// Logro "casa": suma lo que te acercas a la casa lejana (en el suelo) mientras caminas hacia ella.
class HouseWalkAchievement {
  private previousDistance: number | undefined;
  private walkedTowardHouse = 0;
  private isDone = false;

  update(position: Vector3) {
    const house = readWorld('HouseHill');
    const canCount =
      !this.isDone && typeIs(house, 'Vector3') && distanceFromCenter(position) < OUTSIDE_THE_MAP;
    if (!canCount) {
      this.previousDistance = undefined;
      return;
    }

    const distance = new Vector3(position.X - house.X, 0, position.Z - house.Z).Magnitude;
    if (this.previousDistance !== undefined) {
      const approached = this.previousDistance - distance;
      if (approached > 0 && approached < MAX_STEP) {
        this.walkedTowardHouse += approached;
      }
    }
    this.previousDistance = distance;

    if (this.walkedTowardHouse > HOUSE_WALK_FOR_ACHIEVEMENT) {
      this.isDone = true;
      CollectionRemotes.ClientAchievement.fireServer('casa');
    }
  }
}

export function startBorder() {
  const warning = new BorderWarning();
  const houseWalk = new HouseWalkAchievement();
  RunService.Heartbeat.Connect(() => {
    const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
    if (root?.IsA('BasePart')) {
      houseWalk.update(root.Position);
      warning.update(root.Position);
    }
  });
}
