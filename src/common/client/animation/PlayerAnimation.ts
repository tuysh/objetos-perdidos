// El jugador (R15 o R6): caminar, respirar, mirar
// alrededor, saltar encogido, caer "flotando", aterrizar aplastado, sostener la herramienta, el
// golpe de pala (atributo DigAt del personaje) y desplomarse al morir.
//
// Cada cuadro se arma una pose (los ángulos de cada articulación, en radianes) por capas, en este
// orden: caminar → quieto → en el aire → aterrizaje → agachado → herramienta → pala → muerte. Cada capa
// suma o mezcla sobre lo que dejó la anterior; al final se aplica a los Motor6D.
import * as Sfx from 'common/shared/Sfx';
import { angles, approach, horizontalSpeed, RigAnimation, random, TAU } from './RigAnimation';

const DIG_SWING_SECONDS = 0.42;
const DREAMER_STRIDE = 4.2; // studs por paso del soñador (más corto que un personaje normal)
const NORMAL_STRIDE = 5.5;

// L = izquierda, R = derecha. hip/knee/arm/elbow giran hacia delante (X); roll abre el brazo (Z).
export interface Pose {
  hipL: number;
  hipR: number;
  sideL?: number;
  sideR?: number;
  kneeL: number;
  kneeR: number;
  armL: number;
  armR: number;
  rollL: number;
  rollR: number;
  elbowL: number;
  elbowR: number;
  bob: number; // sube o baja todo el cuerpo (studs)
  lean: number; // inclina el torso hacia delante
  waist: number; // giro extra de la cintura (respirar, palear)
  nod: number; // cabeza arriba / abajo
  twist: number; // cadera y hombros giran al caminar
  sway: number; // balanceo de lado al caminar
  lookAround: number; // cabeza a los lados
}

// Un lugar puede elegir otra marcha sin reemplazar el avatar ni las capas
// de herramientas, saltos y reposo. La fase marca el contacto de cada pie.
export interface Gait {
  readonly phase: number;
  readonly amount: number;
  step(dt: number, movingAllowed: boolean): Pose;
}

type GaitFactory = (root: BasePart, localPlayer: boolean, isR6: boolean) => Gait;
let createGait: GaitFactory | undefined;
export function setPlayerGait(factory: GaitFactory) {
  createGait = factory;
}

export class PlayerAnimation extends RigAnimation {
  private readonly humanoid: Humanoid;
  private readonly isLocalPlayer: boolean;
  private readonly isR6: boolean;
  private readonly groundReach: number; // del centro de la raíz al suelo, para saber si pisa
  private readonly stride: number;
  private gait?: Gait;

  // Cada mezcla va de 0 a 1 y se suaviza con approach()
  private walkAmount = 0;
  private airAmount = 0;
  private holdAmount = 0;
  private deathAmount = 0;
  private crouchAmount = 0;
  private landingSquash = 0;

  private secondsInAir = 0;
  private fastestFall = 0;
  private wasGrounded = true;
  private headTilt = 0;
  private headTiltGoal = 0;
  private headTiltUntil = 0;
  private nextHeadTiltAt = os.clock() + random.NextNumber(3, 8);
  private digSeconds?: number; // segundos desde el último golpe de pala (undefined = no cava)
  private digHitPlayed = false;

  constructor(character: Model, root: BasePart, humanoid: Humanoid, isLocalPlayer: boolean) {
    super(character, root);
    this.humanoid = humanoid;
    this.isLocalPlayer = isLocalPlayer;
    this.isR6 = humanoid.RigType === Enum.HumanoidRigType.R6;
    this.groundReach = (this.isR6 ? 3 : humanoid.HipHeight + root.Size.Y / 2) + 0.9;
    this.stride = character.GetAttribute('Dreamer') === true ? DREAMER_STRIDE : NORMAL_STRIDE;
    character.GetAttributeChangedSignal('DigAt').Connect(() => {
      this.digSeconds = 0;
      this.digHitPlayed = false;
    });
  }

  protected step(dt: number, now: number) {
    const isDead = this.humanoid.Health <= 0;
    // El Animator puede arrancar antes de que el servidor comunique el destino.
    this.gait ??= createGait?.(this.root, this.isLocalPlayer, this.isR6);
    const isGrounded =
      this.gait && this.isLocalPlayer
        ? this.root.Anchored || this.humanoid.FloorMaterial !== Enum.Material.Air
        : !this.isNearCamera || this.isGrounded(this.groundReach);
    this.trackJumpAndLanding(dt, isGrounded, isDead);

    this.airAmount = approach(this.airAmount, isGrounded ? 0 : 1, 12, dt);
    let pose: Pose;
    if (this.gait) {
      pose = this.gait.step(dt, isGrounded && !isDead && !this.humanoid.Sit && !this.root.Anchored);
      this.phase = this.gait.phase;
      this.walkAmount = this.gait.amount;
    } else {
      const speed = horizontalSpeed(this.velocity);
      this.walkAmount = approach(this.walkAmount, isGrounded ? math.clamp(speed / 15, 0, 1.25) : 0, 9, dt);
      if (isGrounded) this.phase += ((dt * speed) / this.stride) * TAU;
      pose = this.walkPose();
    }
    this.addIdle(pose, now, dt);
    this.blendAir(pose);
    this.addLanding(pose, dt);
    this.addCrouch(pose, dt);
    this.blendTool(pose, dt);
    this.addDigSwing(pose, dt);
    this.blendDeath(pose, dt, isDead);
    this.applyPose(pose);

    const canStep = isGrounded && this.walkAmount > 0.25 && !isDead;
    const contact = (this.gait || canStep) && this.footTouchedGround();
    if (canStep && contact) {
      this.playFootstep(
        (this.isLocalPlayer ? 0.3 : 0.4) * math.clamp(this.walkAmount, 0.5, 1),
        this.isLocalPlayer,
      );
    }
  }

  // Suena al saltar y al caer de alto; mide cuánto lleva en el aire y lo rápido que cae.
  private trackJumpAndLanding(dt: number, isGrounded: boolean, isDead: boolean) {
    if (isGrounded) {
      if (this.secondsInAir > 0.3 && !isDead) {
        this.landingSquash = math.clamp(-this.fastestFall / 45, 0.35, 1);
        Sfx.at(this.root, 'land', { volume: 0.15 + 0.3 * this.landingSquash, maxDistance: 40 });
      }
      this.secondsInAir = 0;
      this.fastestFall = 0;
    } else {
      const justJumped = this.wasGrounded && this.velocity.Y > 6;
      if (justJumped && !isDead) {
        Sfx.at(this.root, 'jump', { volume: 0.25, vary: 0.08, maxDistance: 40 });
      }
      this.secondsInAir += dt;
      this.fastestFall = math.min(this.fastestFall, this.velocity.Y);
    }
    this.wasGrounded = isGrounded;
  }

  // Caminar: piernas, rodillas que se doblan al levantar el pie y brazos opuestos.
  private walkPose(): Pose {
    const walk = this.walkAmount;
    const swing = math.sin(this.phase);
    const lift = math.cos(this.phase);
    return {
      hipL: 0.7 * walk * swing,
      hipR: -0.7 * walk * swing,
      kneeL: -(0.12 * walk + 0.95 * walk * math.max(0, lift)),
      kneeR: -(0.12 * walk + 0.95 * walk * math.max(0, -lift)),
      armL: -0.55 * walk * swing,
      armR: 0.55 * walk * swing,
      rollL: -0.07,
      rollR: 0.07,
      elbowL: 0.2 + 0.25 * walk,
      elbowR: 0.2 + 0.25 * walk,
      bob: 0.11 * walk * (math.abs(lift) - 0.6),
      lean: -0.09 * walk,
      waist: 0,
      nod: 0.04 * walk * math.cos(2 * this.phase),
      twist: 0.14 * walk * swing,
      sway: 0.04 * walk * swing,
      lookAround: 0,
    };
  }

  // Quieto: respira, mira alrededor y a veces ladea la cabeza como si oyera algo.
  private addIdle(pose: Pose, now: number, dt: number) {
    const idle = math.clamp(1 - this.walkAmount * 2.5, 0, 1) * (1 - this.airAmount);
    const breath = math.sin(now * 1.8 + this.seed);

    if (now > this.nextHeadTiltAt) {
      this.nextHeadTiltAt = now + random.NextNumber(6, 12);
      this.headTiltGoal = (random.NextNumber() * 2 - 1) * 0.35;
      this.headTiltUntil = now + random.NextNumber(1.2, 2.2);
    }
    const tiltTarget = now < this.headTiltUntil ? this.headTiltGoal * idle : 0;
    this.headTilt = approach(this.headTilt, tiltTarget, 3.5, dt);

    pose.waist += breath * 0.03 * idle;
    pose.nod -= 0.03 * idle * breath;
    pose.armL += 0.04 * idle * breath;
    pose.armR -= 0.04 * idle * breath;
    pose.lookAround = (math.sin(now * 0.31 + this.seed) * 0.3 + math.sin(now * 0.83) * 0.08) * idle;
  }

  // En el aire: encogido; si la caída dura, flota con los brazos abiertos.
  private blendAir(pose: Pose) {
    const air = this.airAmount;
    const ground = 1 - air;
    const floating = math.clamp((this.secondsInAir - 0.45) / 0.5, 0, 1) * air;
    pose.hipL = pose.hipL * ground + 0.6 * air;
    pose.hipR = pose.hipR * ground + 0.25 * air;
    pose.kneeL = pose.kneeL * ground - 1.0 * air + 0.6 * floating;
    pose.kneeR = pose.kneeR * ground - 0.5 * air + 0.3 * floating;
    pose.armL = pose.armL * ground - 0.3 * air;
    pose.armR = pose.armR * ground - 0.3 * air;
    pose.rollL -= 0.5 * air + 1.1 * floating;
    pose.rollR += 0.5 * air + 1.1 * floating;
    pose.elbowL += 0.3 * air;
    pose.elbowR += 0.3 * air;
    pose.nod += 0.15 * air - 0.25 * floating;
  }

  // Al caer de alto se aplasta (rodillas dobladas) y se recupera en menos de medio segundo.
  private addLanding(pose: Pose, dt: number) {
    this.landingSquash = math.max(0, this.landingSquash - dt * 3.5);
    const squash = this.landingSquash;
    pose.bob -= 0.32 * squash;
    pose.kneeL -= 0.9 * squash;
    pose.kneeR -= 0.9 * squash;
    pose.hipL += 0.45 * squash;
    pose.hipR += 0.45 * squash;
    pose.lean -= 0.15 * squash;
  }

  // Agachado (atributo Posture del personaje, modo difícil): rodillas dobladas, cuerpo bajo y
  // torso inclinado. En el aire no se nota.
  private addCrouch(pose: Pose, dt: number) {
    const isCrouching = this.model.GetAttribute('Posture') === 'crouch';
    this.crouchAmount = approach(this.crouchAmount, isCrouching ? 1 : 0, 10, dt);
    const crouch = this.crouchAmount * (1 - this.airAmount);
    pose.bob -= 0.4 * crouch;
    pose.kneeL -= 0.9 * crouch;
    pose.kneeR -= 0.9 * crouch;
    pose.hipL += 0.45 * crouch;
    pose.hipR += 0.45 * crouch;
    pose.lean -= 0.2 * crouch;
  }

  // Con una herramienta, el brazo derecho la sostiene al frente.
  private blendTool(pose: Pose, dt: number) {
    const hasTool = this.model.FindFirstChildOfClass('Tool') !== undefined;
    this.holdAmount = approach(this.holdAmount, hasTool ? 1 : 0, 10, dt);
    const hold = this.holdAmount;
    pose.armR = pose.armR * (1 - hold * 0.85) + 1.7 * hold;
    pose.elbowR = pose.elbowR * (1 - hold) + 0.15 * hold;
    pose.rollR *= 1 - hold;
  }

  // Golpe de pala en tres tiempos: levanta (35 %), golpea y suena (20 %), vuelve (45 %).
  private addDigSwing(pose: Pose, dt: number) {
    if (this.digSeconds === undefined) {
      return;
    }
    this.digSeconds += dt;
    const progress = this.digSeconds / DIG_SWING_SECONDS;

    let shoulder: number;
    let waist: number;
    if (progress < 0.35) {
      const raise = progress / 0.35;
      shoulder = 0.9 * raise;
      waist = 0.15 * raise;
    } else if (progress < 0.55) {
      const strike = (progress - 0.35) / 0.2;
      shoulder = 0.9 - 2.4 * strike;
      waist = 0.15 - 0.55 * strike;
    } else {
      const remaining = 1 - (progress - 0.55) / 0.45;
      shoulder = -1.5 * remaining;
      waist = -0.4 * remaining;
    }
    pose.armR += shoulder;
    pose.armL += shoulder * 0.5;
    pose.waist += waist;
    pose.kneeL -= 0.3 * math.max(0, -waist);
    pose.kneeR -= 0.3 * math.max(0, -waist);

    if (!this.digHitPlayed && progress >= 0.5) {
      this.digHitPlayed = true;
      Sfx.at(this.root, 'dig.hit', { volume: 0.8, vary: 0.06, maxDistance: 70 });
    }
    if (progress >= 1) {
      this.digSeconds = undefined;
      this.digHitPlayed = false;
    }
  }

  // Muerto: se desploma de rodillas y la cabeza cae.
  private blendDeath(pose: Pose, dt: number, isDead: boolean) {
    this.deathAmount = approach(this.deathAmount, isDead ? 1 : 0, 5, dt);
    const death = this.deathAmount;
    if (death <= 0.001) {
      return;
    }
    const alive = 1 - death;
    pose.kneeL = pose.kneeL * alive - 1.5 * death;
    pose.kneeR = pose.kneeR * alive - 1.5 * death;
    pose.hipL = pose.hipL * alive + 1.3 * death;
    pose.hipR = pose.hipR * alive + 1.3 * death;
    pose.lean = pose.lean * alive - 0.6 * death;
    pose.nod = pose.nod * alive - 0.5 * death;
    pose.armL = pose.armL * alive + 0.3 * death;
    pose.armR = pose.armR * alive + 0.3 * death;
    pose.bob = pose.bob * alive - 1.0 * death;
  }

  // R6 solo tiene caderas y hombros (y giran en Z); R15 tiene todo.
  private applyPose(pose: Pose) {
    if (this.isR6) {
      this.setJoint('Left Hip', angles(pose.sideL ?? 0, 0, -pose.hipL));
      this.setJoint('Right Hip', angles(-(pose.sideR ?? 0), 0, pose.hipR));
      this.setJoint('Left Shoulder', angles(0, 0, -pose.armL));
      this.setJoint('Right Shoulder', angles(0, 0, pose.armR));
      return;
    }
    this.setJoint('Root', new CFrame(0, pose.bob, 0).mul(angles(0, pose.twist * 0.3, pose.sway)));
    this.setJoint('Waist', angles(pose.lean + pose.waist, -pose.twist, 0));
    this.setJoint('Neck', angles(pose.nod, pose.lookAround - pose.twist * 0.5, this.headTilt));
    this.setJoint('LeftHip', angles(pose.hipL, 0, pose.sideL ?? 0));
    this.setJoint('RightHip', angles(pose.hipR, 0, pose.sideR ?? 0));
    this.setJoint('LeftKnee', angles(pose.kneeL, 0, 0));
    this.setJoint('RightKnee', angles(pose.kneeR, 0, 0));
    // Los tobillos compensan para que el pie quede plano
    this.setJoint('LeftAnkle', angles(-0.6 * (pose.hipL + pose.kneeL), 0, 0));
    this.setJoint('RightAnkle', angles(-0.6 * (pose.hipR + pose.kneeR), 0, 0));
    this.setJoint('LeftShoulder', angles(pose.armL, 0, pose.rollL));
    this.setJoint('RightShoulder', angles(pose.armR, 0, pose.rollR));
    this.setJoint('LeftElbow', angles(pose.elbowL, 0, 0));
    this.setJoint('RightElbow', angles(pose.elbowR, 0, 0));
  }
}
