import { GuiService, VRService, Workspace } from '@rbxts/services';
import { avatarArm } from 'game/shared/appearances/road/AvatarArm';
import { ROAD } from 'game/shared/Config';
import type { Personal } from 'game/shared/road/Journey';
import { point, roomOffset } from 'game/shared/road/Route';
import { eyes, fps, hand, reach } from './baked/Awakening';

const cut = math.round(ROAD.cut * fps);
const finish = ROAD.control * fps;
const alarm = ROAD.alarm * fps;
const press = ROAD.press * fps;
// Pantalla.001, Cinco_minutos_más y Sol.002 de Survey, antes del desplazamiento
// de cada habitación. El mismo disco aparece más tarde bajo el retrovisor.
const CLOCK = point(-572.817, 194.77, 93.333);
const BUTTON = point(-572.596, 195.563, 94);
const SUN = point(-571.713, 193.987, 92.887);
const CAR = point(5.2, 18, 3.1);

function vector(row: number[], i: number) {
  return new Vector3(row[i], row[i + 1], row[i + 2]);
}

function rows(text: string, start: number) {
  return text.split('\n').map((line) => {
    const row = line.split(' ').map((v) => tonumber(v)!);
    const pose = CFrame.fromMatrix(vector(row, start), vector(row, start + 3), vector(row, start + 6));
    return { row, pose };
  });
}

function sample(track: ReturnType<typeof rows>, frame: number) {
  const i = math.floor(frame);
  const a = track[i],
    b = track[math.min(i + 1, track.size() - 1)];
  const t = frame - i;
  const value = (k: number) => a.row[k] + (b.row[k] - a.row[k]) * t;
  return { pose: a.pose.Lerp(b.pose, t), value };
}

function smooth(t: number) {
  const x = math.clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

// Acentos sobre las curvas a 30 Hz de Mirada (no está en el anexo).
// El sonido antecede al giro. El parpadeo y el desenfoque lo acompañan.
function gazeFrame(f: number) {
  const reaction = smooth((f - alarm) / 10) * (1 - smooth((f - alarm - 12) / 40));
  return f - 6 * reaction;
}

// Primero se lee la hora. Al callar la alarma el brazo descansa un
// instante en la tecla. Botón y mano siempre usan la misma muestra.
function handFrame(f: number) {
  const start = reach + 5;
  if (f < press) return ((f - start) * (press - reach)) / (press - start);
  const rest = smooth((f - press) / 12) * (1 - smooth((f - press - 12) / 34));
  return f - reach - 6 * rest;
}

function bedroom(view: CFrame, fov: number, f: number) {
  const read = smooth((f - 158) / 20);
  const push = smooth((f - 190) / (press - 190));
  const glance = smooth((f - 237) / 25);
  const drift = smooth((f - 272) / 33);
  const target = CLOCK.Lerp(BUTTON, 0.58 * push).Lerp(SUN, 0.84 * glance);
  const hold = read * (1 - drift);
  const eye = view.Position;
  const gaze = view.Lerp(CFrame.lookAt(eye, target), hold * (0.64 + 0.22 * glance));
  const distance = 5 + (target.sub(eye).Magnitude - 5) * hold;
  // Abrir la óptica con la entrada de la mano. La última cifra sigue
  // en pantalla al pulsar y el plano se cierra de nuevo al mirar el llavero.
  return { gaze, fov: fov - (3.5 - 3 * push + 6 * glance) * hold, distance };
}

// Al reconocer el coche se echa atrás, busca el cuarto a su izquierda
// y vuelve al sedán. El último parpadeo oculta el arranque de ese giro.
function roadside(view: CFrame, fov: number, f: number) {
  const first = smooth((f - 384) / 19) * (1 - smooth((f - 410) / 17));
  const wide = smooth((f - 410) / 30) * (1 - smooth((f - 448) / 22));
  const back = smooth((f - 458) / 24) * (1 - smooth((f - 488) / (finish - 488)));
  const eye = view.Position.sub(view.LookVector.mul(first * 0.16)).add(Vector3.yAxis.mul(0.08 * first));
  const gaze = view.Rotation.add(eye).Lerp(CFrame.lookAt(eye, CAR), 0.63 * first + 0.48 * back);
  return { gaze, fov: fov - 4 * first + 5 * wide - 5 * back, distance: 5 + 15 * (first + back) + 45 * wide };
}

export class Awakening {
  private readonly gaze = rows(eyes, 0);
  private readonly arm = rows(hand, 1);
  private readonly blur = new Instance('BlurEffect');
  private view?: ReturnType<typeof avatarArm>;
  private button?: { part: BasePart; rest: CFrame };
  aperture = 0;
  flash = 0;

  private release() {
    this.view?.model.Destroy();
    this.view = undefined;
    if (this.button?.part.Parent) this.button.part.CFrame = this.button.rest;
    this.button = undefined;
  }

  destroy() {
    this.release();
    this.blur.Destroy();
  }

  private press(cam: Camera, avatar: Model, slot: number, frame: number) {
    if (this.view && this.view.avatar !== avatar) this.release();
    if (frame < 0 || frame > this.arm.size() - 1) {
      if (this.view || this.button) this.release();
      return;
    }
    if (!this.button) {
      const room = Workspace.FindFirstChild('CincoMinutos')?.FindFirstChild('Room' + slot);
      const part = room?.FindFirstChild('Cinco_minutos_más');
      if (part?.IsA('BasePart')) this.button = { part, rest: part.CFrame };
    }
    const { pose, value } = sample(this.arm, frame);
    if (this.button?.part.Parent) this.button.part.CFrame = this.button.rest.add(new Vector3(0, value(0), 0));
    this.view ??= avatarArm(avatar);
    if (!this.view) return;
    const { model, parts } = this.view;
    const elbow = new Vector3(value(10), parts.size() === 1 ? math.max(0, value(11)) : value(11), value(12))
      .Unit;
    const back = pose.RightVector.Cross(elbow).Unit;
    const sleeve = CFrame.fromMatrix(Vector3.zero, elbow.Cross(back), elbow, back);
    const palm = parts.size() === 1 ? sleeve : pose.Rotation;
    const size = parts[0].Size;
    // Apoyar el borde inferior de la mano, incluso si la escala del paquete
    // difiere de la mano guía. Y local recorre la extremidad hacia el hombro.
    const lift = (math.abs(palm.RightVector.Y) * size.X + math.abs(palm.LookVector.Y) * size.Z) / 2;
    // La tecla móvil sobre el despertador FBX queda un poco más alta que
    // la guía. Respetar la superficie de la tecla durante la pulsación.
    const tip = pose.Position.add(roomOffset(slot));
    const button = this.button?.part;
    const contact = button ? smooth((0.8 - tip.sub(button.CFrame.Position).Magnitude) / 0.5) : 0;
    const top = button ? button.CFrame.Y + button.Size.Y / 2 : tip.Y;
    let joint = tip.add(new Vector3(0, lift + contact * math.max(0, top - tip.Y), 0));
    for (const part of parts) {
      const rotation = part === parts[0] ? palm : sleeve;
      const half = rotation.UpVector.mul(part.Size.Y / 2);
      part.CFrame = rotation.add(joint.add(half));
      joint = joint.add(half.mul(2));
    }
    if (model.Parent !== cam) model.Parent = cam;
  }

  update(cam: Camera, s: Personal, root: BasePart, angle: number) {
    const outside = s.phase === 'waking';
    const reduced = GuiService.ReducedMotionEnabled || VRService.VREnabled;
    // Las dos escenas están separadas por cientos de studs. Nunca interpolar
    // entre ellas, ni siquiera si la confirmación del servidor se retrasa.
    const elapsed = Workspace.GetServerTimeNow() - s.introAt!;
    const frame = outside ? math.clamp(elapsed * fps, cut, finish) : math.clamp(elapsed * fps, 0, cut - 1);
    const { pose, value } = sample(this.gaze, gazeFrame(frame));
    this.aperture = value(10);
    this.flash = reduced ? 0 : math.sqrt(math.clamp(value(12), 0, 1));
    this.blur.Size = reduced ? 0 : value(11);
    if (this.blur.Parent !== cam) this.blur.Parent = cam;
    if (root.Parent?.IsA('Model')) this.press(cam, root.Parent, s.slot, handFrame(frame));

    cam.CameraType = Enum.CameraType.Scriptable;
    let view = pose;
    let fov = value(9);
    let distance = 5;
    if (reduced) {
      const still = this.gaze[outside ? finish : frame < 133 ? 108 : 185];
      view = still.pose;
      fov = still.row[9];
    } else {
      const shot = outside ? roadside(pose, fov, frame) : bedroom(pose, fov, frame);
      view = shot.gaze;
      fov = shot.fov;
      distance = shot.distance;
    }
    const aspect = cam.ViewportSize.X / math.max(1, cam.ViewportSize.Y);
    // En vertical mantener el llavero dentro de la toma fija del dormitorio.
    // Margen hasta la proporción 2:5 (no está en el anexo).
    const scale = math.max(
      math.clamp(1.45 / math.max(0.5, aspect), 1, 1.75),
      outside ? 1 : 0.96 / math.max(0.4, aspect),
    );
    fov = math.deg(2 * math.atan(math.tan(math.rad(fov / 2)) * scale));
    if (outside) {
      const head = root.Parent?.FindFirstChild('Head');
      const eye = head?.IsA('BasePart') ? head.Position : root.Position.add(new Vector3(0, 1.6, 0));
      const settle = smooth((frame - 450) / (finish - 450));
      view = view.add(eye.sub(view.Position).mul(settle));
      fov += (angle - fov) * smooth((frame - 478) / (finish - 478));
    } else view = view.add(roomOffset(s.slot));
    cam.CFrame = view;
    cam.FieldOfView = fov;
    cam.Focus = view.mul(new CFrame(0, 0, -distance));
  }
}
