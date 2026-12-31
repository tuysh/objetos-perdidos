import { avatarArm } from 'game/shared/appearances/road/AvatarArm';
import type { ArmView } from './BodyView';

interface Targets extends ArmView {
  left?: CFrame;
  right?: CFrame;
  leftElbow?: Vector3;
  rightElbow?: Vector3;
}

// La cámara y los objetos usan el mismo fotograma de Blender. Dibujar aquí
// los brazos del jugador evita depender del paso de física y del largo del rig.
const SHOULDER_WIDTH = 1.1;
const SHOULDER_DROP = 1.35;

class Hand {
  private copy?: ReturnType<typeof avatarArm>;
  constructor(private readonly side: 'Left' | 'Right') {}

  release() {
    this.copy?.model.Destroy();
    this.copy = undefined;
  }

  draw(cam: Camera, avatar: Model, target: CFrame | undefined, weight: number, elbow?: Vector3) {
    if (this.copy && this.copy.avatar !== avatar) this.release();
    if (!target || weight <= 0) {
      if (this.copy) this.copy.model.Parent = undefined;
      return 0;
    }
    if (!this.copy) {
      this.copy = avatarArm(avatar, this.side);
      if (this.copy) {
        this.copy.model.Name = 'Driver' + this.side;
        for (const part of this.copy.parts) {
          part.Transparency = 0;
          part.CastShadow = false;
        }
      }
    }
    // Si las piezas todavía no han cargado, se ve el brazo del personaje.
    if (!this.copy) return weight;
    const { model, parts } = this.copy;
    // El espesor de una mano de Roblox varía según el avatar. Al apoyar
    // la palma sobre la calzada, su cara inferior debe quedar sobre el asfalto.
    if (elbow && target.Y < parts[0].Size.Z / 2) {
      const lift = Vector3.yAxis.mul(parts[0].Size.Z / 2 - target.Y);
      target = target.add(lift);
      elbow = elbow.add(lift);
    }
    const sign = this.side === 'Left' ? -1 : 1;
    const palm = target.mul(CFrame.Angles(math.pi / 2, 0, 0));
    const classic = parts.size() === 1;
    // En R6 el extremo del bloque toca el tirador. En R15 la palma gira
    // con la llave y el antebrazo sale de la muñeca hacia el borde del plano.
    let joint = classic ? target.Position : palm.Position.sub(palm.UpVector.mul(parts[0].Size.Y / 2));
    const shoulder = cam.CFrame.PointToWorldSpace(new Vector3(sign * SHOULDER_WIDTH, -SHOULDER_DROP, 0));
    const up = elbow ? elbow.sub(joint).Unit : shoulder.sub(target.Position).Unit;
    const back = palm.RightVector.Cross(up);
    const sleeve =
      back.Magnitude > 0.001
        ? CFrame.fromMatrix(Vector3.zero, up.Cross(back.Unit), up, back.Unit)
        : palm.Rotation;
    for (const part of parts) {
      const rotation = !classic && part === parts[0] ? palm.Rotation : sleeve;
      const half = rotation.UpVector.mul(part.Size.Y / 2);
      part.CFrame = rotation.add(joint.add(half));
      joint = joint.add(half.mul(2));
      part.LocalTransparencyModifier = 1 - weight;
    }
    if (model.Parent !== cam) model.Parent = cam;
    return 0;
  }
}

export class DriverHands {
  private readonly left = new Hand('Left');
  private readonly right = new Hand('Right');

  release() {
    this.left.release();
    this.right.release();
  }

  update(cam: Camera, avatar?: Model, take?: Targets): ArmView | undefined {
    if (!avatar || !take) {
      this.release();
      return;
    }
    return {
      leftWeight: this.left.draw(cam, avatar, take.left, take.leftWeight, take.leftElbow),
      rightWeight: this.right.draw(cam, avatar, take.right, take.rightWeight, take.rightElbow),
    };
  }
}
