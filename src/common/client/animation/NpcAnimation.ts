// Los NPC (atributo Style: "cartero" | "oculista" | "visitante" | "otro"): respiran, caminan rígidos
// y siguen con la cabeza al jugador cercano. El Cartero cuenta sobres, la Oculista tiembla, el
// visitante solloza y Los Otros ladean la cabeza.
import { Players } from '@rbxts/services';
import {
  angles,
  approach,
  horizontalSpeed,
  RigAnimation,
  random,
  TAU,
} from './RigAnimation';

const FOLLOW_DISTANCE = 28;

export class NpcAnimation extends RigAnimation {
  private move = 0;
  private headYaw = 0;
  private headPitch = 0;

  protected step(dt: number, now: number) {
    const speed = horizontalSpeed(this.velocity);
    this.move = approach(this.move, math.clamp(speed / 4, 0, 1.2), 6, dt);
    this.phase += ((dt * speed) / 3.2) * TAU;
    const move = this.move;
    const swing = math.sin(this.phase);
    const style = this.model.GetAttribute('Style');
    const breath = math.sin(now * 1.6 + this.seed);

    // La cabeza sigue al jugador cercano
    let yaw = 0;
    let pitch = 0;
    const mine = Players.LocalPlayer.Character?.FindFirstChild(
      'HumanoidRootPart',
    ) as BasePart | undefined;
    const body = this.joint('Neck')?.Part0;
    if (
      mine &&
      body &&
      mine.Position.sub(this.root.Position).Magnitude < FOLLOW_DISTANCE
    ) {
      const relative = body.CFrame.PointToObjectSpace(mine.Position);
      yaw = math.clamp(math.atan2(-relative.X, -relative.Z), -1.1, 1.1);
      pitch = math.clamp(
        math.atan2(
          relative.Y + 1.5,
          new Vector3(relative.X, 0, relative.Z).Magnitude,
        ) * 0.5,
        -0.35,
        0.35,
      );
    }
    this.headYaw = approach(this.headYaw, yaw, 3, dt);
    this.headPitch = approach(this.headPitch, pitch, 3, dt);
    const tilt =
      style === 'otro'
        ? 0.35 * math.clamp(math.abs(this.headYaw) * 2, 0, 1)
        : 0;

    let bodyPose = new CFrame(0, 0.03 * breath, 0).mul(
      angles(0.02 * breath, 0, 0),
    );
    let shoulderL = -0.35 * move * swing;
    let shoulderR = 0.35 * move * swing;
    let headPose = angles(this.headPitch, this.headYaw, tilt);
    if (style === 'oculista') {
      headPose = headPose.mul(
        angles(
          random.NextNumber(-0.03, 0.03),
          random.NextNumber(-0.03, 0.03),
          0,
        ),
      ); // tiembla, no parpadea
    } else if (style === 'visitante') {
      const sob = math.abs(math.sin(now * 7));
      bodyPose = bodyPose.mul(angles(0.05 * sob, 0, 0.03 * math.sin(now * 5)));
      shoulderL -= 0.08 * sob;
      shoulderR -= 0.08 * sob;
    } else if (style === 'cartero') {
      shoulderR += 0.6 + 0.08 * math.sin(now * 3); // cuenta sobres
      headPose = headPose.mul(angles(0.05 * math.sin(now * 3), 0, 0));
    }
    this.setJoint('Body', bodyPose);
    this.setJoint('Neck', headPose);
    this.setJoint('ShoulderL', angles(shoulderL, 0, -0.04));
    this.setJoint('ShoulderR', angles(shoulderR, 0, 0.04));
    this.setJoint('HipL', angles(0.45 * move * swing, 0, 0));
    this.setJoint('HipR', angles(-0.45 * move * swing, 0, 0));
  }
}
