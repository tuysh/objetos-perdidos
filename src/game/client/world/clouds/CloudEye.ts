// Un ojo en la panza de una nube: borde oscuro, globo facetado, iris, pupila, brillo y dos párpados
// del color de la nube. Mira a sacudidas; si estás cerca te sigue, y si te quedas quieto te
// clava la mirada. Parpadea cada 2-6 s.
import * as LowPoly from 'common/shared/LowPoly';

const EYE_WHITE = Color3.fromRGB(255, 250, 246);
const EYE_RING = Color3.fromRGB(48, 34, 56);
const EYE_PUPIL = Color3.fromRGB(24, 16, 32);
const BLINK_SECONDS = 0.2;

export class CloudEye {
  private readonly iris: Part;
  private readonly pupil: Part;
  private readonly glint: Part;
  private readonly topLid: Part;
  private readonly bottomLid: Part;
  private look = Vector2.zero;
  private lookTarget = Vector2.zero;
  private nextLookChangeAt: number;
  private blinkStartedAt = -1;
  private nextBlinkAt: number;

  // `socket` es dónde va el ojo dentro de la nube, mirando hacia su -Z.
  constructor(
    model: Model,
    private readonly socket: CFrame,
    private readonly radius: number,
    lidColor: Color3,
    irisColor: Color3,
    random: Random,
  ) {
    const props: LowPoly.PartProps = {
      Material: Enum.Material.SmoothPlastic,
      CastShadow: false,
      Parent: model,
    };

    LowPoly.prism(LowPoly.regularPolygon(8, radius * 1.08), 0.8, socket, { ...props, Color: EYE_RING });
    LowPoly.blob(
      socket.mul(new CFrame(0, 0, -0.3)),
      new Vector3(radius * 1.85, radius * 1.35, radius * 0.9),
      { ...props, Color: EYE_WHITE },
      { detail: 'octa', jitter: 0.04, seed: random.NextInteger(1, 999) },
    );

    this.iris = LowPoly.part(
      { ...props, Color: irisColor },
      { Size: new Vector3(radius * 0.78, radius * 0.78, 0.5), CFrame: socket.mul(new CFrame(0, 0, -0.8)) },
    );
    this.pupil = LowPoly.part(
      { ...props, Color: EYE_PUPIL },
      { Size: new Vector3(radius * 0.42, radius * 0.42, 0.55), CFrame: socket.mul(new CFrame(0, 0, -0.95)) },
    );
    this.glint = LowPoly.part(
      { ...props, Color: new Color3(1, 1, 1), Material: Enum.Material.Neon },
      {
        Size: new Vector3(radius * 0.18, radius * 0.18, 0.6),
        CFrame: socket.mul(new CFrame(-radius * 0.14, radius * 0.14, -1.05)),
      },
    );

    const lidSize = new Vector3(radius * 2.0, radius * 0.2, 1.1);
    this.topLid = LowPoly.part(
      { ...props, Color: lidColor },
      { Size: lidSize, CFrame: socket.mul(new CFrame(0, radius * 0.62, -0.75)) },
    );
    this.bottomLid = LowPoly.part(
      { ...props, Color: lidColor },
      { Size: lidSize, CFrame: socket.mul(new CFrame(0, -radius * 0.62, -0.75)) },
    );

    const now = os.clock();
    this.nextLookChangeAt = now + random.NextNumber(0.3, 1.8);
    this.nextBlinkAt = now + random.NextNumber(1.5, 4.5);
  }

  // `isFar`: la cámara está demasiado lejos para seguirla (solo mira a sacudidas, más amplio).
  // `isPlayerStill`: te quedaste quieto; las sacudidas casi paran y te sigue más rápido.
  update(
    cloud: CFrame,
    cameraPosition: Vector3,
    isFar: boolean,
    isPlayerStill: boolean,
    now: number,
    dt: number,
  ) {
    const socketInWorld = cloud.mul(this.socket);
    this.updateLook(socketInWorld, cameraPosition, isFar, isPlayerStill, now, dt);

    const dx = this.look.X * this.radius * 0.45;
    const dy = this.look.Y * this.radius * 0.35;
    this.iris.CFrame = socketInWorld.mul(new CFrame(dx, dy, -0.8));
    this.pupil.CFrame = socketInWorld.mul(new CFrame(dx * 1.12, dy * 1.12, -0.95));
    this.glint.CFrame = socketInWorld.mul(
      new CFrame(dx * 0.8 - this.radius * 0.14, dy * 0.8 + this.radius * 0.14, -1.05),
    );

    this.poseLids(socketInWorld, this.openness(now));
  }

  private updateLook(
    socketInWorld: CFrame,
    cameraPosition: Vector3,
    isFar: boolean,
    isPlayerStill: boolean,
    now: number,
    dt: number,
  ) {
    if (now > this.nextLookChangeAt) {
      this.nextLookChangeAt = now + 0.4 + math.random() * 1.6;
      let spread = 0.25;
      if (isFar) {
        spread = 0.5;
      } else if (isPlayerStill) {
        spread = 0.05;
      }
      this.lookTarget = new Vector2((math.random() * 2 - 1) * spread, (math.random() * 2 - 1) * spread);
    }

    let desiredLook = this.lookTarget;
    const cameraInSocket = socketInWorld.PointToObjectSpace(cameraPosition);
    if (!isFar && cameraInSocket.Magnitude > 0.01) {
      const toward = cameraInSocket.Unit;
      const followX = math.clamp(-toward.X * 0.8, -0.55, 0.55);
      const followY = math.clamp(toward.Y * 0.8, -0.45, 0.45);
      const wander = isPlayerStill ? Vector2.zero : this.lookTarget;
      desiredLook = new Vector2(
        math.clamp(followX + wander.X, -0.6, 0.6),
        math.clamp(followY + wander.Y, -0.5, 0.5),
      );
    }
    this.look = this.look.Lerp(desiredLook, math.min(1, dt * (isPlayerStill ? 20 : 12)));
  }

  // 1 = abierto; durante un parpadeo baja a 0 y vuelve a subir.
  private openness(now: number): number {
    if (now > this.nextBlinkAt) {
      this.blinkStartedAt = now;
      this.nextBlinkAt = now + 2.2 + math.random() * 3.8;
    }
    const blinkProgress = (now - this.blinkStartedAt) / BLINK_SECONDS;
    const isBlinking = blinkProgress >= 0 && blinkProgress < 1;
    return isBlinking ? math.abs(math.cos(blinkProgress * math.pi)) : 1;
  }

  // Los párpados crecen hacia el centro al cerrarse.
  private poseLids(socketInWorld: CFrame, openness: number) {
    const closedFraction = 1 - math.clamp(openness, 0.06, 1);
    const lidHeight = math.max(this.radius * 0.18, this.radius * 0.72 * closedFraction);
    const lidOffset = this.radius * 0.68 - lidHeight * 0.5;
    const lidSize = new Vector3(this.radius * 2.0, lidHeight, 1.1);
    this.topLid.Size = lidSize;
    this.bottomLid.Size = lidSize;
    this.topLid.CFrame = socketInWorld.mul(new CFrame(0, lidOffset, -0.75));
    this.bottomLid.CFrame = socketInWorld.mul(new CFrame(0, -lidOffset, -0.75));
  }
}
