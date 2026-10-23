// Diálogo al acercarse al borde del mapa: primero hay que encontrar las cosas de Sol.
import { Players, RunService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { readWorld } from 'game/shared/WorldState';

const LINES = WorldCopy.border;

export function startBorder() {
  const player = Players.LocalPlayer;
  const gui = Ui.screenGui('Border', true);
  gui.DisplayOrder = 40;

  const box = Ui.make(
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
  Ui.make(
    'UICorner',
    {
      CornerRadius: new UDim(0, 6),
    },
    box,
  );

  const label = Ui.label(
    {
      TextColor3: new Color3(1, 1, 1),
      Size: new UDim2(1, -24, 1, -16),
      Position: UDim2.fromOffset(12, 8),
      FontFace: Fonts.typewriter,
      TextWrapped: true,
    },
    box,
  );

  const flash = Ui.make(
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

  let token = 0;
  let lastShow = -math.huge;
  let inZone = false;
  let lineIndex = 0;

  const hide = () => {
    token += 1;
    box.Visible = false;
  };

  const show = () => {
    token += 1;
    const myToken = token;
    lastShow = os.clock();
    const text = LINES[lineIndex % LINES.size()];
    lineIndex += 1;

    label.Text = text;
    label.MaxVisibleGraphemes = 0;
    box.Visible = true;
    flash.BackgroundTransparency = 0.9;
    TweenService.Create(flash, new TweenInfo(0.4), {
      BackgroundTransparency: 1,
    }).Play();

    task.spawn(() => {
      const [len] = utf8.len(text);
      const graphemeCount = typeIs(len, 'number') ? len : text.size();
      for (let i = 1; i <= graphemeCount; i++) {
        if (token !== myToken) {
          return;
        }
        label.MaxVisibleGraphemes = i;
        task.wait(0.04);
      }
      task.wait(4);
      if (token === myToken) {
        hide();
      }
    });
  };

  const edge = Config.MAP_SIZE / 2 - Config.BORDER_WARN_DISTANCE;
  const outside = Config.MAP_SIZE / 2 + 50; // más lejos = sala secreta u otro sitio fuera del mapa: sin aviso
  let lastHouseDistance: number | undefined;
  let walkedTowardHouse = 0;
  let houseAchievementSent = false;

  RunService.Heartbeat.Connect(() => {
    const character = player.Character;
    const hrp = character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    if (!hrp) {
      return;
    }

    const pos = hrp.Position;
    const maxCoord = math.max(math.abs(pos.X), math.abs(pos.Z));

    // Caminar hacia la casa lejana (acumulado > 300 studs) = logro "casa"
    const hill = readWorld('HouseHill');
    if (
      !houseAchievementSent &&
      typeIs(hill, 'Vector3') &&
      maxCoord < outside
    ) {
      const distance = new Vector3(pos.X - hill.X, 0, pos.Z - hill.Z).Magnitude;
      if (
        lastHouseDistance !== undefined &&
        distance < lastHouseDistance &&
        lastHouseDistance - distance < 5
      ) {
        walkedTowardHouse += lastHouseDistance - distance;
        if (walkedTowardHouse > 300) {
          houseAchievementSent = true;
          CollectionRemotes.ClientAchievement.fireServer('casa');
        }
      }
      lastHouseDistance = distance;
    } else {
      lastHouseDistance = undefined;
    }

    const nowInZone = maxCoord > edge && maxCoord < outside;
    if (nowInZone && os.clock() - lastShow >= 8) {
      show();
    } else if (inZone && !nowInZone) {
      hide();
    }
    inZone = nowInZone;
  });
}
