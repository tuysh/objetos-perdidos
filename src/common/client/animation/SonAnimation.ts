// El hijo de Sol y la Luna (atributo Mode: "chase" | "stare" | "wander"): zancada lenta que cojea,
// corre a cuatro patas, se queda mirando con el cuello torcido y da tirones. Suenan sus pasos, la
// mandíbula, un llanto de bebé cuando camina solo y una risita cuando te mira.
import * as Sfx from 'common/shared/Sfx';
import {
  angles,
  approach,
  horizontalSpeed,
  RigAnimation,
  random,
  TAU,
} from './RigAnimation';

const TWITCHING_JOINTS = [
  'Neck',
  'Head',
  'ShoulderL',
  'ShoulderR',
  'ElbowL',
  'ElbowR',
  'Chest',
  'WristL',
  'WristR',
];
const TWITCH_SECONDS = 0.25;

export class SonAnimation extends RigAnimation {
  private move = 0;
  private chase = 0;
  private stare = 0;
  private nextTwitch = os.clock() + 1;
  private twitchJoint = '';
  private twitchRotation = CFrame.identity;
  private twitchTime = TWITCH_SECONDS;
  private nextJawSound = os.clock() + random.NextNumber(2, 6);
  private nextCry = os.clock() + random.NextNumber(6, 16);
  private giggled = false;

  protected step(dt: number, now: number) {
    const speed = horizontalSpeed(this.velocity);
    const mode = this.model.GetAttribute('Mode');
    this.chase = approach(this.chase, mode === 'chase' ? 1 : 0, 3, dt);
    this.stare = approach(
      this.stare,
      mode === 'stare' || (mode === 'chase' && speed < 0.6) ? 1 : 0,
      2.5,
      dt,
    );
    this.move = approach(this.move, math.clamp(speed / 12, 0, 1.6), 6, dt);
    this.phase += ((dt * speed) / (8 - 2 * this.chase)) * TAU;
    const move = this.move;
    const stare = this.stare;
    const swing = math.sin(this.phase);
    const lift = math.cos(this.phase);
    const walk = move * (1 - this.chase);
    const run = move * this.chase;

    // Zancada que cojea (la izquierda arrastra); corriendo, a cuatro patas
    const hipL = 0.45 * walk * swing + 0.55 * run * swing;
    const hipR = -0.38 * walk * swing - 0.55 * run * swing;
    const kneeL = -(0.5 * move * math.max(0, lift)) - 0.3 * run;
    const kneeR = -(0.6 * move * math.max(0, -lift)) - 0.3 * run;
    const shoulderL = 0.18 * walk * -swing + run * (1.5 + 0.9 * swing);
    const shoulderR = 0.18 * walk * swing + run * (1.5 - 0.9 * swing);
    const elbowL = 0.1 + 0.3 * run * (1 + lift);
    const elbowR = 0.1 + 0.3 * run * (1 - lift);
    const spine = -0.12 * walk * math.abs(swing) - 0.55 * run;
    const chest = -0.25 * run + 0.06 * math.sin(now * 0.9);
    // La cabeza compensa para mirar al frente al correr; cuando te mira, el cuello se tuerce
    const neckX = 0.35 * run + 0.1 * walk * lift;
    const neckZ = 1.25 * stare;
    const jaw =
      0.12 +
      0.08 * math.sin(now * 2.3) +
      0.45 * run * (0.6 + 0.4 * math.sin(now * 9)) +
      0.7 * stare;
    const bob = 0.25 * move * math.abs(lift) - 0.6 * run;

    const pose = new Map<string, CFrame>([
      [
        'Hips',
        new CFrame(0, bob, 0).mul(angles(0, 0, 0.06 * walk * swing)),
      ],
      [
        'Spine',
        angles(spine, 0, 0.05 * walk * swing),
      ],
      [
        'Chest',
        angles(chest, 0.08 * walk * swing, 0),
      ],
      [
        'Neck',
        angles(neckX, 0, neckZ * 0.6),
      ],
      [
        'Head',
        angles(neckX * 0.5, 0.05 * math.sin(now * 0.6), neckZ * 0.4),
      ],
      [
        'Jaw',
        angles(jaw, 0, 0),
      ],
      [
        'ShoulderL',
        angles(shoulderL, 0, -0.05),
      ],
      [
        'ShoulderR',
        angles(shoulderR, 0, 0.05),
      ],
      [
        'ElbowL',
        angles(elbowL, 0, 0),
      ],
      [
        'ElbowR',
        angles(elbowR, 0, 0),
      ],
      [
        'WristL',
        angles(0.25 * run, 0, 0),
      ],
      [
        'WristR',
        angles(0.25 * run, 0, 0),
      ],
      [
        'HipL',
        angles(hipL, 0, 0),
      ],
      [
        'HipR',
        angles(hipR, 0, 0),
      ],
      [
        'KneeL',
        angles(kneeL, 0, 0),
      ],
      [
        'KneeR',
        angles(kneeR, 0, 0),
      ],
      [
        'AnkleL',
        angles(-0.5 * (hipL + kneeL), 0, 0),
      ],
      [
        'AnkleR',
        angles(-0.5 * (hipR + kneeR), 0, 0),
      ],
    ]);
    // Tics: un tirón brusco en una articulación al azar que vuelve de golpe
    if (now > this.nextTwitch) {
      this.nextTwitch = now + random.NextNumber(0.5, 2.2);
      this.twitchJoint =
        TWITCHING_JOINTS[random.NextInteger(0, TWITCHING_JOINTS.size() - 1)];
      this.twitchRotation = angles(
        random.NextNumber(-0.7, 0.7),
        random.NextNumber(-0.5, 0.5),
        random.NextNumber(-0.7, 0.7),
      );
      this.twitchTime = 0;
    }
    const twitched = pose.get(this.twitchJoint);
    if (this.twitchTime < TWITCH_SECONDS && twitched) {
      this.twitchTime += dt;
      const k = 1 - this.twitchTime / TWITCH_SECONDS;
      pose.set(
        this.twitchJoint,
        twitched.mul(CFrame.identity.Lerp(this.twitchRotation, k * k)),
      );
    }
    for (const [name, transform] of pose) {
      this.setJoint(name, transform);
    }

    if (move > 0.2 && this.footTouchedGround()) {
      Sfx.at(this.root, 'son.step', {
        volume: 0.6 + 0.8 * this.chase,
        vary: 0.1,
        minDistance: 10,
        maxDistance: 140,
      });
    }
    if (now > this.nextJawSound) {
      this.nextJawSound = now + random.NextNumber(3, 8);
      Sfx.at(this.root, 'son.jaw', {
        volume: 0.7,
        maxDistance: 60,
      });
    }
    // Camina solo: llora como un bebé. Te mira: se ríe.
    if (mode !== 'chase' && move > 0.1 && now > this.nextCry) {
      this.nextCry = now + random.NextNumber(14, 30);
      Sfx.at(this.root, random.NextNumber() < 0.6 ? 'cry.baby' : 'son.babble', {
        volume: 1.4,
        minDistance: 12,
        maxDistance: 180,
      });
    }
    if (stare > 0.8 && !this.giggled) {
      this.giggled = true;
      Sfx.at(this.root, 'laugh.baby', {
        volume: 1.2,
        maxDistance: 120,
      });
    } else if (stare < 0.2) {
      this.giggled = false;
    }
  }
}
