import type { Gait, Pose } from 'common/client/animation/PlayerAnimation';
import { approach } from 'common/client/animation/RigAnimation';
import { ROAD } from 'game/shared/Config';

// Ajuste de animación en studs, segundos y radianes (no está en el anexo).
const WALK_STEP = ROAD.walk / ROAD.walkCadence;
const RUN_STEP = ROAD.run / ROAD.runCadence;
const MIN_SPEED = 0.12;
const SAMPLE_GAP = 0.05;
const RESPONSE = 12;
const CAMERA = { side: 0.063, rise: 0.047, runRise: 0.145, runSide: 0.119, depth: 0.014, runDepth: 0.081 };

// Un ciclo por cada dos apoyos, compartido por piernas, sonido y ojos.
// La fase se conserva al parar. Empujar una pared no hace avanzar el paso.
export class Walk implements Gait {
  phase = 0;
  amount = 0;
  offset = Vector3.zero;
  private last: Vector3;
  private elapsed = 0;
  private viewPhase = 0;
  private viewRate = 0;
  private speed = 0;
  private forward = 0;
  private across = 0;
  private running = 0;

  constructor(readonly root: BasePart) {
    this.last = root.Position;
  }

  step(dt: number, movingAllowed: boolean) {
    const position = this.root.Position;
    const delta = position.sub(this.last);
    this.last = position;
    const flat = new Vector3(delta.X, 0, delta.Z);
    const distance = flat.Magnitude;
    // El render puede repetir la misma posición entre dos actualizaciones
    // físicas. Medir desde la última muestra evita alternar carrera y reposo.
    this.elapsed += dt;
    // Un traslado de punto de control o una caída no son una zancada.
    if (!movingAllowed || dt <= 0 || delta.Magnitude > 0.6 + 2 * ROAD.run * this.elapsed) {
      this.amount = 0;
      this.running = 0;
      this.elapsed = 0;
      this.speed = 0;
      this.viewPhase = this.phase;
      this.viewRate = 0;
    } else {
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
      this.amount = approach(this.amount, math.sqrt(pace), RESPONSE, dt);
      if (this.amount < 0.002) this.amount = 0;
    }
    return this.pose();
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
    const arm = reach * this.forward * (0.33 + 0.32 * run);
    const bend = 0.2 + weight * (0.17 + 0.63 * run);
    const viewRise = math.cos(2 * this.viewPhase - 0.32) * weight;
    this.offset = new Vector3(
      (CAMERA.side + (CAMERA.runSide - CAMERA.side) * run) * math.cos(this.viewPhase) * weight -
        weight * this.across * 0.024,
      viewRise * (CAMERA.rise + (CAMERA.runRise - CAMERA.rise) * run),
      (CAMERA.depth + (CAMERA.runDepth - CAMERA.depth) * run) *
        this.forward *
        weight *
        math.sin(2 * this.viewPhase),
    );
    return {
      hipL: swing + 0.42 * kneeL,
      hipR: -swing + 0.42 * kneeR,
      sideL: lateral,
      sideR: -lateral,
      kneeL: -kneeL,
      kneeR: -kneeR,
      armL: -arm,
      armR: arm,
      rollL: -0.07 - 0.2 * lateral,
      rollR: 0.07 + 0.2 * lateral,
      elbowL: bend - 0.3 * arm,
      elbowR: bend + 0.3 * arm,
      bob: rise * (0.073 + 0.043 * run),
      lean: -weight * this.forward * (0.055 + 0.16 * run),
      waist: 0,
      nod: rise * 0.024,
      twist: swing * 0.18,
      sway: -transfer * 0.031 - this.across * weight * 0.068,
      lookAround: 0,
    };
  }
}
