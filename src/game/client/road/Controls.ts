import { GuiService, Players, TweenService, UserInputService, VRService, Workspace } from '@rbxts/services';
import { inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { ROAD } from 'game/shared/Config';
import { gripSide, gripTime } from 'game/shared/road/Ascent';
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
  type Shadow,
} from 'game/shared/road/Journey';
import { actions, gripHint, lines } from 'game/shared/story/Road';
import { ActionBar, actionIndex } from './ActionBar';
import { showCredits } from './Credits';
import { Eyelids } from './Eyelids';
import type { Lens } from './Lens';

export class Controls {
  private warned?: number;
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
      Name: 'Subtitulo',
      TextWrapped: true,
      FontFace: Fonts.body,
      TextColor3: Colors.paper,
      TextStrokeTransparency: 0.62,
      TextStrokeColor3: Colors.void,
      Text: '',
      ZIndex: 6,
    },
    this.gui,
  );
  // El visor conserva el seguimiento físico. Al girarse se oscurece
  // el fondo sin cambiar la orientación de la cabeza.
  private readonly blind = Ui.make(
    'Frame',
    {
      Name: 'Visor',
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: Colors.void,
      BorderSizePixel: 0,
      Visible: false,
      ZIndex: 5,
    },
    this.gui,
  );
  private readonly timer = Ui.make(
    'Frame',
    {
      Name: 'Agarre',
      AnchorPoint: new Vector2(0.5, 0.5),
      BorderSizePixel: 0,
      BackgroundColor3: Colors.void,
      Visible: false,
      ZIndex: 6,
    },
    this.gui,
  );
  private readonly timeLeft = Ui.make(
    'Frame',
    {
      BackgroundColor3: Colors.butter,
      BorderSizePixel: 0,
      ZIndex: 7,
    },
    this.timer,
  );
  private readonly bar: ActionBar;
  private readonly bindings: (Intent | undefined)[] = [];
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
  private target?: Shadow;
  private offMark = false;
  private gripLabel?: string;
  private hideAt = 0;
  private lastEffect = 0;
  private ended = false;

  constructor(private readonly lens: Lens) {
    this.gui.DisplayOrder = 500;
    Ui.make('UITextSizeConstraint', { MaxTextSize: 26 }, this.caption);
    this.gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;
    this.bar = new ActionBar(this.gui, (index, input) => this.press(index, input));
    Ui.round(this.timer, 3);
    Ui.round(this.timeLeft, 3);
  }

  start() {
    UserInputService.InputBegan.Connect((input, processed) => {
      if (processed) return;
      if (input.KeyCode === Enum.KeyCode.W && this.bindings[0] === 'advance') return this.press(0, input);
      if (input.KeyCode === Enum.KeyCode.LeftShift && this.bindings[0] === 'sprint')
        return this.press(0, input);
      const idx = actionIndex(input.KeyCode);
      if (idx >= 0) this.press(idx, input);
    });
    let forward = false;
    UserInputService.InputChanged.Connect((input, processed) => {
      if (input.KeyCode !== Enum.KeyCode.Thumbstick1) return;
      // Una sola orden por impulso, incluso si el stick oscila en el umbral.
      if (input.Position.Y < 0.4) forward = false;
      if (processed || forward || input.Position.Y <= 0.55 || this.bindings[0] !== 'advance') return;
      forward = true;
      this.press(0, input);
    });
    UserInputService.InputEnded.Connect((input) => {
      const held = this.input;
      if (!held) return;
      // Soltar el joystick con la otra mano no debe abrir los ojos.
      const sameKey =
        held.UserInputType !== Enum.UserInputType.Touch &&
        input.UserInputType === held.UserInputType &&
        input.KeyCode === held.KeyCode;
      if (input === held || sameKey) this.release(input.UserInputState === Enum.UserInputState.Cancel);
    });
    const cancel = () => {
      forward = false;
      this.release(true);
    };
    UserInputService.WindowFocusReleased.Connect(cancel);
    UserInputService.TextBoxFocused.Connect(cancel);
    GuiService.MenuOpened.Connect(cancel);
    UserInputService.GamepadDisconnected.Connect((pad) => {
      forward = false;
      if (this.input?.UserInputType === pad) this.release(true);
    });
    Players.LocalPlayer.CharacterRemoving.Connect(cancel);
  }

  private press(i: number, input: InputObject) {
    if (this.lens.intro || os.clock() < this.blockUntil || this.serverBlink) return;
    if (GuiService.MenuIsOpen || UserInputService.GetFocusedTextBox()) return;
    const op = this.bindings[i] ?? (i === 2 && this.canBlink ? 'close' : undefined);
    if (!op) return;
    if (this.atStop) {
      if (op === 'close' || op === 'advance') Remotes.RoadIntent.fireServer(op);
      return;
    }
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

  eyesClosed() {
    return this.sealed || this.closedAt !== undefined;
  }

  private release(cancel: boolean) {
    if (this.sealed) return;
    if (cancel && !this.lens.intro) this.lids.reset();
    if (this.closedAt === undefined) return;
    const now = os.clock();
    const early = now - this.closedAt < ROAD.blink;
    if (this.serverBlink && (!this.automatic || cancel))
      Remotes.RoadIntent.fireServer(cancel || early ? 'cancel' : 'open');
    if (!cancel && this.offMark) this.say(lines.stay);
    else if (early && !cancel && this.bindings[3] === 'tap') this.say(lines.early, 1.4);
    if (!cancel) this.lids.release(this.automatic ? this.closedAt + ROAD.blink : now);
    this.serverBlink = false;
    this.offMark = false;
    this.closedAt = undefined;
    this.input = undefined;
  }

  say(text: string, duration = 3) {
    if (this.caption.Text !== text) this.caption.Text = text;
    this.hideAt = os.clock() + duration;
    if (this.caption.TextTransparency !== 0) this.caption.TextTransparency = 0;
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
    if (id === 'alarm' || id === 'sleep' || id === 'warning') return;
    if (id === 'end' && this.ended) return;
    if (id === 'failed') {
      this.blockUntil = os.clock() + 3;
      return this.say(lines.failed);
    }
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
        this.ended = true;
        this.caption.Text = '';
        task.delay(3, () => showCredits(this.gui));
      } else
        task.delay(id === 'tooLate' ? ROAD.lateNotice - 0.28 : 0.59, () => {
          if (this.lastEffect === stamp) this.fade(1, 0.74);
        });
    }
  }

  covered() {
    return this.ended && this.veil.BackgroundTransparency === 0;
  }

  update(message: Message, pos: Vector3, now: number, frame?: number) {
    const s = message.self;
    // Una instantánea de reentrada puede llegar sin el efecto del último corte.
    if (s.phase === 'done' && !this.ended) this.effect('end');
    if (
      s.phase === 'warning' &&
      this.warned !== s.chaseStart &&
      (s.fails > 0 || Workspace.GetServerTimeNow() >= s.chaseStart - ROAD.warning + 0.42)
    ) {
      this.warned = s.chaseStart;
      this.say(lines.warning);
    }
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
    if ((s.phase === 'impact' || s.phase === 'caught') && this.caption.Text !== '') this.caption.Text = '';
    const viewing = this.lens.observing();
    const ready = now >= this.blockUntil;
    const [first, second] = options(pos, s, message.shared);
    const repair = runningBlink(s, pos);
    this.canRestore = !viewing && (s.phase === 'walk' || s.phase === 'keys' || repair);
    // Se puede llegar al corte con F, LT o el botón táctil aún pulsado.
    // Tanto el medidor como el servidor empiezan a contar al entrar en la zona.
    if (repair && this.canRestore && this.input && !this.serverBlink) {
      this.closedAt = now;
      this.serverBlink = true;
      Remotes.RoadIntent.fireServer('close');
    }
    // El parpadeo voluntario sigue disponible. Solo se pide recuperar las
    // llaves cuando termina la búsqueda dentro del sedán.
    const key = this.canRestore ? missing(pos, message.shared) : undefined;
    // La sombra se elige al cerrar, igual que en el servidor. Conservar
    // el mando bajo el dedo aunque la persona salga del radio a mitad del gesto.
    if (this.closedAt === undefined) this.target = key === 'Sun' && s.phase !== 'keys' ? undefined : key;
    const pending = this.canRestore && this.target !== undefined && !message.shared.restored[this.target];
    this.offMark = pending && key !== this.target;
    const shadow = repair || pending;
    const touch = inputMode() === 'touch';
    this.canBlink =
      !atStop &&
      !intro &&
      s.phase !== 'missed' &&
      s.phase !== 'caught' &&
      s.phase !== 'down' &&
      s.phase !== 'crest' &&
      s.phase !== 'overlook' &&
      s.phase !== 'doubt' &&
      s.phase !== 'vista' &&
      s.phase !== 'hang' &&
      s.phase !== 'drop' &&
      s.phase !== 'pull' &&
      s.phase !== 'bed' &&
      s.phase !== 'waking' &&
      s.phase !== 'done';
    const atCar = s.phase === 'car' || s.phase === 'ignition' || (s.phase === 'walk' && besideDriver(pos));
    const blinking = this.canBlink && (shadow || (touch && !atCar));
    // El botón secundario conserva R/Y aunque la carrera ya esté activa.
    this.bindings[0] = first === 'help' ? undefined : first;
    if (s.phase === 'boarding' && elapsed < ROAD.blink) this.bindings[0] = undefined;
    this.bindings[1] = first === 'help' ? first : second;
    this.bindings[2] = (s.phase === 'bench' && !waiting) || blinking ? 'close' : undefined;
    this.bindings[3] = shadow ? 'tap' : undefined;
    this.bindings[4] = canJoin(s, message.shared) ? 'join' : undefined;
    const complete = this.closedAt !== undefined && now - this.closedAt >= ROAD.blink;
    // La confirmación de «Un toque» puede llegar entre dos cuadros. La
    // apertura aún debe recorrer los párpados y el enfoque del despertar.
    if (this.automatic && complete && this.canBlink) this.release(false);
    else if (this.closedAt !== undefined && (!this.canBlink || (this.serverBlink && !this.canRestore)))
      this.release(true);
    if (intro) this.lids.reset(intro.aperture);
    else if (sealed && (s.phase === 'impact' || elapsed >= 0.2)) this.lids.hold(now);
    else this.lids.update(now);
    if (s.phase === 'down') {
      if (this.caption.Text !== lines.stumble) this.caption.Text = lines.stumble;
    } else if (s.returning) this.say(lines.returning, 0.1);
    else if (
      this.caption.Text !== '' &&
      (now >= this.hideAt ||
        this.caption.Text === lines.stumble ||
        (message.shared.restored.Boat &&
          (this.caption.Text === lines.tableHint || this.caption.Text === lines.ring)) ||
        (message.shared.stamp && this.caption.Text === lines.delivery) ||
        (message.shared.restored.Second && this.caption.Text === lines.rivets) ||
        (s.repaired && this.caption.Text === lines.mend))
    )
      this.caption.Text = '';
    const highlightKey = this.gripPrompt(message);
    this.bar.layout(
      this.caption,
      this.timer,
      this.bindings[1] !== undefined,
      shadow,
      this.timer.Visible,
      s.phase === 'done',
    );
    this.drawButtons(s, ready && !viewing, shadow, now, highlightKey);
  }

  private gripPrompt(message: Message) {
    const ascent = message.shared.climbers[tostring(Players.LocalPlayer.UserId)];
    const cam = Workspace.CurrentCamera;
    const behind = ascent && cam && VRService.VREnabled ? cam.GetRenderCFrame().LookVector.Z : -1;
    this.blind.Visible = behind > -0.15;
    if (this.blind.Visible) this.blind.BackgroundTransparency = math.clamp(-behind / 0.15, 0, 1);
    const holding = ascent?.phase === 'hang';
    const elapsed = holding ? gripTime(ascent, Workspace.GetServerTimeNow()) : 0;
    this.timer.Visible = holding && elapsed >= 0 && elapsed < ROAD.hold;
    let cue: string | undefined;
    if (holding) {
      if (!this.timer.Visible) {
        this.bindings[0] = undefined;
        this.bindings[1] = undefined;
        if (elapsed < 0) cue = lines.grip;
      } else {
        this.timeLeft.Size = UDim2.fromScale(1 - elapsed / ROAD.hold, 1);
        // La mano indicada cambia al confirmar el apoyo, también si dos
        // pulsaciones llegan juntas o si no se distingue el color del botón.
        cue = gripHint(gripSide(ascent.grips), ascent.grips, ROAD.grips, math.ceil(ROAD.hold - elapsed));
      }
    }
    if (cue !== this.gripLabel) {
      if (cue !== undefined) this.say(cue, ROAD.slip + ROAD.hold);
      else if (this.caption.Text === this.gripLabel) this.caption.Text = '';
      this.gripLabel = cue;
    }
    return holding ? gripSide(ascent.grips) : undefined;
  }

  private drawButtons(
    s: Message['self'],
    ready: boolean,
    shadow: boolean,
    now: number,
    highlightKey?: Intent,
  ) {
    const held = this.closedAt === undefined ? undefined : (now - this.closedAt) / ROAD.blink;
    const active = this.automatic ? 3 : 2;
    for (let i = 0; i < 5; i++) {
      const op = this.bindings[i];
      if (!op || !ready || (this.serverBlink && i !== active)) {
        this.bar.hide(i);
        continue;
      }
      const label =
        this.offMark && (op === 'close' || op === 'tap')
          ? lines.tooFar
          : op === 'close'
            ? this.atStop
              ? lines.closeEyes
              : !shadow
                ? lines.quickBlink
                : held !== undefined && held >= 1
                  ? lines.release
                  : lines.blink
            : op === 'tap'
              ? lines.tap
              : op === 'join'
                ? lines.rejoin
                : actions[op as keyof typeof actions];
      const count = op === 'getUp' ? '  ' + s.pushes + '/' + pushesNeeded(s) : '';
      const progress =
        op === 'getUp'
          ? s.pushes / pushesNeeded(s)
          : shadow && !this.offMark && i === active
            ? held
            : undefined;
      const accent = op === 'getUp' || (shadow && (op === 'close' || progress !== undefined));
      this.bar.show(i, label + count, op === highlightKey, accent, progress);
    }
  }
}
