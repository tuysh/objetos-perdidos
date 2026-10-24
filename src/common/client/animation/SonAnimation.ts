// El hijo de Sol y la Luna (atributo Mode: "chase" | "stare" | "wander"): zancada lenta que cojea,
// corre a cuatro patas, se queda mirando con el cuello torcido y da tirones. Suenan sus pasos, la
// mandíbula, un llanto de bebé cuando camina solo y una risita cuando te mira.
// El del modo difícil (atributo Quad = true) anda siempre en cuatro patas, también quieto, y suma
// los Mode "windup" (agachado, antes de embestir), "charge" (galope) y "stun" (aturdido, caído).
import * as Sfx from 'common/shared/Sfx';
import { angles, approach, horizontalSpeed, RigAnimation, random, TAU } from './RigAnimation';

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
// En cuatro patas y quieto, cuánto de la postura de correr conserva (el cuerpo agachado).
const QUAD_REST_STANCE = 0.75;

export class SonAnimation extends RigAnimation {
  // Cada mezcla va de 0 a 1 (move hasta 1.6) y se suaviza con approach()
  private moveAmount = 0;
  private chaseAmount = 0;
  private stareAmount = 0;
  private quadAmount = 0; // anda en cuatro patas siempre (modo difícil)
  private windupAmount = 0; // agachado antes de embestir
  private stunAmount = 0; // aturdido

  private nextTwitchAt = os.clock() + 1;
  private twitchJoint = '';
  private twitchRotation = CFrame.identity;
  private twitchSeconds = TWITCH_SECONDS;
  private nextJawSoundAt = os.clock() + random.NextNumber(2, 6);
  private nextCryAt = os.clock() + random.NextNumber(6, 16);
  private hasGiggled = false;

  protected step(dt: number, now: number) {
    const speed = horizontalSpeed(this.velocity);
    const mode = this.model.GetAttribute('Mode');
    // Persiguiendo pero parado también cuenta como mirarte
    const isStaring = mode === 'stare' || (mode === 'chase' && speed < 0.6);
    const isGalloping = mode === 'chase' || mode === 'charge';
    this.chaseAmount = approach(this.chaseAmount, isGalloping ? 1 : 0, 3, dt);
    this.quadAmount = approach(this.quadAmount, this.model.GetAttribute('Quad') === true ? 1 : 0, 3, dt);
    this.windupAmount = approach(this.windupAmount, mode === 'windup' ? 1 : 0, 8, dt);
    this.stunAmount = approach(this.stunAmount, mode === 'stun' ? 1 : 0, 6, dt);
    this.stareAmount = approach(this.stareAmount, isStaring ? 1 : 0, 2.5, dt);
    this.moveAmount = approach(this.moveAmount, math.clamp(speed / 12, 0, 1.6), 6, dt);
    // Corriendo da pasos más cortos (6 studs en vez de 8)
    const stance = math.max(this.chaseAmount, this.quadAmount);
    this.phase += ((dt * speed) / (8 - 2 * stance)) * TAU;

    const pose = this.basePose(now);
    this.addTwitch(pose, now, dt);
    for (const [jointName, transform] of pose) {
      this.setJoint(jointName, transform);
    }
    this.playSounds(now, mode);
  }

  // Zancada que cojea (la izquierda arrastra); corriendo, a cuatro patas. La cabeza compensa
  // para mirar al frente al correr; cuando te mira, el cuello se tuerce y la boca se abre.
  private basePose(now: number): Map<string, CFrame> {
    const move = this.moveAmount;
    const stare = this.stareAmount;
    const quad = this.quadAmount;
    const windup = this.windupAmount;
    const stun = this.stunAmount;
    // Cuánto anda en cuatro patas (corriendo, o siempre si es Quad) y el vaivén de las patas, que
    // se apaga al quedarse quieto para que no se congele a medio paso.
    const stance = math.max(this.chaseAmount, quad);
    const gait = 1 - quad * (1 - math.clamp(move * 2, 0, 1));
    const walk = move * (1 - stance);
    const run = math.max(move * stance, quad * QUAD_REST_STANCE);
    const swing = math.sin(this.phase) * gait;
    const lift = math.cos(this.phase) * gait;

    const hipL = 0.45 * walk * swing + 0.55 * run * swing;
    const hipR = -0.38 * walk * swing - 0.55 * run * swing;
    const kneeL = -(0.5 * move * math.max(0, lift)) - 0.3 * run;
    const kneeR = -(0.6 * move * math.max(0, -lift)) - 0.3 * run;
    const shoulderL = 0.18 * walk * -swing + run * (1.5 + 0.9 * swing) + 0.4 * windup;
    const shoulderR = 0.18 * walk * swing + run * (1.5 - 0.9 * swing) + 0.4 * windup;
    const elbowL = 0.1 + 0.3 * run * (1 + lift);
    const elbowR = 0.1 + 0.3 * run * (1 - lift);
    const spine = -0.12 * walk * math.abs(swing) - 0.55 * run;
    const chest = -0.25 * run + 0.06 * math.sin(now * 0.9) + 0.4 * stun;
    const neckForward = 0.35 * run + 0.1 * walk * lift + 0.4 * windup;
    const neckTwist = 1.25 * stare + 0.7 * stun;
    const jaw =
      0.12 +
      0.08 * math.sin(now * 2.3) +
      0.45 * run * (0.6 + 0.4 * math.sin(now * 9)) +
      0.7 * stare +
      0.5 * windup +
      0.5 * stun;
    const bob = 0.25 * move * math.abs(lift) - 0.6 * run - 0.35 * windup - 0.5 * stun;

    return new Map<string, CFrame>([
      ['Hips', new CFrame(0, bob, 0).mul(angles(0, 0, 0.06 * walk * swing))],
      ['Spine', angles(spine, 0, 0.05 * walk * swing)],
      ['Chest', angles(chest, 0.08 * walk * swing, 0)],
      ['Neck', angles(neckForward, 0, neckTwist * 0.6)],
      ['Head', angles(neckForward * 0.5, 0.05 * math.sin(now * 0.6), neckTwist * 0.4)],
      ['Jaw', angles(jaw, 0, 0)],
      ['ShoulderL', angles(shoulderL, 0, -0.05)],
      ['ShoulderR', angles(shoulderR, 0, 0.05)],
      ['ElbowL', angles(elbowL, 0, 0)],
      ['ElbowR', angles(elbowR, 0, 0)],
      ['WristL', angles(0.25 * run, 0, 0)],
      ['WristR', angles(0.25 * run, 0, 0)],
      ['HipL', angles(hipL, 0, 0)],
      ['HipR', angles(hipR, 0, 0)],
      ['KneeL', angles(kneeL, 0, 0)],
      ['KneeR', angles(kneeR, 0, 0)],
      ['AnkleL', angles(-0.5 * (hipL + kneeL), 0, 0)],
      ['AnkleR', angles(-0.5 * (hipR + kneeR), 0, 0)],
    ]);
  }

  // Tics: cada 0.5-2.2 s, un tirón brusco en una articulación al azar que vuelve de golpe.
  private addTwitch(pose: Map<string, CFrame>, now: number, dt: number) {
    if (now > this.nextTwitchAt) {
      this.nextTwitchAt = now + random.NextNumber(0.5, 2.2);
      this.twitchJoint = TWITCHING_JOINTS[random.NextInteger(0, TWITCHING_JOINTS.size() - 1)];
      this.twitchRotation = angles(
        random.NextNumber(-0.7, 0.7),
        random.NextNumber(-0.5, 0.5),
        random.NextNumber(-0.7, 0.7),
      );
      this.twitchSeconds = 0;
    }
    const jointPose = pose.get(this.twitchJoint);
    if (this.twitchSeconds >= TWITCH_SECONDS || !jointPose) {
      return;
    }
    this.twitchSeconds += dt;
    const remaining = 1 - this.twitchSeconds / TWITCH_SECONDS;
    pose.set(
      this.twitchJoint,
      jointPose.mul(CFrame.identity.Lerp(this.twitchRotation, remaining * remaining)),
    );
  }

  private playSounds(now: number, mode: unknown) {
    // El del modo difícil solo delata con pasos y respiración (el ruido delata, §5): ni mandíbula ni llanto.
    const isQuad = this.quadAmount > 0.5;
    if (this.moveAmount > 0.2 && this.footTouchedGround()) {
      Sfx.at(this.root, 'son.step', {
        volume: 0.6 + 0.8 * this.chaseAmount,
        vary: 0.1,
        minDistance: 10,
        maxDistance: 140,
      });
    }
    if (!isQuad && now > this.nextJawSoundAt) {
      this.nextJawSoundAt = now + random.NextNumber(3, 8);
      Sfx.at(this.root, 'son.jaw', { volume: 0.7, maxDistance: 60 });
    }
    // Camina solo: llora como un bebé. Te mira: se ríe (una vez por mirada).
    if (!isQuad && mode !== 'chase' && mode !== 'charge' && this.moveAmount > 0.1 && now > this.nextCryAt) {
      this.nextCryAt = now + random.NextNumber(14, 30);
      const sound = random.NextNumber() < 0.6 ? 'cry.baby' : 'son.babble';
      Sfx.at(this.root, sound, { volume: 1.4, minDistance: 12, maxDistance: 180 });
    }
    if (this.stareAmount > 0.8 && !this.hasGiggled) {
      this.hasGiggled = true;
      Sfx.at(this.root, 'laugh.baby', { volume: 1.2, maxDistance: 120 });
    } else if (this.stareAmount < 0.2) {
      this.hasGiggled = false;
    }
  }
}
