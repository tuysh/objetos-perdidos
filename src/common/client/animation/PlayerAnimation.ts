// El jugador (R15 o R6; el soñador del Avatar común es R15): pasitos con rebote, respirar, mirar
// alrededor, saltar encogido, caer "flotando", aterrizar aplastado, sostener la herramienta, el
// golpe de pala (atributo DigAt del personaje) y desplomarse al morir.
import * as Sfx from 'common/shared/Sfx';
import {
  angles,
  approach,
  horizontalSpeed,
  RigAnimation,
  random,
  TAU,
} from './RigAnimation';

const DIG_SWING_SECONDS = 0.42;

export class PlayerAnimation extends RigAnimation {
  private readonly humanoid: Humanoid;
  private readonly isLocalPlayer: boolean;
  private readonly isR6: boolean;
  private readonly groundReach: number; // del centro de la raíz al suelo, para saber si pisa
  private readonly stride: number;

  private move = 0;
  private air = 0;
  private airTime = 0;
  private fallSpeed = 0;
  private landing = 0;
  private holding = 0;
  private deathAmount = 0;
  private wasGrounded = true;
  private headTilt = 0;
  private headTiltGoal = 0;
  private headTiltUntil = 0;
  private nextHeadTilt = os.clock() + random.NextNumber(3, 8);
  private digTime?: number; // segundos desde el último golpe de pala (undefined = no cava)
  private digHitPlayed = false;

  constructor(
    character: Model,
    root: BasePart,
    humanoid: Humanoid,
    isLocalPlayer: boolean,
  ) {
    super(character, root);
    this.humanoid = humanoid;
    this.isLocalPlayer = isLocalPlayer;
    this.isR6 = humanoid.RigType === Enum.HumanoidRigType.R6;
    this.groundReach =
      (this.isR6 ? 3 : humanoid.HipHeight + root.Size.Y / 2) + 0.9;
    this.stride = character.GetAttribute('Dreamer') === true ? 4.2 : 5.5;
    character.GetAttributeChangedSignal('DigAt').Connect(() => {
      this.digTime = 0;
      this.digHitPlayed = false;
    });
  }

  protected step(dt: number, now: number) {
    const root = this.root;
    const velocity = this.velocity;
    const speed = horizontalSpeed(velocity);
    const dead = this.humanoid.Health <= 0;

    // En el suelo, en el aire, el salto y el aterrizaje
    const grounded = this.isNearCamera
      ? this.isGrounded(this.groundReach)
      : true;
    if (grounded) {
      if (this.airTime > 0.3 && !dead) {
        this.landing = math.clamp(-this.fallSpeed / 45, 0.35, 1);
        Sfx.at(root, 'land', {
          volume: 0.15 + 0.3 * this.landing,
          maxDistance: 40,
        });
      }
      this.airTime = 0;
      this.fallSpeed = 0;
    } else {
      if (this.wasGrounded && velocity.Y > 6 && !dead) {
        Sfx.at(root, 'jump', {
          volume: 0.25,
          vary: 0.08,
          maxDistance: 40,
        });
      }
      this.airTime += dt;
      this.fallSpeed = math.min(this.fallSpeed, velocity.Y);
    }
    this.wasGrounded = grounded;

    this.air = approach(this.air, grounded ? 0 : 1, 12, dt);
    this.move = approach(
      this.move,
      grounded ? math.clamp(speed / 15, 0, 1.25) : 0,
      9,
      dt,
    );
    if (grounded) {
      this.phase += ((dt * speed) / this.stride) * TAU;
    }
    const move = this.move;
    const air = this.air;
    const swing = math.sin(this.phase);
    const lift = math.cos(this.phase);
    const idle = math.clamp(1 - move * 2.5, 0, 1) * (1 - air);

    // Caminar: piernas, rodillas que se doblan al levantar el pie, brazos opuestos
    let hipL = 0.7 * move * swing;
    let hipR = -0.7 * move * swing;
    let kneeL = -(0.12 * move + 0.95 * move * math.max(0, lift));
    let kneeR = -(0.12 * move + 0.95 * move * math.max(0, -lift));
    let armL = -0.55 * move * swing;
    let armR = 0.55 * move * swing;
    let rollL = -0.07;
    let rollR = 0.07;
    let elbowL = 0.2 + 0.25 * move;
    let elbowR = 0.2 + 0.25 * move;
    let bob = 0.11 * move * (math.abs(lift) - 0.6);
    let lean = -0.09 * move;
    const twist = 0.14 * move * swing;
    const sway = 0.04 * move * swing;

    // Quieto: respira, mira alrededor y a veces ladea la cabeza como si oyera algo
    const breath = math.sin(now * 1.8 + this.seed);
    const breathe = breath * 0.03 * idle;
    if (now > this.nextHeadTilt) {
      this.nextHeadTilt = now + random.NextNumber(6, 12);
      this.headTiltGoal = (random.NextNumber() * 2 - 1) * 0.35;
      this.headTiltUntil = now + random.NextNumber(1.2, 2.2);
    }
    this.headTilt = approach(
      this.headTilt,
      now < this.headTiltUntil ? this.headTiltGoal * idle : 0,
      3.5,
      dt,
    );
    const lookAround =
      (math.sin(now * 0.31 + this.seed) * 0.3 + math.sin(now * 0.83) * 0.08) *
      idle;
    let nod = 0.04 * move * math.cos(2 * this.phase) - 0.03 * idle * breath;
    armL += 0.04 * idle * breath;
    armR -= 0.04 * idle * breath;

    // En el aire: encogido; si la caída dura, flota con los brazos abiertos
    const floating = math.clamp((this.airTime - 0.45) / 0.5, 0, 1) * air;
    hipL = hipL * (1 - air) + 0.6 * air;
    hipR = hipR * (1 - air) + 0.25 * air;
    kneeL = kneeL * (1 - air) - 1.0 * air + 0.6 * floating;
    kneeR = kneeR * (1 - air) - 0.5 * air + 0.3 * floating;
    armL = armL * (1 - air) - 0.3 * air;
    armR = armR * (1 - air) - 0.3 * air;
    rollL -= 0.5 * air + 1.1 * floating;
    rollR += 0.5 * air + 1.1 * floating;
    elbowL += 0.3 * air;
    elbowR += 0.3 * air;
    nod += 0.15 * air - 0.25 * floating;

    // Aterrizaje aplastado
    this.landing = math.max(0, this.landing - dt * 3.5);
    const squash = this.landing;
    bob -= 0.32 * squash;
    kneeL -= 0.9 * squash;
    kneeR -= 0.9 * squash;
    hipL += 0.45 * squash;
    hipR += 0.45 * squash;
    lean -= 0.15 * squash;

    // La herramienta en la mano derecha
    const tool = this.model.FindFirstChildOfClass('Tool');
    this.holding = approach(this.holding, tool ? 1 : 0, 10, dt);
    armR = armR * (1 - this.holding * 0.85) + 1.7 * this.holding;
    elbowR = elbowR * (1 - this.holding) + 0.15 * this.holding;
    rollR *= 1 - this.holding;

    // Golpe de pala: levanta, golpea (suena) y vuelve
    let waistDig = 0;
    if (this.digTime !== undefined) {
      this.digTime += dt;
      const u = this.digTime / DIG_SWING_SECONDS;
      let shoulder: number;
      if (u < 0.35) {
        shoulder = 0.9 * (u / 0.35);
        waistDig = 0.15 * (u / 0.35);
      } else if (u < 0.55) {
        const k = (u - 0.35) / 0.2;
        shoulder = 0.9 - 2.4 * k;
        waistDig = 0.15 - 0.55 * k;
      } else {
        const k = 1 - (u - 0.55) / 0.45;
        shoulder = -1.5 * k;
        waistDig = -0.4 * k;
      }
      armR += shoulder;
      armL += shoulder * 0.5;
      kneeL -= 0.3 * math.max(0, -waistDig);
      kneeR -= 0.3 * math.max(0, -waistDig);
      if (!this.digHitPlayed && u >= 0.5) {
        this.digHitPlayed = true;
        Sfx.at(root, 'dig.hit', {
          volume: 0.8,
          vary: 0.06,
          maxDistance: 70,
        });
      }
      if (u >= 1) {
        this.digTime = undefined;
        this.digHitPlayed = false;
      }
    }

    // Muerto: se desploma de rodillas, la cabeza cae
    this.deathAmount = approach(this.deathAmount, dead ? 1 : 0, 5, dt);
    const d = this.deathAmount;
    if (d > 0.001) {
      kneeL = kneeL * (1 - d) - 1.5 * d;
      kneeR = kneeR * (1 - d) - 1.5 * d;
      hipL = hipL * (1 - d) + 1.3 * d;
      hipR = hipR * (1 - d) + 1.3 * d;
      lean = lean * (1 - d) - 0.6 * d;
      nod = nod * (1 - d) - 0.5 * d;
      armL = armL * (1 - d) + 0.3 * d;
      armR = armR * (1 - d) + 0.3 * d;
      bob = bob * (1 - d) - 1.0 * d;
    }

    if (this.isR6) {
      this.setJoint('Left Hip', angles(0, 0, -hipL));
      this.setJoint('Right Hip', angles(0, 0, hipR));
      this.setJoint('Left Shoulder', angles(0, 0, -armL));
      this.setJoint('Right Shoulder', angles(0, 0, armR));
    } else {
      this.setJoint(
        'Root',
        new CFrame(0, bob, 0).mul(angles(0, twist * 0.3, sway)),
      );
      this.setJoint('Waist', angles(lean + breathe + waistDig, -twist, 0));
      this.setJoint(
        'Neck',
        angles(nod, lookAround - twist * 0.5, this.headTilt),
      );
      this.setJoint('LeftHip', angles(hipL, 0, 0));
      this.setJoint('RightHip', angles(hipR, 0, 0));
      this.setJoint('LeftKnee', angles(kneeL, 0, 0));
      this.setJoint('RightKnee', angles(kneeR, 0, 0));
      this.setJoint('LeftAnkle', angles(-0.6 * (hipL + kneeL), 0, 0));
      this.setJoint('RightAnkle', angles(-0.6 * (hipR + kneeR), 0, 0));
      this.setJoint('LeftShoulder', angles(armL, 0, rollL));
      this.setJoint('RightShoulder', angles(armR, 0, rollR));
      this.setJoint('LeftElbow', angles(elbowL, 0, 0));
      this.setJoint('RightElbow', angles(elbowR, 0, 0));
    }

    if (grounded && move > 0.25 && !dead && this.footTouchedGround()) {
      this.playFootstep(
        (this.isLocalPlayer ? 0.3 : 0.4) * math.clamp(move, 0.5, 1),
      );
    }
  }
}
