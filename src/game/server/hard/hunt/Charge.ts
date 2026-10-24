// La embestida del hijo del modo difícil (docs/modo-dificil.md, secciones 3 y 13):
//   windup  se agacha CHARGE_WINDUP s, gruñe y mira a la presa; al final fija la dirección
//   charge  corre en línea recta al doble de su velocidad CHARGE_DURATION s; golpea si una presa
//           queda a HIT_DISTANCE y dentro del cono CHARGE_CONE; choca si hay algo al frente
//   stun    si falla, queda aturdido CHARGE_STUN s (la ventana para huir)
// Después de la embestida espera CHARGE_COOLDOWN s (se cuenta desde que termina). La dirección se
// fija una vez y no se vuelve a apuntar: un paso de lado la esquiva (por eso es justa).
// Hoja de HardSon: no lo importa. HardSon le pasa sus ganchos (ChargeHooks) y llama a run() desde un
// hilo propio; run() espera (task.wait) hasta que termina todo, con su propio ritmo CHARGE_TICK
// porque a 30 studs/s un pensamiento de HUNT_TICK (0.25 s) se saltaría a la presa.
import { Players, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { flat, type Prey } from 'game/server/creatures/PreyKit';
import * as Config from 'game/shared/Config';

const H = Config.HardMode;

export type ChargeStage = 'windup' | 'charge' | 'stun';
// hit: golpeó a alguien · miss: falló y quedó aturdido · cancelled: lo borraron a mitad de camino
export type ChargeResult = 'hit' | 'miss' | 'cancelled';

export interface ChargeHooks {
  stage: (stage: ChargeStage) => void; // cambia de etapa (fase y animación)
  speed: () => number; // su velocidad normal esta noche (la embestida la multiplica)
  targets: () => Prey[]; // presas que puede golpear ahora (ya con la señal de 1 s cumplida)
  strike: (prey: Prey) => boolean; // golpea; false si HardHunt lo impide (guardia de golpe)
  ignored: () => Instance[]; // otros hijos: no cuentan como obstáculo
  blockedAt: (position: Vector3) => boolean; // ¿ahí no puede entrar? (el borde del refugio)
  cooldown?: () => number;
  stunDuration?: () => number;
  windupDuration?: () => number;
}

export class Charge {
  private readonly root: BasePart;
  private cooldownUntil = 0;

  constructor(
    private readonly model: Model,
    private readonly humanoid: Humanoid,
    private readonly hooks: ChargeHooks,
  ) {
    this.root = model.PrimaryPart!;
  }

  private getCooldown(): number {
    return this.hooks.cooldown ? this.hooks.cooldown() : H.CHARGE_COOLDOWN;
  }

  private getStunDuration(): number {
    return this.hooks.stunDuration ? this.hooks.stunDuration() : H.CHARGE_STUN;
  }

  private getWindupDuration(): number {
    return this.hooks.windupDuration ? this.hooks.windupDuration() : H.CHARGE_WINDUP;
  }

  ready(now: number): boolean {
    return now >= this.cooldownUntil;
  }

  cooldownLeft(now: number): number {
    return math.max(0, this.cooldownUntil - now);
  }

  inRange(distance: number): boolean {
    return distance >= H.CHARGE_MIN_DIST && distance <= H.CHARGE_MAX_DIST;
  }

  // Todo el ataque. Espera; llamar desde un hilo propio.
  run(prey: Prey): ChargeResult {
    this.windUp(prey);
    if (!this.alive()) {
      return 'cancelled';
    }
    const direction = this.directionTo(prey);
    const result = this.rush(direction);
    this.cooldownUntil = os.clock() + this.getCooldown();
    if (result === 'miss') {
      this.stun();
    } else if (result === 'hit') {
      this.stopWalking(); // sin esto sigue corriendo hasta el próximo pensamiento y atraviesa a la presa
    }
    return result;
  }

  // Encadena hasta `count` embestidas consecutivas (para el Hijo Mayor).
  // Cada una tiene 1 s de windup (la señal previa).
  // Si golpea, corta la cadena y se retira. Si choca contra pared, corta la cadena y se aturde.
  // Si agota los intentos sin golpear, se aturde.
  runChain(prey: Prey, count: number): ChargeResult {
    for (let i = 0; i < count; i++) {
      this.windUp(prey, 1.0);
      if (!this.alive()) {
        return 'cancelled';
      }
      const direction = this.directionTo(prey);
      const wallRay = this.wallRayParams();
      const rushResult = this.rushWithCheck(direction, wallRay);
      if (rushResult.result === 'hit') {
        this.cooldownUntil = os.clock() + this.getCooldown();
        this.stopWalking();
        return 'hit';
      }
      if (rushResult.result === 'cancelled') {
        return 'cancelled';
      }
      if (rushResult.crashed) {
        this.cooldownUntil = os.clock() + this.getCooldown();
        this.stun();
        return 'miss';
      }
      if (i === count - 1) {
        this.cooldownUntil = os.clock() + this.getCooldown();
        this.stun();
        return 'miss';
      }
      this.stopWalking();
    }
    this.cooldownUntil = os.clock() + this.getCooldown();
    return 'miss';
  }

  private alive(): boolean {
    return this.model.Parent !== undefined;
  }

  // --- Agacharse ------------------------------------------------------------------------------

  // Quieto, mirando a la presa, gruñendo. Es la señal: el pasto se aplana (HardSon) y se oye.
  private windUp(prey: Prey, overrideDuration?: number) {
    this.hooks.stage('windup');
    this.stopWalking();
    Sfx.at(this.root, 'son.growl', { volume: 2 });
    const duration = overrideDuration ?? this.getWindupDuration();
    const endsAt = os.clock() + duration;
    while (this.alive() && os.clock() < endsAt) {
      this.faceToward(this.directionTo(prey));
      task.wait(H.CHARGE_TICK);
    }
  }

  private directionTo(prey: Prey): Vector3 {
    const toPrey = flat(prey.root.Position).sub(flat(this.root.Position));
    return toPrey.Magnitude > 0.1 ? toPrey.Unit : flat(this.root.CFrame.LookVector).Unit;
  }

  private faceToward(direction: Vector3) {
    const at = this.root.Position;
    this.model.PivotTo(CFrame.lookAt(at, at.add(direction)));
  }

  private stopWalking() {
    this.humanoid.WalkSpeed = 0;
    this.humanoid.MoveTo(this.root.Position);
  }

  // --- Embestida ------------------------------------------------------------------------------

  // Corre en línea recta hacia `direction`. 'hit' si golpea; 'miss' al agotarse el tiempo o chocar.
  private rush(direction: Vector3): ChargeResult {
    const wallRay = this.wallRayParams();
    return this.rushWithCheck(direction, wallRay).result;
  }

  private rushWithCheck(
    direction: Vector3,
    wallRay: RaycastParams,
  ): { result: ChargeResult; crashed: boolean } {
    this.hooks.stage('charge');
    this.humanoid.WalkSpeed = this.hooks.speed() * H.CHARGE_SPEED_MULT;
    this.humanoid.MoveTo(this.root.Position.add(direction.mul(H.CHARGE_RUN_AHEAD)));
    const endsAt = os.clock() + H.CHARGE_DURATION;
    while (this.alive()) {
      task.wait(H.CHARGE_TICK);
      if (this.crashed(direction, wallRay)) {
        return { result: 'miss', crashed: true };
      }
      if (os.clock() >= endsAt) {
        return { result: 'miss', crashed: false };
      }
      const target = this.preyInCone(direction);
      if (target && this.hooks.strike(target)) {
        return { result: 'hit', crashed: false };
      }
    }
    return { result: 'cancelled', crashed: false };
  }

  // Choca si algo sólido está a CHARGE_WALL_RAY studs al frente, o si va a entrar donde no puede.
  private crashed(direction: Vector3, params: RaycastParams): boolean {
    const origin = this.root.Position;
    if (this.hooks.blockedAt(origin.add(direction.mul(H.CHARGE_WALL_RAY)))) {
      return true;
    }
    return Workspace.Raycast(origin, direction.mul(H.CHARGE_WALL_RAY), params) !== undefined;
  }

  // El suelo (sus colinas son WedgeParts), los jugadores y los demás hijos no cuentan como pared.
  private wallRayParams(): RaycastParams {
    const params = new RaycastParams();
    params.FilterType = Enum.RaycastFilterType.Exclude;
    params.RespectCanCollide = true;
    const ignore: Instance[] = [this.model, ...this.hooks.ignored()];
    const ground = Workspace.FindFirstChild('Ground');
    if (ground) {
      ignore.push(ground);
    }
    for (const player of Players.GetPlayers()) {
      if (player.Character) {
        ignore.push(player.Character);
      }
    }
    params.FilterDescendantsInstances = ignore;
    return params;
  }

  // La presa más cercana a HIT_DISTANCE cuyo ángulo con la dirección de la embestida es ≤ CHARGE_CONE.
  private preyInCone(direction: Vector3): Prey | undefined {
    let best: Prey | undefined;
    const here = flat(this.root.Position);
    for (const prey of this.hooks.targets()) {
      const offset = flat(prey.root.Position).sub(here);
      const reachable =
        offset.Magnitude <= H.HIT_DISTANCE &&
        math.abs(prey.root.Position.Y - this.root.Position.Y) <= H.HIT_HEIGHT;
      if (reachable && this.isInCone(direction, offset) && (!best || offset.Magnitude < best.distance)) {
        best = { ...prey, distance: offset.Magnitude };
      }
    }
    return best;
  }

  private isInCone(direction: Vector3, offset: Vector3): boolean {
    if (offset.Magnitude < 0.1) {
      return true; // encima de él: no hay ángulo que medir
    }
    const cosine = math.clamp(direction.Dot(offset.Unit), -1, 1);
    return math.deg(math.acos(cosine)) <= H.CHARGE_CONE;
  }

  // --- Aturdimiento ---------------------------------------------------------------------------

  private stun(overrideDuration?: number) {
    this.hooks.stage('stun');
    this.stopWalking();
    Sfx.at(this.root, 'son.growl', { volume: 1.5, speed: 0.6 });
    const duration = overrideDuration ?? this.getStunDuration();
    const endsAt = os.clock() + duration;
    while (this.alive() && os.clock() < endsAt) {
      task.wait(H.CHARGE_TICK);
    }
  }
}
