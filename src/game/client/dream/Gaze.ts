// Coordenadas locales de la cuenca. Los reflejos pertenecen a la córnea y
// se quedan en su sitio al mover el iris. Al parpadear, la pupila se retrae.
import type { GlassEye } from 'game/shared/appearances/dream/GlassEye';
import { shutAngle } from 'game/shared/appearances/dream/sculpt/Lids';

export function follow(
  gaze: GlassEye,
  eye: CFrame,
  target: Vector3,
  shut: number,
  dilation: number,
  moveLids = true,
) {
  const ray = eye.PointToObjectSpace(target);
  const aim = ray.Magnitude > 0.001 ? ray.Unit : Vector3.zAxis;
  const radius = gaze.r;
  const x = math.clamp(aim.X * 0.59, -0.364, 0.364) * radius;
  const y = math.clamp(aim.Y * 0.41, -0.103, 0.103) * radius;
  gaze.iris.parent.PivotTo(
    eye.mul(new CFrame(x * (1 - shut), y * (1 - shut), (0.38 - 0.082 * shut) * radius)),
  );
  const size = radius * (0.76 + dilation * 0.369);
  gaze.aperture.Size = new Vector3(size, size, 0.16 * radius);
  if (!moveLids) {
    return;
  }
  gaze.lids.forEach(({ parent }, i) => {
    const side = i === 0 ? -1 : 1;
    parent.PivotTo(eye.mul(CFrame.Angles(side * shut * shutAngle, 0, 0)));
  });
}
