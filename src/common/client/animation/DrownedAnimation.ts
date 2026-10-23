// El Ahogado de la alcantarilla: zancadas largas, el tronco doblado y la cabeza que se bambolea.
import * as Sfx from 'common/shared/Sfx';
import {
  angles,
  approach,
  horizontalSpeed,
  RigAnimation,
  TAU,
} from './RigAnimation';

export class DrownedAnimation extends RigAnimation {
  private move = 0;

  protected step(dt: number, now: number) {
    const speed = horizontalSpeed(this.velocity);
    this.move = approach(this.move, math.clamp(speed / 10, 0, 1.4), 6, dt);
    this.phase += ((dt * speed) / 7) * TAU;
    const move = this.move;
    const swing = math.sin(this.phase);
    const lift = math.cos(this.phase);
    this.setJoint('Hips', new CFrame(0, 0.2 * move * math.abs(lift), 0));
    this.setJoint(
      'Spine',
      angles(-0.3 - 0.1 * move * math.abs(swing), 0, 0.06 * move * swing),
    );
    this.setJoint(
      'Neck',
      angles(
        -0.5 + 0.15 * math.sin(this.phase),
        0.3 * math.sin(now * 0.7),
        0.4 * math.sin(this.phase * 0.5),
      ),
    );
    this.setJoint('ShoulderL', angles(0.1 * move * swing, 0, -0.05));
    this.setJoint('ShoulderR', angles(-0.1 * move * swing, 0, 0.05));
    this.setJoint('ElbowL', angles(0.2, 0, 0));
    this.setJoint('ElbowR', angles(0.2, 0, 0));
    this.setJoint('HipL', angles(0.6 * move * swing, 0, 0));
    this.setJoint('HipR', angles(-0.6 * move * swing, 0, 0));
    this.setJoint('KneeL', angles(-0.7 * move * math.max(0, lift), 0, 0));
    this.setJoint('KneeR', angles(-0.7 * move * math.max(0, -lift), 0, 0));
    if (move > 0.2 && this.footTouchedGround()) {
      Sfx.at(this.root, 'drowned.step', {
        volume: 0.7,
        vary: 0.1,
        maxDistance: 70,
      });
    }
  }
}
