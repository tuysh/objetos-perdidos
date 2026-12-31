import { Workspace } from '@rbxts/services';
import { ROAD } from 'game/shared/Config';
import {
  carFrame,
  type Effect,
  type Personal,
  type Shared,
  pursuit,
  type Shadow,
} from 'game/shared/road/Journey';
import { checkpoints, distance, foot, point, roomOffset } from 'game/shared/road/Route';
import { Remotes } from 'game/shared/Remotes';

const clock = () => Workspace.GetServerTimeNow();

export class Traveler {
  ready = false;
  busy = false;
  next = 0;
  closed?: { start: number; key?: Shadow; tap: boolean };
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
    return this.ready && !this.busy && this.alive() && this.state.phase !== 'waking';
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
    const dest = checkpoints[s.cp];
    this.place(new CFrame(dest.add(new Vector3(0, 3.6, 0))));
    if (s.cp === 6) {
      // Al reconectarse, el aviso empieza cuando el cliente ya ve el camino.
      if (this.ready) this.chase();
      else this.root.Anchored = true;
    } else if (s.cp === 8 || s.cp === 9) this.beginClimb(true);
    else this.send();
  }

  stand() {
    this.state.phase = 'room';
    this.state.introAt = undefined;
    this.place(new CFrame(point(-572, 190, 93.6).add(roomOffset(this.state.slot))));
    this.send();
  }

  transition(effect: Effect, finish: () => void) {
    this.busy = true;
    this.closed = undefined;
    this.root.Anchored = true;
    this.send(effect);
    task.delay(effect === 'sleep' ? ROAD.cut - ROAD.sleep : 0.48, () => {
      if (!this.alive()) return;
      this.busy = false;
      finish();
    });
  }

  wake() {
    // También se puede volver a la almohada después de explorar el cuarto.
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
    this.state.phase = 'bench';
    this.place(CFrame.lookAt(point(49.8, 456, 3.65), point(20, 470, 3.65)), true);
    this.body.Sit = true;
    if (this.seen.has('route')) this.once('bus');
    else this.once('route');
    this.sync();
  }

  rise() {
    this.body.Sit = false;
    this.state.phase = 'walk';
    this.place(CFrame.lookAt(point(46, 458, 4), point(23, 526, 4)));
    this.send();
  }

  private chase() {
    const s = this.state;
    s.phase = 'warning';
    s.chaseStart = clock() + (s.fails > 0 ? ROAD.retryWarning : ROAD.warning);
    this.root.Anchored = true;
    this.send('warning');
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
    if (d <= pursuit(s, now) + 2) {
      s.fails++;
      this.transition('caught', () => this.reset());
    } else if (d >= ROAD.wall) {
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
      if (d >= 475 && d <= 513) this.once('spring');
      if (d > ROAD.exitDistance) {
        if (!this.group.route || p.X > ROAD.exitX) {
          this.transition('cloud', () => {
            this.place(CFrame.lookAt(point(38, 460, 3.6), point(51, 455, 3.6)));
            this.once('loop');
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
    const frame = carFrame(s, now);
    if (frame !== undefined) return this.drive(now, frame);
    if (s.phase === 'climb') {
      this.climb(dt);
      return;
    }
    if (s.phase !== 'walk' && s.phase !== 'run' && s.phase !== 'warning') return;
    const p = this.root.Position;
    if (p.Y < (s.cp === 10 ? ROAD.height : 0) + ROAD.fall) {
      this.transition('fall', () => this.reset());
      return;
    }
    const d = distance(p);
    if (s.phase !== 'walk') this.run(now, d);
    else this.walk(now, d, p);
  }
}
