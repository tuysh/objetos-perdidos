import type { Gait, Pose } from 'common/client/animation/PlayerAnimation';
import { approach } from 'common/client/animation/RigAnimation';
import { ROAD } from 'game/shared/Config';

// Ajuste de animación en studs, segundos y radianes (no está en el anexo).
const WALK_STEP = ROAD.walk / ROAD.walkCadence;
const RUN_STEP = ROAD.run / ROAD.runCadence;
const MIN_SPEED = 0.12;
const SAMPLE_GAP = 0.05;
const RESPONSE = 12;
const LENS_RESPONSE = 4;
const CAMERA = {
  side: 0.063,
  rise: 0.047,
  runRise: 0.089,
  depth: 0.014,
  walkPitch: math.rad(0.65),
  runPitch: math.rad(1.95),
  walkBank: math.rad(0.95),
  runBank: math.rad(2.65),
  maxBank: math.rad(4),
};
const TURN_LIMIT = math.rad(24);

// Dos ritmos que no se repiten con cada par de pasos. El mismo esfuerzo
// empuja el brazo y carga el apoyo sin generar ruido aleatorio por cuadro.
function effort(phase: number) {
  return 0.64 * math.sin(phase * 0.73) + 0.36 * math.sin(phase * 1.37 + 1.1);
}

// Un ciclo por cada dos apoyos, compartido por piernas, sonido y ojos.
// La fase se conserva al parar. Empujar una pared no hace avanzar el paso.
export class Walk implements Gait {
  phase = 0;
  amount = 0;
  sprint = 0;
  offset = Vector3.zero;
  pitch = 0;
  bank = 0;
  private turn = 0;
  private facing: Vector3;
  private last: Vector3;
  private elapsed = 0;
  private viewPhase = 0;
  private viewRate = 0;
  private speed = 0;
  private forward = 0;
  private across = 0;
  private running = 0;

  constructor(
    readonly root: BasePart,
    private readonly isR6: boolean,
  ) {
    this.facing = root.CFrame.LookVector;
    this.last = root.Position;
  }

  step(dt: number, movingAllowed: boolean) {
    const position = this.root.Position;
    const delta = position.sub(this.last);
    this.last = position;
    const heading = this.root.CFrame.VectorToObjectSpace(this.facing);
    this.facing = this.root.CFrame.LookVector;
    const flat = new Vector3(delta.X, 0, delta.Z);
    const distance = flat.Magnitude;
    // El render puede repetir la misma posición entre dos actualizaciones
    // físicas. Medir desde la última muestra evita alternar carrera y reposo.
    this.elapsed += dt;
    // Un traslado de punto de control o una caída no son una zancada.
    if (!movingAllowed || dt <= 0 || delta.Magnitude > 0.6 + 2 * ROAD.run * this.elapsed) {
      this.turn = 0;
      this.amount = 0;
      this.sprint = 0;
      this.running = 0;
      this.elapsed = 0;
      this.speed = 0;
      this.viewPhase = this.phase;
      this.viewRate = 0;
    } else {
      // Los hombros tardan un instante en seguir la mirada al girar.
      const yaw = math.atan2(-heading.X, -heading.Z);
      this.turn = math.clamp(this.turn + yaw, -TURN_LIMIT, TURN_LIMIT) * math.exp(-8 * dt);
      const interval = this.elapsed;
      const moved = distance > MIN_SPEED * dt;
      if (moved || this.elapsed >= SAMPLE_GAP) {
        this.speed = moved ? distance / interval : 0;
        this.elapsed = 0;
      }
      const run = math.clamp((this.speed - ROAD.walk) / (ROAD.run - ROAD.walk), 0, 1);
      const pace = math.min(1, this.speed / ROAD.walk);
      if (moved) {
        const direction = this.root.CFrame.VectorToObjectSpace(flat.div(distance));
        const blend = this.amount === 0 ? 1 : 1 - math.exp(-RESPONSE * interval);
        this.forward += (-direction.Z - this.forward) * blend;
        this.across += (direction.X - this.across) * blend;
        // Con el stick a medio recorrido también se acorta el paso.
        const length = WALK_STEP * (0.56 + 0.44 * pace) + (RUN_STEP - WALK_STEP) * run;
        this.phase += (math.pi * distance) / length;
        this.viewRate = (this.phase - this.viewPhase) / interval;
      }
      // Repartir cada muestra física entre cuadros de cámara. Nunca anticipar
      // el próximo apoyo ni alterar la fase que dispara el sonido y la pose.
      this.viewPhase = math.min(this.phase, this.viewPhase + this.viewRate * dt);
      this.running = approach(this.running, run, RESPONSE, dt);
      // La apertura sigue el desplazamiento medido, no el botón de correr.
      this.sprint = approach(this.sprint, run, LENS_RESPONSE, dt);
      this.amount = approach(this.amount, math.sqrt(pace), RESPONSE, dt);
      if (this.amount < 0.002) this.amount = 0;
    }
    this.eyes();
    return this.pose();
  }

  private eyes() {
    const p = this.viewPhase;
    const run = this.running;
    const drive = (0.14 + 0.86 * run) * effort(p);
    const load = math.cos(2 * p - 0.32 - 0.14 * drive);
    const rise = CAMERA.rise + (CAMERA.runRise - CAMERA.rise) * run + 0.018 * drive;
    const side = (CAMERA.side + 0.023 * run) * math.cos(p) + 0.029 * drive;
    const depth = CAMERA.depth + run * 0.025;
    this.offset = new Vector3(
      side - this.across * 0.024 + this.turn * 0.06,
      rise * load,
      this.forward * depth * math.sin(2 * p) - 0.018 * drive,
    ).mul(this.amount);
    // La cabeza cede al apoyar y rebota al despegar.
    const pitch = CAMERA.walkPitch + (CAMERA.runPitch - CAMERA.walkPitch) * run;
    const nod = math.cos(2 * p - 0.57 - 0.22 * drive);
    const rebound = 0.16 * math.sin(4 * p - 0.6);
    this.pitch = this.amount * pitch * (nod + rebound + 0.28 * drive - 0.32 * run);
    const bank = CAMERA.walkBank + (CAMERA.runBank - CAMERA.walkBank) * run;
    const tilt = bank * (math.sin(p - 0.42) + 0.42 * drive - 0.52 * this.across + this.turn);
    this.bank = this.amount * math.clamp(tilt, -CAMERA.maxBank, CAMERA.maxBank);
  }

  private pose(): Pose {
    const weight = this.amount;
    const run = this.running;
    const reach = math.sin(this.phase) * weight;
    const transfer = math.cos(this.phase) * weight;
    // El peso baja un instante después de tocar el suelo. La rodilla
    // se recoge antes de que el pie cruce por debajo de la cadera.
    const rise = math.cos(2 * this.phase - 0.32) * weight;
    const lift = math.cos(this.phase + 0.28) * weight * (0.66 + 0.54 * run);
    const kneeL = 0.1 * weight + math.max(0, lift);
    const kneeR = 0.1 * weight + math.max(0, -lift);
    const swing = reach * this.forward * (0.55 + 0.22 * run);
    const lateral = reach * this.across * (0.46 + 0.11 * run);
    // Los brazos siguen las muestras interpoladas de los ojos. En R6
    // sube más el hombro porque el brazo no se dobla por el codo.
    const drive = run * effort(this.viewPhase);
    const pump = math.sin(this.viewPhase + 0.12 * run) * weight * this.forward;
    const reachUp = this.isR6 ? 0.68 : 0.48;
    const arm = pump * (0.33 + reachUp * run + 0.09 * drive);
    const raise = weight * run * (this.isR6 ? 0.46 : 0.25);
    const bend = 0.2 + weight * (0.17 + 0.84 * run + 0.07 * drive);
    const flex = 0.1 * pump + 0.23 * run * weight * this.forward * math.sin(this.viewPhase - 0.32);
    const open = 0.07 + 0.2 * lateral;
    return {
      hipL: swing + 0.42 * kneeL,
      hipR: -swing + 0.42 * kneeR,
      sideL: lateral,
      sideR: -lateral,
      kneeL: -kneeL,
      kneeR: -kneeR,
      armL: raise - arm,
      armR: raise + arm,
      rollL: -open - run * (0.06 + 0.16 * pump),
      rollR: open + run * (0.06 - 0.16 * pump),
      elbowL: bend - flex,
      elbowR: bend + flex,
      bob: rise * (0.073 + 0.043 * run),
      lean: -weight * this.forward * (0.055 + 0.16 * run),
      waist: 0,
      nod: rise * 0.024,
      twist: -swing * (0.18 + 0.16 * run) - this.turn,
      sway: -transfer * 0.031 - this.across * weight * 0.068,
      lookAround: 0,
    };
  }
}
