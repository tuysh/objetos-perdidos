// Las pistas personales no compiten con el progreso que llega por el álbum.
import { Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { getLostItem } from 'game/shared/Config';
import { lines } from 'game/shared/story/Dream';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import type { Score } from './Score';
import type { SoundHints } from './SoundHints';

const sounds: Partial<Record<string, string>> = {
  Lit: 'switch',
  Surf: 'splash',
  Silver: 'ui.fragment',
  Gold: 'ui.fragment',
  Developed: 'whisper',
  Ninth: 'whisper',
  Contact: 'switch',
  ContactDone: 'switch',
  Caught: 'heartbeat',
  Wrong: 'glitch',
  Petal: 'ui.fragment',
  Feather: 'ui.fragment',
  PetalEcho: 'ui.page',
  FeatherEcho: 'ui.page',
  Eco: 'voice.eco',
  House: 'voice.eco',
  Note: 'ui.page',
  More: 'ui.page',
  Under: 'heartbeat',
  Given: 'ui.deliver',
  Pillow: 'ui.deliver',
  Lock: 'hammer',
  Lift: 'door.open',
  Board: 'splash',
  Together: 'ui.fragment',
  Window: 'whisper',
  Skip: 'switch',
  Swing: 'door.open',
  Chair: 'ui.tick',
  Reflection: 'glitch',
  Shadow: 'switch',
  Beacon: 'splash',
  Fell: 'teleport',
  Memory: 'ui.page',
  Path: 'door.open',
};
// El chasquido del reflejo está grabado más alto. Las sintonías largas se dejan terminar.
const levels: Partial<Record<string, number>> = {
  glitch: 0.069,
  'voice.eco': 0.29,
  'door.open': 0.32,
  heartbeat: 0.41,
  'ui.page': 0.105,
  switch: 0.15,
  'ui.deliver': 0.19,
  'ui.lost': 0.2,
  'ui.fragment': 0.18,
  whisper: 0.18,
};
const cooldown: Partial<Record<string, number>> = {
  'door.open': 1.9,
  whisper: 5,
  heartbeat: 2,
  'ui.fragment': 6.64,
  'ui.lost': 3,
};

function narration(id: string) {
  if (id.sub(1, 4) === 'Door') {
    const doors = WorldCopy.hallFakeDoors;
    const number = tonumber(id.sub(5)) ?? 0;
    return { text: doors[number % doors.size()], sound: 'switch' };
  }
  const item = getLostItem(id);
  const copy: Partial<Record<string, string>> = lines;
  let text = id.sub(1, 4) === 'Rest' ? lines.Rest : copy[id];
  if (!text && item) {
    text = `${item.name}. ${item.desc}`;
  }
  if (id.sub(1, 5) === 'Print') {
    return { text, sound: 'switch' };
  }
  return { text, sound: sounds[id] ?? (item ? 'ui.lost' : 'ui.page') };
}

export class Captions {
  private readonly card: Frame;
  private readonly label: TextLabel;
  private readonly cue: TextLabel;
  private readonly dial: Frame;
  private readonly needle: Frame;
  private readonly nextSound = new Map<string, number>();
  private serial = 0;

  constructor(
    private readonly score: Score,
    private readonly hints: SoundHints,
  ) {
    const gui = Ui.screenGui('DreamWords');
    gui.DisplayOrder = 57;
    this.card = Ui.card(
      {
        Size: new UDim2(0.66, 0, 0, 72),
        Position: UDim2.fromScale(0.5, 0.148),
        AnchorPoint: new Vector2(0.5, 0),
        Visible: false,
      },
      gui,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(540, 72) }, this.card);
    this.label = Ui.label(
      {
        Size: new UDim2(1, -30, 1, -12),
        Position: UDim2.fromOffset(15, 6),
        TextWrapped: true,
        FontFace: Fonts.hand,
      },
      this.card,
    );
    Ui.make('UITextSizeConstraint', { MaxTextSize: 23 }, this.label);
    this.cue = Ui.label(
      {
        Name: 'SoundHint',
        Position: new UDim2(0.5, 0, 0.148, -5),
        AnchorPoint: new Vector2(0.5, 1),
        Size: UDim2.fromScale(0.49, 0.12),
        TextWrapped: true,
        Visible: false,
        BackgroundColor3: Colors.night,
        BackgroundTransparency: 0.12,
        TextColor3: Colors.paper,
        FontFace: Fonts.bodyBold,
      },
      gui,
    );
    Ui.round(this.cue, 6);
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(356, 30) }, this.cue);
    Ui.make('UITextSizeConstraint', { MaxTextSize: 17 }, this.cue);
    this.dial = Ui.card(
      {
        Name: 'Compass',
        Size: UDim2.fromOffset(55, 55),
        Position: new UDim2(0.5, 0, 1, -29),
        Visible: false,
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundColor3: Colors.paperDim,
      },
      gui,
    );
    const corner = this.dial.FindFirstChildOfClass('UICorner');
    if (corner) {
      corner.CornerRadius = new UDim(0.5, 0);
    }
    Ui.fitToScreen(this.dial);
    this.needle = Ui.icon('arrow', 31, Colors.rose, this.dial);
    this.needle.Position = UDim2.fromScale(0.5, 0.5);
  }

  bearing(pos?: Vector3, home?: Vector3) {
    const front = Workspace.CurrentCamera?.CFrame.LookVector;
    if (!pos || !front || Ui.isModalOpen()) {
      this.cue.Visible = false;
      this.dial.Visible = false;
      return;
    }
    const cue = this.hints.enabled ? this.hints.read(pos, front) : undefined;
    this.cue.Visible = cue !== undefined;
    if (cue) {
      this.cue.Text = cue;
    }
    this.dial.Visible = home !== undefined;
    if (!home) {
      return;
    }
    const offset = home.sub(pos);
    this.needle.Rotation = math.deg(math.atan2(offset.X, -offset.Z) - math.atan2(front.X, -front.Z));
  }

  clear() {
    this.hints.clear();
    this.cue.Visible = false;
    this.dial.Visible = false;
    this.serial++;
    this.card.Visible = false;
  }

  show(text: string, title = false) {
    const serial = ++this.serial;
    this.label.FontFace = title ? Fonts.typewriter : Fonts.hand;
    this.label.Text = text;
    this.card.Visible = true;
    this.card.Size = title ? new UDim2(0.54, 0, 0, 44) : new UDim2(0.76, 0, 0, 72);
    task.delay(title ? 2.1 : 4.62, () => {
      if (this.serial === serial) {
        this.card.Visible = false;
      }
    });
  }

  line(id: string, quiet = false, model?: Model) {
    const { text, sound } = narration(id);
    if (!text) {
      return;
    }
    this.show(text);
    // Al acercarse a la casa ya calló la música. Queda una frase de Eco antes del pomo.
    if (quiet || (this.score.silent && id !== 'House')) {
      return;
    }
    const now = os.clock();
    if (now < (this.nextSound.get(sound) ?? 0)) {
      return;
    }
    this.nextSound.set(sound, now + (cooldown[sound] ?? 0.73));
    const drawer = id === 'Lock' ? model?.FindFirstChild('Drawer') : undefined;
    if (drawer?.IsA('BasePart')) {
      this.score.focus(0.8);
      Sfx.at(drawer, 'hammer', { minDistance: 70, maxDistance: 210, volume: 0.52, speed: 0.66 });
      return;
    }
    if (id === 'Under' || id === 'Window') {
      this.score.focus(2.4);
    }
    Sfx.play(sound, { volume: levels[sound] ?? 0.23, looped: false });
  }
}
