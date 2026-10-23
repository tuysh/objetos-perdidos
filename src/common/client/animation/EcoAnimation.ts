// Eco: saltitos de muñeco, bracitos que aletean al hablar (cuando su globo "Speech" está a la
// vista) y una risita de vez en cuando si se queda quieto.
import * as Sfx from 'common/shared/Sfx';
import {
  angles,
  approach,
  horizontalSpeed,
  RigAnimation,
  random,
  TAU,
} from './RigAnimation';

export class EcoAnimation extends RigAnimation {
  private move = 0;
  private talking = 0;
  private speech?: BillboardGui;
  private nextGiggle = os.clock() + random.NextNumber(40, 90);

  protected step(dt: number, now: number) {
    const speed = horizontalSpeed(this.velocity);
    this.move = approach(this.move, math.clamp(speed / 10, 0, 1.2), 10, dt);
    this.phase += ((dt * speed) / 2.4) * TAU;
    const move = this.move;
    const swing = math.sin(this.phase);
    if (!this.speech || !this.speech.Parent) {
      const found = this.model.FindFirstChild('Speech', true);
      this.speech = found && found.IsA('BillboardGui') ? found : undefined;
    }
    this.talking = approach(this.talking, this.speech?.Enabled ? 1 : 0, 8, dt);
    this.setJoint(
      'Waddle',
      new CFrame(0, 0.22 * move * math.abs(swing), 0).mul(
        angles(0, 0, 0.14 * move * swing),
      ),
    );
    this.setJoint(
      'Neck',
      angles(0.06 * this.talking * math.sin(now * 11), 0, -0.1 * move * swing),
    );
    const flap =
      0.5 * move * math.abs(math.sin(this.phase * 2)) +
      0.45 * this.talking * math.abs(math.sin(now * 9));
    this.setJoint('ArmL', angles(0, 0, -flap));
    this.setJoint('ArmR', angles(0, 0, flap));
    if (move > 0.3 && this.footTouchedGround()) {
      Sfx.at(this.root, 'eco.step', {
        volume: 0.22,
        vary: 0.1,
        maxDistance: 30,
      });
    }
    if (move < 0.1 && now > this.nextGiggle) {
      this.nextGiggle = now + random.NextNumber(60, 140);
      Sfx.at(this.root, 'laugh.eco', {
        volume: 0.5,
        maxDistance: 40,
      });
    }
  }
}
