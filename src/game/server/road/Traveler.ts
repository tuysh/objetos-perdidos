import { Workspace } from '@rbxts/services';
import { ROAD } from 'game/shared/Config';
import {
  carFrame,
  type Effect,
  type Personal,
  type Shared,
  pursuit,
  pushesNeeded,
  blockedSide,
  chasing,
  shadows,
  type Shadow,
} from 'game/shared/road/Journey';
import { checkpoints, distance, foot, point, road, roomOffset } from 'game/shared/road/Route';
import { stopAt, stopFrame } from 'game/shared/road/Stop';
import { catchHeight, climbPosition, gripSide, gripTime, ladder, lastGrip } from 'game/shared/road/Ascent';
import type { Ascent } from 'game/shared/road/Journey';
import {
  crossing,
  fence,
  highField,
  hill,
  lookout,
  metre,
  opening,
  rim,
  survey,
} from 'game/shared/road/Hills';
import { Remotes } from 'game/shared/Remotes';

const clock = () => Workspace.GetServerTimeNow();

export class Traveler {
  ready = false;
  busy = false;
  next = 0;
  closed?: { start: number; key?: Shadow; tap: boolean; running: boolean };
  private upright?: CFrame;
  private warned = false;
  private gate = 0;
  private carPosition: 'door' | 'seat' | 'outside' = 'door';
  private ascent?: Ascent;
  private reminder?: number;
  private approach?: ReturnType<typeof survey>;
  private readonly seen = new Set<Effect>();

  constructor(
    readonly player: Player,
    readonly state: Personal,
    readonly group: Shared,
    readonly root: BasePart,
    readonly body: Humanoid,
    private readonly sync: () => void,
    private readonly moveCar: (cf: CFrame) => void,
    private readonly finishStop: () => void,
  ) {
    this.body.WalkSpeed = ROAD.walk;
    this.body.JumpPower = 0;
    this.body.JumpHeight = 0;
    this.body.AutoJumpEnabled = false;
    if (state.cp < 0) {
      state.phase = 'bed';
      const bed = point(-576, 191, 95).add(roomOffset(state.slot));
      this.place(CFrame.lookAt(bed, bed.add(new Vector3(4, 0, -4))), true);
    } else if (state.phase === 'done') this.place(new CFrame(rim.add(Vector3.yAxis.mul(3.6))), true);
    else if (carFrame(state, clock()) !== undefined && (!group.driver || group.driver.id === player.UserId)) {
      this.driverSeat();
      this.publishDriver();
    } else this.reset();
  }

  alive() {
    return (
      this.body.Health > 0 && this.root.Parent !== undefined && this.root.Parent === this.player.Character
    );
  }

  send(effect?: Effect) {
    if (this.ready)
      Remotes.RoadUpdate.fireClient(this.player, { shared: this.group, self: this.state, effect });
  }

  start() {
    if (!this.ready) {
      this.ready = true;
      if (this.state.phase === 'bed') {
        this.state.introAt = clock();
        this.state.quiet = false;
      }
      // El atajo a la pradera empieza con la misma reacción que el último peldaño.
      if (this.state.cp === 10 && this.state.doubtAt === undefined) this.arrive(clock());
      if (this.state.cp === 2 && !this.group.stamp) return this.restHint(clock());
      if (this.state.cp === 6) return this.chase();
      if (this.state.phase === 'done') return this.send('end');
    }
    this.send();
  }

  once(effect: Effect) {
    if (this.seen.has(effect)) return false;
    this.seen.add(effect);
    this.send(effect);
    return true;
  }

  canAct() {
    return this.ready && !this.busy && this.alive() && this.state.introAt === undefined;
  }

  private place(cf: CFrame, anchored = false) {
    this.root.Anchored = anchored;
    this.root.AssemblyLinearVelocity = Vector3.zero;
    this.root.AssemblyAngularVelocity = Vector3.zero;
    this.player.Character!.PivotTo(cf);
  }

  private mark(cp: number) {
    const s = this.state;
    if (cp <= s.cp) return;
    s.cp = cp;
    // Todos pueden reunirse hasta el comienzo de la huida. Después se conserva la altura individual.
    this.group.rally = math.max(this.group.rally, math.min(cp, 6));
    this.sync();
  }

  reset() {
    const s = this.state;
    this.approach = undefined;
    this.closed = undefined;
    s.sprinting = false;
    this.body.WalkSpeed = ROAD.walk;
    s.phase = 'walk';
    s.vistaAt = undefined;
    this.ascent = undefined;
    delete this.group.climbers[tostring(this.player.UserId)];
    s.introAt = undefined;
    s.stopAt = undefined;
    s.overlookAt = undefined;
    const dest = s.cp === 12 ? highField : s.cp === 11 ? crossing : checkpoints[s.cp];
    this.place(new CFrame(dest.add(new Vector3(0, 3.6, 0))));
    if (s.cp === 6) {
      // Al reconectarse, el aviso empieza cuando el cliente ya ve el camino.
      if (this.ready) this.chase();
      else this.root.Anchored = true;
    } else if (s.cp === 2 && this.ready && !this.group.stamp) this.restHint(clock());
    else if (s.cp === 8 || s.cp === 9) this.beginClimb(true);
    else this.send();
  }

  transition(effect: Effect, finish: () => void) {
    this.busy = true;
    this.closed = undefined;
    this.root.Anchored = true;
    this.send(effect);
    const delay = effect === 'sleep' ? ROAD.cut - ROAD.sleep : effect === 'tooLate' ? ROAD.lateNotice : 0.48;
    task.delay(delay, () => {
      if (!this.ready || !this.alive()) return;
      this.busy = false;
      finish();
    });
  }

  private wake() {
    this.state.introAt = clock() - ROAD.sleep;
    this.transition('sleep', () => {
      this.state.phase = 'waking';
      this.state.introAt = clock() - ROAD.cut;
      // Dejar que la gravedad ajuste la altura de cada avatar antes del relevo.
      this.body.WalkSpeed = 0;
      this.body.AutoRotate = false;
      this.place(new CFrame(point(-4.5, 0, 3.6)));
      this.mark(0);
    });
  }

  private intro(now: number) {
    const s = this.state;
    if (s.introAt === undefined) return;
    const t = now - s.introAt;
    if (s.phase === 'waking') {
      if (t < ROAD.control) return;
      this.body.WalkSpeed = ROAD.walk;
      this.body.AutoRotate = true;
      s.phase = 'walk';
      s.introAt = undefined;
      this.send();
      return;
    }
    if (!s.quiet && t >= ROAD.press) {
      s.quiet = true;
      this.send();
    } else if (!s.quiet && t >= ROAD.alarm) this.once('alarm');
    if (t >= ROAD.sleep) this.wake();
  }

  private publishDriver() {
    const { phase, carStart, search, inserted } = this.state;
    const origin = this.group.driver?.origin ?? this.root.CFrame;
    this.group.driver = { id: this.player.UserId, origin, phase, carStart, search, inserted };
    this.sync();
  }

  enterCar() {
    const s = this.state;
    s.entered = true;
    s.phase = 'car';
    s.search = !this.group.restored.Sun;
    // Conservar la situación al subir, incluso cuando falle este intento.
    s.inserted = this.group.engine;
    s.carStart = clock();
    this.root.Anchored = true;
    this.publishDriver();
  }

  private driverSeat() {
    this.carPosition = 'seat';
    this.place(CFrame.lookAt(point(4.9, 23.48, 2.56), point(5.06, 25.85, 2.56)), true);
    this.body.Sit = true;
  }

  private drive(now: number, frame: number) {
    const s = this.state;
    const c = ROAD.car;
    if (frame >= c.seated && frame < c.outside && this.carPosition === 'door') this.driverSeat();
    if (s.phase === 'car' && frame >= (s.search ? c.wait : c.search)) {
      s.phase = 'keys';
      if (!this.group.restored.Sun) this.publishDriver();
    }
    if (s.phase === 'keys' && this.group.restored.Sun) {
      this.closed = undefined;
      s.phase = 'ignition';
      s.carStart = now;
      this.publishDriver();
      return;
    }
    if (s.phase !== 'ignition') return;
    if (frame >= c.crank && frame < c.failed) this.once('engine');
    if (frame >= c.failed && !this.group.engine) {
      this.group.engine = true;
      this.sync();
    }
    if (frame >= c.outside && this.carPosition !== 'outside') {
      this.carPosition = 'outside';
      this.body.Sit = false;
      this.place(CFrame.lookAt(point(0.95, 24.45, 3.1), point(3.01, 24.92, 3.1)), true);
    }
    if (frame >= c.end) {
      s.phase = 'walk';
      this.root.Anchored = false;
      this.group.driver = undefined;
      this.sync();
    }
  }

  sit() {
    this.group.passenger = { id: this.player.UserId };
    this.state.phase = 'bench';
    this.state.stopAt = clock();
    this.body.AutoRotate = false;
    this.body.Sit = true;
    this.place(stopAt(0).origin, true);
    this.sync();
  }

  closeEyes() {
    const s = this.state;
    if (s.phase !== 'bench' || s.stopAt === undefined || clock() - s.stopAt < ROAD.stop.wait) return;
    s.phase = 'boarding';
    s.stopAt = clock();
    this.send();
  }

  advance() {
    const s = this.state;
    const passenger = this.group.passenger;
    if (passenger?.id !== this.player.UserId || s.phase !== 'boarding' || s.stopAt === undefined) return;
    if (clock() - s.stopAt < ROAD.blink - ROAD.grace) return;
    s.phase = 'impact';
    s.stopAt = clock();
    passenger.start = s.stopAt;
    this.body.Sit = false;
    this.sync();
  }

  private impact(frame: number) {
    const take = stopAt(frame);
    if (frame < ROAD.stop.end) {
      this.moveCar(take.vehicle);
      this.place(take.origin, true);
      return;
    }
    this.state.phase = 'walk';
    this.state.stopAt = undefined;
    this.body.AutoRotate = true;
    const height =
      this.body.RigType === Enum.HumanoidRigType.R6 ? 3 : this.body.HipHeight + this.root.Size.Y / 2;
    this.place(take.origin.add(new Vector3(0, height - take.origin.Y + 0.05, 0)));
    this.finishStop();
    this.send('route');
  }

  private chase() {
    const s = this.state;
    this.closed = undefined;
    this.upright = undefined;
    this.body.AutoRotate = true;
    this.warned = false;
    this.gate = ROAD.wreck;
    s.repaired = false;
    s.pushes = 0;
    s.fellAt = undefined;
    s.stoodAt = undefined;
    s.mirrored = (s.slot + s.fails) % 2 === 1;
    s.phase = 'warning';
    s.chaseStart = clock() + (s.fails > 0 ? ROAD.retryWarning : ROAD.warning);
    this.root.Anchored = true;
    this.send('warning');
  }

  private failed(effect: 'caught' | 'fall') {
    this.state.fails++;
    this.state.sprinting = false;
    this.body.WalkSpeed = ROAD.walk;
    if (this.state.phase === 'down' && effect === 'caught') {
      this.state.phase = 'missed';
      this.transition('tooLate', () => this.reset());
      return;
    }
    if (effect === 'caught') this.state.phase = 'caught';
    this.transition(effect, () => this.reset());
  }

  // El cliente anima su propio carril. La prueba del cruce es individual incluso
  // si dos compañeros llegan al mismo obstáculo con intentos distintos.
  private blocked(d: number) {
    if (this.gate === 0 || d < this.gate) return false;
    const cf = road(this.gate);
    const side = blockedSide(this.state, this.gate);
    const x = cf.PointToObjectSpace(this.root.Position).X;
    if (side * x >= -0.5 && side * x < ROAD.lane * 2 + 1) {
      const backup = this.gate === ROAD.wreck ? 11 : 4;
      const lane = math.clamp(x, -ROAD.lane, ROAD.lane);
      this.place(road(this.gate - backup).mul(new CFrame(lane, this.root.Position.Y, 0)));
      return true;
    }
    this.gate = this.gate === ROAD.wreck ? ROAD.barricade : 0;
    return false;
  }

  private stand(now: number) {
    const s = this.state;
    if (!this.upright || s.fellAt === undefined) return;
    if (now - s.fellAt < (pushesNeeded(s) - 1) * ROAD.pushInterval) return;
    // No soltar el cuerpo inclinado ni teletransportarlo después de soltarlo.
    this.place(this.upright, true);
    this.upright = undefined;
    this.body.AutoRotate = true;
    this.body.WalkSpeed = ROAD.run;
    this.root.Anchored = false;
    s.sprinting = true;
    s.phase = 'run';
    s.stoodAt = now;
    this.send();
  }

  getUp() {
    const s = this.state;
    if (s.phase !== 'down' || !this.upright || s.pushes >= pushesNeeded(s)) return;
    const now = clock();
    if (distance(this.root.Position) <= pursuit(s, now) + 2) return this.failed('caught');
    // La red puede entregar varias pulsaciones juntas. Limitar el tiempo
    // mínimo de la secuencia completa, sin descartar las que llegan en ráfaga.
    s.pushes++;
    if (s.pushes === pushesNeeded(s)) {
      this.stand(now);
      if (!this.upright) return;
    }
    this.send();
  }

  private run(now: number, d: number) {
    const s = this.state;
    if (s.phase === 'warning') {
      if (now < s.chaseStart) return;
      this.root.Anchored = false;
      this.body.WalkSpeed = s.sprinting ? ROAD.run : ROAD.walk;
      s.phase = 'run';
      this.send('run');
    }
    if (s.phase === 'down' && s.pushes === pushesNeeded(s)) return this.stand(now);
    if (d <= pursuit(s, now) + 2) return this.failed('caught');
    if (s.phase === 'down') return;
    if (this.blocked(d)) return;
    if (!s.repaired && d >= ROAD.breakStart) return this.failed('fall');
    if (!this.warned && d >= ROAD.blinkFrom) {
      this.warned = true;
      this.send('mend');
    }
    if (d >= ROAD.stumble && s.stoodAt === undefined) {
      s.phase = 'down';
      s.fellAt = now;
      this.upright = this.root.CFrame;
      this.body.AutoRotate = false;
      // Un único apoyo físico. La cámara y los brazos los mueve la toma de Blender.
      this.place(this.upright.mul(new CFrame(0, -1.6, 0)).mul(CFrame.Angles(-1, 0, 0)), true);
      this.send('stumble');
      return;
    }
    if (d >= ROAD.wall && this.gate === 0) {
      s.sprinting = false;
      this.body.WalkSpeed = ROAD.walk;
      s.phase = 'vista';
      s.vistaAt = now;
      this.root.Anchored = true;
      this.mark(7);
    }
  }

  beginClimb(paused = false) {
    const height = math.max(0, this.state.cp - 7) * ROAD.landing;
    this.setClimb({
      height,
      at: clock(),
      phase: paused ? 'pause' : 'climb',
      grips: 0,
      brokenAt: height > catchHeight ? clock() - ROAD.hold - ROAD.pull : undefined,
    });
  }

  private setClimb(a: Ascent) {
    this.ascent = a;
    this.state.phase = a.phase;
    this.group.climbers[tostring(this.player.UserId)] = a;
    this.place(new CFrame(climbPosition(a, a.at)), true);
    this.sync();
  }

  toggleClimb() {
    const a = this.ascent;
    if (!a) return;
    const at = clock();
    this.setClimb({
      ...a,
      at,
      height: climbPosition(a, at).Y - ladder.Y,
      phase: a.phase === 'pause' ? 'climb' : 'pause',
    });
  }

  grip(hand: 'left' | 'right') {
    const a = this.ascent;
    const at = clock();
    if (!a || a.phase !== 'hang' || hand !== gripSide(a.grips)) return;
    const elapsed = gripTime(a, at);
    if (elapsed < 0 || elapsed >= ROAD.hold || at - a.at < ROAD.gripInterval) return;
    const grips = a.grips + 1;
    if (grips === ROAD.grips)
      this.setClimb({ ...a, phase: 'pull', at, grips, height: climbPosition(a, at).Y - ladder.Y });
    else this.setClimb({ ...a, at, grips });
  }

  private climb(a: Ascent, now: number) {
    const position = climbPosition(a, now);
    const height = position.Y - ladder.Y;
    this.place(new CFrame(position), true);
    if (a.phase === 'hang' && gripTime(a, now) >= ROAD.hold)
      return this.setClimb({ ...a, phase: 'drop', at: now, height });
    if (a.phase === 'drop' && now - a.at >= ROAD.drop) return this.transition('fall', () => this.reset());
    if (a.phase === 'pull' && now - a.at >= ROAD.pull + ROAD.gripInterval)
      return this.setClimb({ ...a, phase: 'climb', at: now, height: catchHeight + 4 * ROAD.rung });
    if (a.phase === 'crest' && now - a.at >= ROAD.crest) {
      this.ascent = undefined;
      delete this.group.climbers[tostring(this.player.UserId)];
      this.arrive(now);
      this.mark(10);
      return;
    }
    if (a.phase !== 'climb') return;
    if (height >= lastGrip - 0.001) return this.setClimb({ ...a, phase: 'crest', height: lastGrip, at: now });
    for (const level of [1, 2]) {
      if (height >= level * ROAD.landing && this.state.cp < 7 + level) {
        this.mark(7 + level);
        if (level === 1) this.once('plane');
      }
    }
    if (a.brokenAt === undefined && height >= catchHeight)
      this.setClimb({ ...a, phase: 'hang', height, brokenAt: now, at: now });
  }

  private standingHeight() {
    const leg =
      this.body.RigType === Enum.HumanoidRigType.R6
        ? ((this.root.Parent?.FindFirstChild('Left Leg') as BasePart | undefined)?.Size.Y ?? 2)
        : this.body.HipHeight;
    return leg + this.root.Size.Y / 2;
  }

  private arrive(now: number) {
    this.state.phase = 'doubt';
    this.state.doubtAt = now;
    this.place(new CFrame(checkpoints[10].add(Vector3.yAxis.mul(this.standingHeight()))), true);
  }

  private crossedFence(x: number, y: number) {
    const from = this.approach;
    this.approach = undefined;
    if (x <= fence) {
      this.approach = { x, y };
      return false;
    }
    if (x < 6 && y >= opening[0] - 1 && y <= opening[1] + 2) return true;
    if (!from) return false;
    // Si se perdió la muestra junto a los tablones, medir el paso por el
    // plano de la valla. Solo unir posiciones próximas del mismo recorrido.
    const dx = x - from.x;
    const dy = y - from.y;
    const limit = (2 * ROAD.walk) / metre; // Dos segundos de marcha (no está en el anexo).
    if (dx * dx + dy * dy > limit * limit) return false;
    const crossingY = from.y + (dy * (fence - from.x)) / dx;
    return crossingY >= opening[0] && crossingY <= opening[1];
  }

  private hills(now: number, p: Vector3) {
    const s = this.state;
    const { x, y } = survey(p);
    const ground = hill(x, y);
    if (p.Y < ground.Y + ROAD.fall || x < -fence || y < 0 || y > 306 || x > 322)
      return this.transition('fall', () => this.reset());
    if (math.abs(p.Y - ground.Y) > ROAD.radius) {
      this.approach = undefined;
      return;
    }
    if (s.cp === 10 && this.crossedFence(x, y)) this.mark(11);
    if (s.cp === 11 && p.X >= highField.X && math.abs(p.Z - highField.Z) < 15 * metre) this.mark(12);
    if (s.cp >= 11 && p.sub(rim).Magnitude <= ROAD.rimRadius * metre) {
      this.closed = undefined;
      s.phase = 'overlook';
      s.overlookAt = now;
      // Cada posición deja libres los pies del compañero y los bordes del talud.
      const edge = hill(lookout[0] + 0.36, lookout[1] + ((s.slot % 4) - 1.5) * 0.97);
      const stance = edge.add(Vector3.yAxis.mul(this.standingHeight()));
      this.place(CFrame.lookAt(stance, stance.add(Vector3.xAxis)), true);
      this.send();
    }
  }

  private restHint(now: number) {
    // La llamada es personal. El barco y el sello los comparte todo el grupo.
    // Volver por la nube o reunirse no reinicia la cuenta del recordatorio.
    this.reminder ??= now + ROAD.reminder;
    if (this.group.restored.Boat) this.send('delivery');
    else this.send(this.state.answered ? 'tableHint' : 'ring');
  }

  private walk(now: number, d: number, p: Vector3) {
    const s = this.state;
    if (s.cp === 0) {
      if (!this.group.engine && d >= 159) {
        this.transition('cloud', () => {
          this.reset();
          this.send('motor');
        });
        return;
      }
      if (d > ROAD.exitDistance) {
        if (!this.group.route || p.X > ROAD.exitX) {
          this.transition('cloud', () => {
            this.place(CFrame.lookAt(point(38, 460, 3.6), point(51, 455, 3.6)));
            this.send(this.group.route ? 'route' : 'loop');
          });
          return;
        }
        this.mark(1);
      }
    }
    if (s.cp === 1 && d >= 830) {
      this.mark(2);
      if (!this.group.stamp) this.restHint(now);
    }
    if (s.cp === 2) {
      if (!this.group.stamp && d >= 1031) {
        this.transition('cloud', () => this.reset());
        return;
      }
      if (this.reminder !== undefined && now >= this.reminder && !this.group.stamp) {
        this.reminder = math.huge;
        this.restHint(now);
      }
      if (this.group.stamp && d >= 1050) this.mark(3);
    }
    if (s.cp === 3) {
      if (d >= 1110) this.once('crash');
      if (d > 1165 && d < 1190 && p.X > -16) this.once('splash');
      if (d >= 1410) this.mark(4);
    }
    if (s.cp === 4) {
      if (d > 1455) this.once('joint');
      if (this.group.restored.First && d >= 1560) this.mark(5);
    }
    if (s.cp === 5 && !this.group.restored.Second) {
      // A paso normal se cruza la fila de remaches antes de poder abrir
      // los ojos. Dejar dos parpadeos de margen para detenerse (no está en el anexo).
      const ahead = distance(shadows.Second) - d;
      if (ahead >= -ROAD.radius && ahead <= 2 * ROAD.walk * ROAD.blink) this.once('rivets');
    } else if (s.cp === 5 && d >= ROAD.chase) {
      this.mark(6);
      this.chase();
    }
    if (s.cp === 7 && p.sub(foot).Magnitude < 4.1) this.beginClimb();
  }

  tick() {
    if (!this.ready || this.busy || !this.alive()) return;
    const now = clock(),
      s = this.state;
    if (s.phase === 'bed' || s.phase === 'waking') return this.intro(now);
    if (s.phase === 'impact' && s.stopAt !== undefined) return this.impact(stopFrame(s.stopAt, now));
    const frame = carFrame(s, now);
    if (frame !== undefined) return this.drive(now, frame);
    if (s.phase === 'doubt') {
      if (now - s.doubtAt! < ROAD.doubt) return;
      this.root.Anchored = false;
      s.phase = 'walk';
      return this.send();
    }
    if (s.phase === 'overlook') {
      if (now - s.overlookAt! >= ROAD.overlook) {
        s.phase = 'done';
        this.send('end');
      }
      return;
    }
    if (s.phase === 'vista') {
      if (now - s.vistaAt! < ROAD.reveal) return;
      this.root.Anchored = false;
      s.vistaAt = undefined;
      s.phase = 'walk';
      return this.send();
    }
    if (this.ascent) {
      if (this.ascent.phase !== 'pause') this.climb(this.ascent, now);
      return;
    }
    if (s.phase !== 'walk' && !chasing(s)) return;
    const p = this.root.Position;
    if (s.cp >= 10) return this.hills(now, p);
    if (p.Y < ROAD.fall) {
      if (chasing(s)) return this.failed('fall');
      this.transition('fall', () => this.reset());
      return;
    }
    const d = distance(p);
    if (s.phase !== 'walk') this.run(now, d);
    else this.walk(now, d, p);
  }
}
