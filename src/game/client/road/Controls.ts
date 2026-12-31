import { Players, TweenService, UserInputService, Workspace } from '@rbxts/services';
import { inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { ROAD } from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import {
  besideDriver,
  pushesNeeded,
  runningBlink,
  canJoin,
  missing,
  options,
  type Message,
  type Intent,
  type Effect,
} from 'game/shared/road/Journey';
import { actions, lines } from 'game/shared/story/Road';
import { Eyelids } from './Eyelids';
import type { Lens } from './Lens';

const keys: Enum.KeyCode[] = [Enum.KeyCode.E, Enum.KeyCode.R, Enum.KeyCode.F, Enum.KeyCode.C, Enum.KeyCode.G];
const pads: Enum.KeyCode[] = [
  Enum.KeyCode.ButtonX,
  Enum.KeyCode.ButtonY,
  Enum.KeyCode.ButtonL2,
  Enum.KeyCode.ButtonB,
  Enum.KeyCode.DPadUp,
];
const padText = ['X', 'Y', 'LT', 'B', 'Arriba'];

export class Controls {
  private readonly gui = Ui.screenGui('FiveMinutes', true);
  private readonly veil = Ui.make(
    'Frame',
    {
      Name: 'Veil',
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: Colors.void,
      BorderSizePixel: 0,
      ZIndex: 4,
    },
    this.gui,
  );
  private readonly lids = new Eyelids(this.gui);
  private readonly caption = Ui.label(
    {
      Position: UDim2.fromScale(0.1, 0.66),
      Size: new UDim2(0.8, 0, 0.065, 0),
      FontFace: Fonts.body,
      TextColor3: Colors.paper,
      TextStrokeTransparency: 0.25,
      TextStrokeColor3: Colors.void,
      Text: '',
      ZIndex: 6,
    },
    this.gui,
  );
  private readonly buttons: TextButton[] = [];
  private readonly bindings: (Intent | 'panorama' | undefined)[] = [];
  private opening = false;
  private atStop = false;
  private sealed = false;
  private canBlink = false;
  private canRestore = false;
  private serverBlink = false;
  private blockUntil = math.huge;
  private closedAt?: number;
  private automatic = false;
  private input?: InputObject;
  private hideAt = 0;
  private lastEffect = 0;

  constructor(private readonly lens: Lens) {
    this.gui.DisplayOrder = 500;
    Ui.make('UITextSizeConstraint', { MaxTextSize: 26 }, this.caption);
    for (let i = 0; i < 5; i++) {
      const button = Ui.make(
        'TextButton',
        {
          AnchorPoint: new Vector2(0.5, 0.5),
          BackgroundColor3: Colors.void,
          BackgroundTransparency: 0.34,
          BorderSizePixel: 0,
          FontFace: Fonts.bodyBold,
          TextColor3: Colors.paper,
          TextScaled: true,
          Visible: false,
          Selectable: false,
          ZIndex: 7,
        },
        this.gui,
      );
      Ui.round(button, 7);
      Ui.make('UISizeConstraint', { MaxSize: new Vector2(225, 48) }, button);
      Ui.padding(button, 8, 8, 6, 6);
      Ui.make('UITextSizeConstraint', { MaxTextSize: 17 }, button);
      button.InputBegan.Connect((input) => {
        if (
          input.UserInputType === Enum.UserInputType.Touch ||
          input.UserInputType === Enum.UserInputType.MouseButton1
        )
          this.press(i, input);
      });
      this.buttons.push(button);
    }
  }

  start() {
    UserInputService.InputBegan.Connect((input, processed) => {
      if (processed) return;
      if (input.KeyCode === Enum.KeyCode.W && this.bindings[0] === 'advance') return this.press(0, input);
      if (input.KeyCode === Enum.KeyCode.LeftShift && this.bindings[0] === 'sprint')
        return this.press(0, input);
      const idx = math.max(keys.indexOf(input.KeyCode), pads.indexOf(input.KeyCode));
      if (idx >= 0) this.press(idx, input);
    });
    UserInputService.InputChanged.Connect((input) => {
      if (
        this.bindings[0] === 'advance' &&
        input.KeyCode === Enum.KeyCode.Thumbstick1 &&
        input.Position.Y > 0.55
      )
        this.press(0, input);
    });
    UserInputService.InputEnded.Connect((input) => {
      if (
        input === this.input ||
        (this.input && input.KeyCode === this.input.KeyCode && this.input.KeyCode !== Enum.KeyCode.Unknown)
      )
        this.release(false);
    });
    UserInputService.WindowFocusReleased.Connect(() => this.release(true));
    Players.LocalPlayer.CharacterRemoving.Connect(() => this.release(true));
  }

  private press(i: number, input: InputObject) {
    if (this.lens.intro || os.clock() < this.blockUntil || this.serverBlink) return;
    const op = this.bindings[i] ?? (i === 2 && this.canBlink ? 'close' : undefined);
    if (!op) return;
    if (this.atStop) {
      if (op === 'close' || op === 'advance') Remotes.RoadIntent.fireServer(op);
      return;
    }
    if (op === 'panorama') return this.lens.observe();
    if (op === 'close' || op === 'tap') {
      if (this.closedAt !== undefined) return;
      this.automatic = op === 'tap';
      this.closedAt = os.clock();
      this.input = this.automatic ? undefined : input;
      this.lids.close(this.closedAt);
      // En carrera el parpadeo solo se envía al servidor al acercarse al corte.
      this.serverBlink = this.canRestore;
      if (!this.serverBlink) return;
    }
    Remotes.RoadIntent.fireServer(op);
  }

  private release(cancel: boolean) {
    if (this.sealed) return;
    if (cancel && !this.lens.intro) this.lids.reset();
    if (this.closedAt === undefined) return;
    const now = os.clock();
    const early = now - this.closedAt < ROAD.blink;
    if (this.serverBlink && (!this.automatic || cancel))
      Remotes.RoadIntent.fireServer(cancel || early ? 'cancel' : 'open');
    if (early && !cancel && this.bindings[3] === 'tap') this.say(lines.early, 1.4);
    if (!cancel) this.lids.release(this.automatic ? this.closedAt + ROAD.blink : now);
    this.serverBlink = false;
    this.closedAt = undefined;
    this.input = undefined;
  }

  say(text: string, duration = 3) {
    this.caption.Text = text;
    this.hideAt = os.clock() + duration;
    this.caption.TextTransparency = 0;
  }

  private fade(alpha: number, seconds: number) {
    TweenService.Create(this.veil, new TweenInfo(seconds, Enum.EasingStyle.Sine), {
      BackgroundTransparency: alpha,
    }).Play();
  }

  reveal() {
    this.opening = true;
    this.blockUntil = os.clock() + 0.45;
    this.fade(1, 1.25);
  }

  effect(id: Effect) {
    if (id === 'alarm' || id === 'sleep') return;
    if (id in lines) this.say(lines[id as keyof typeof lines]);
    if (id === 'fall' || id === 'cloud' || id === 'caught' || id === 'tooLate' || id === 'end') {
      this.release(true);
      const stamp = os.clock();
      this.lastEffect = stamp;
      const finale = id === 'end';
      this.blockUntil = stamp + (finale ? 5 : 0.85);
      this.veil.BackgroundColor3 = id === 'cloud' || id === 'fall' ? Colors.paper : Colors.void;
      this.fade(0, 0.3);
      if (finale) {
        task.delay(3, () => {
          this.say(lines.title, math.huge);
          this.caption.Position = UDim2.fromScale(0.1, 0.48);
          this.caption.FontFace = Fonts.typewriter;
          Ui.label(
            {
              Text: lines.credits,
              FontFace: Fonts.title,
              TextColor3: Colors.paperDim,
              Position: UDim2.fromScale(0.15, 0.409),
              Size: UDim2.fromScale(0.7, 0.032),
              ZIndex: 6,
            },
            this.gui,
          );
        });
      } else
        task.delay(id === 'tooLate' ? ROAD.lateNotice - 0.28 : 0.59, () => {
          if (this.lastEffect === stamp) this.fade(1, 0.74);
        });
    }
  }

  update(message: Message, pos: Vector3, now: number, frame?: number) {
    const s = message.self;
    const intro = this.lens.intro;
    if (intro) {
      this.opening = true;
      this.veil.BackgroundColor3 = Colors.paper;
      this.veil.BackgroundTransparency = 1 - intro.flash;
      this.blockUntil = math.huge;
    } else if (this.opening && this.blockUntil === math.huge) {
      this.blockUntil = 0;
      this.veil.BackgroundTransparency = 1;
    }
    if (!this.opening && s.phase !== 'done' && s.cp >= 0) this.reveal();
    const atStop = s.phase === 'bench' || s.phase === 'boarding' || s.phase === 'impact';
    if (this.atStop !== atStop) {
      this.atStop = atStop;
      this.release(true);
    }
    const elapsed = Workspace.GetServerTimeNow() - (s.stopAt ?? 0);
    const waiting = s.phase === 'bench' && elapsed < ROAD.stop.wait;
    const sealed = s.phase === 'boarding' || (s.phase === 'impact' && (frame ?? 0) < ROAD.stop.hit);
    if (sealed !== this.sealed) {
      this.sealed = sealed;
      if (sealed) this.lids.close(now);
      else if (s.phase === 'impact') this.lids.reset();
      else this.lids.release(now);
    }
    if (s.phase === 'bench') this.say(waiting ? lines.wait : lines.shut);
    if (s.phase === 'boarding') this.say(lines.board);
    if (s.phase === 'impact') this.caption.Text = '';
    const viewing = this.lens.observing();
    const ready = now >= this.blockUntil;
    const [first, second] = options(pos, s, message.shared);
    const repair = runningBlink(s, pos);
    this.canRestore = !viewing && (s.phase === 'walk' || s.phase === 'keys' || repair);
    // El parpadeo voluntario sigue disponible. Solo se pide recuperar las
    // llaves cuando termina la búsqueda dentro del sedán.
    const key = this.canRestore ? missing(pos, message.shared) : undefined;
    const shadow = repair || (key !== undefined && (key !== 'Sun' || s.phase === 'keys'));
    const touch = inputMode() === 'touch';
    this.canBlink =
      !atStop &&
      !intro &&
      s.phase !== 'missed' &&
      s.phase !== 'down' &&
      s.phase !== 'bed' &&
      s.phase !== 'waking' &&
      s.phase !== 'done';
    const atCar = s.phase === 'car' || s.phase === 'ignition' || (s.phase === 'walk' && besideDriver(pos));
    const blinking = this.canBlink && (shadow || (touch && !atCar));
    this.bindings[0] = first ?? (this.lens.canObserve(s, pos) ? 'panorama' : undefined);
    if (s.phase === 'boarding' && elapsed < ROAD.blink) this.bindings[0] = undefined;
    this.bindings[1] = second;
    this.bindings[2] = (s.phase === 'bench' && !waiting) || blinking ? 'close' : undefined;
    this.bindings[3] = shadow ? 'tap' : undefined;
    this.bindings[4] = canJoin(s, message.shared) ? 'join' : undefined;
    if (this.closedAt !== undefined && (!this.canBlink || (this.serverBlink && !this.canRestore)))
      this.release(true);
    const complete = this.closedAt !== undefined && now - this.closedAt >= ROAD.blink;
    if (this.automatic && complete) this.release(false);
    if (intro) this.lids.reset(intro.aperture);
    else if (sealed && (s.phase === 'impact' || elapsed >= 0.2)) this.lids.hold(now);
    else this.lids.update(now);
    if (s.phase === 'down') this.caption.Text = lines.stumble;
    else if (
      now > this.hideAt ||
      this.caption.Text === lines.stumble ||
      (s.repaired && this.caption.Text === lines.mend)
    )
      this.caption.Text = '';
    for (let i = 0; i < 5; i++) {
      const btn = this.buttons[i],
        op = this.bindings[i];
      btn.Visible = ready && op !== undefined && ((!viewing && !this.serverBlink) || i === 2);
      if (!op || !btn.Visible) continue;
      const prefix = touch ? '' : (inputMode() === 'gamepad' ? padText[i] : keys[i].Name) + '   ';
      const label =
        op === 'close'
          ? atStop
            ? lines.closeEyes
            : !shadow
              ? lines.quickBlink
              : complete
                ? lines.release
                : lines.blink
          : op === 'tap'
            ? lines.tap
            : op === 'join'
              ? lines.rejoin
              : op === 'panorama'
                ? lines.panorama
                : actions[op as keyof typeof actions];
      const count = op === 'getUp' ? '  ' + s.pushes + '/' + pushesNeeded(s) : '';
      btn.Text = prefix + label + count;
      const pair = i < 2 ? second !== undefined : shadow;
      let x = pair ? (i % 2 === 0 ? 0.37 : 0.63) : 0.5;
      let y = i < 2 ? 0.78 : 0.91;
      if (i === 4) {
        x = 0.82;
        y = 0.125;
      }
      btn.Position = UDim2.fromScale(x, y);
      btn.Size = new UDim2(i === 4 ? 0.23 : pair ? 0.247 : 0.37, 0, 0.115, 0);
      btn.TextColor3 = op === 'getUp' || (i === 2 && shadow) ? Colors.butter : Colors.paper;
    }
  }
}
