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
  type Shadow,
} from 'game/shared/road/Journey';
import { checkpoints, distance, foot, point, road, roomOffset } from 'game/shared/road/Route';
import { stopAt, stopFrame } from 'game/shared/road/Stop';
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
  private climbHeight = 0;
  private reminder = math.huge;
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
    } else if (state.phase === 'done') this.place(new CFrame(checkpoints[10]), true);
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
    this.closed = undefined;
    s.sprinting = false;
    this.body.WalkSpeed = ROAD.walk;
    s.phase = 'walk';
    s.introAt = undefined;
    s.stopAt = undefined;
    const dest = checkpoints[s.cp];
    this.place(new CFrame(dest.add(new Vector3(0, 3.6, 0))));
    if (s.cp === 6) {
      // Al reconectarse, el aviso empieza cuando el cliente ya ve el camino.
      if (this.ready) this.chase();
      else this.root.Anchored = true;
    } else if (s.cp === 8 || s.cp === 9) this.beginClimb(true);
    else this.send();
  }

  transition(effect: Effect, finish: () => void) {
    this.busy = true;
    this.closed = undefined;
    this.root.Anchored = true;
    this.send(effect);
    const delay = effect === 'sleep' ? ROAD.cut - ROAD.sleep : effect === 'tooLate' ? ROAD.lateNotice : 0.48;
    task.delay(delay, () => {
      if (!this.alive()) return;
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
    const { phase, carStart, search } = this.state;
    const origin = this.group.driver?.origin ?? this.root.CFrame;
    this.group.driver = { id: this.player.UserId, origin, phase, carStart, search };
    this.sync();
  }

  enterCar() {
    const s = this.state;
    s.entered = true;
    s.phase = 'car';
    s.search = !this.group.restored.Sun;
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
    if (this.state.phase === 'down' && effect === 'caught') {
      this.state.phase = 'missed';
      this.transition('tooLate', () => this.reset());
      return;
    }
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
      s.phase = 'walk';
      this.mark(7);
    }
  }

  beginClimb(paused = false) {
    this.climbHeight = math.max(0, this.state.cp - 7) * ROAD.landing;
    this.state.phase = paused ? 'pause' : 'climb';
    this.positionOnLadder();
    this.send();
  }

  private positionOnLadder() {
    this.place(new CFrame(foot.add(new Vector3(0, this.climbHeight + 3, 0))), true);
  }

  private climb(dt: number) {
    const prev = this.climbHeight;
    this.climbHeight += dt * ROAD.climb;
    if (this.climbHeight >= ROAD.height) {
      this.state.phase = 'walk';
      this.place(new CFrame(checkpoints[10].add(new Vector3(0, 3.6, 0))));
      this.mark(10);
      return;
    }
    this.positionOnLadder();
    for (const level of [1, 2]) {
      const y = level * ROAD.landing;
      if (prev < y && this.climbHeight >= y) {
        this.mark(7 + level);
        if (level === 1) this.once('plane');
      }
    }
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
            if (this.group.route) this.send('route');
            else this.once('loop');
          });
          return;
        }
        this.mark(1);
      }
    }
    if (s.cp === 1 && d >= 830) {
      this.mark(2);
      this.once('ring');
      this.reminder = now + ROAD.reminder;
    }
    if (s.cp === 2) {
      if (!this.group.stamp && d >= 1031) {
        this.transition('cloud', () => this.reset());
        return;
      }
      if (now >= this.reminder && !this.group.stamp) {
        this.reminder = math.huge;
        this.send('ring');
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
    if (s.cp === 5 && this.group.restored.Second && d >= ROAD.chase) {
      this.mark(6);
      this.chase();
    }
    if (s.cp === 7 && p.sub(foot).Magnitude < 4.1) this.beginClimb();
  }

  tick(dt: number) {
    if (!this.ready || this.busy || !this.alive()) return;
    const now = clock(),
      s = this.state;
    if (s.phase === 'bed' || s.phase === 'waking') return this.intro(now);
    if (s.phase === 'impact' && s.stopAt !== undefined) return this.impact(stopFrame(s.stopAt, now));
    const frame = carFrame(s, now);
    if (frame !== undefined) return this.drive(now, frame);
    if (s.phase === 'climb') {
      this.climb(dt);
      return;
    }
    if (s.phase !== 'walk' && !chasing(s)) return;
    const p = this.root.Position;
    if (p.Y < (s.cp === 10 ? ROAD.height : 0) + ROAD.fall) {
      if (chasing(s)) return this.failed('fall');
      this.transition('fall', () => this.reset());
      return;
    }
    const d = distance(p);
    if (s.phase !== 'walk') this.run(now, d);
    else this.walk(now, d, p);
  }
}
