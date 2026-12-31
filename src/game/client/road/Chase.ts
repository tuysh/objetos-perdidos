import { GuiService, Lighting, VRService } from '@rbxts/services';
import { ROAD } from 'game/shared/Config';
import { blockedSide, chasing, type Personal } from 'game/shared/road/Journey';
import { distance, road } from 'game/shared/road/Route';
import { block } from 'game/shared/appearances/road/Parts';
import { Colors } from 'common/shared/Theme';

// Perfil del apoyo de acero en studs. Un extremo toca primero, el otro
// pivota sobre él y el segundo impacto disipa casi toda la energía.
const FOOT = 6.6;
const DEPTH = 1.57;
const GRAVITY = 196.2;
const LAND = math.sqrt((2 * ROAD.barrierHeight) / GRAVITY);
const FALLS = [
  { roll: 0.105, pitch: -0.08, rebound: 0.15 },
  { roll: -0.078, pitch: 0.12, rebound: 0.12 },
  { roll: 0.026, pitch: -0.16, rebound: 0.105 },
];

export function barrierPose(elapsed: number, variant: number) {
  const style = FALLS[variant % FALLS.size()];
  const impact = elapsed - LAND;
  const air = math.clamp(elapsed / LAND, 0, 1);
  const settle = math.clamp(impact / 0.12, 0, 1);
  const kick = math.clamp((impact - 0.12) / 0.105, 0, 1);
  const rocking = (0.35 + 0.65 * air) * (1 - settle ** 2) - 0.18 * math.sin(math.pi * kick);
  const roll = style.roll * rocking;
  const pitch = style.pitch * rocking;
  const bounce = math.max(0, impact - 0.12);
  const speed = style.rebound * GRAVITY * LAND;
  const lift = ROAD.barrierHeight * (1 - air ** 2) + math.max(0, bounce * (speed - 0.5 * GRAVITY * bounce));
  const y = lift + FOOT * math.abs(math.sin(roll)) + DEPTH * math.abs(math.sin(pitch));
  return new CFrame(0, y, 0).mul(CFrame.Angles(pitch, 0, roll));
}

// El sedán se desliza desde el arcén. Las balizas anuncian la caída de la barrera.
// Los dos han terminado de moverse antes de elegir por dónde pasar.
class Obstacle {
  private group?: Model;
  private hit?: BasePart;
  private home = CFrame.identity;
  private collider = CFrame.identity;
  private shift = CFrame.identity;
  private added?: RBXScriptConnection;
  private previous?: number;
  private droppedAt?: number;
  private attempt?: number;
  private side?: number;
  private readonly axis: CFrame;

  constructor(
    private readonly at: number,
    private readonly car: boolean,
  ) {
    this.axis = road(at);
  }

  update(zone: Instance | undefined, s: Personal, d: number, now: number) {
    if (!zone) {
      this.clear();
      return;
    }
    if (!this.group?.Parent || !this.hit?.Parent) {
      this.clear();
      const model = zone.FindFirstChild(this.car ? 'Wreck' : 'Chase');
      const hit = zone.FindFirstChild(this.car ? 'WreckCollision' : 'Barrier');
      if (!model?.IsA('Model') || !hit?.IsA('BasePart')) return;
      this.group = model;
      this.hit = hit;
      this.home = model.GetPivot();
      this.collider = hit.CFrame;
      // Las piezas de Blender pueden terminar de cargar durante el movimiento.
      if (this.car)
        this.added = model.ChildAdded.Connect((part) => {
          if (part.Name === 'Blender' && part.IsA('BasePart')) part.CFrame = this.shift.mul(part.CFrame);
        });
    }
    if (this.attempt !== s.chaseStart) {
      this.attempt = s.chaseStart;
      this.droppedAt = undefined;
      this.previous = undefined;
    }
    if (!this.car && d >= ROAD.barrierTrigger && this.droppedAt === undefined) this.droppedAt = now;
    // Una vez en el aire, la valla sigue cayendo aunque el jugador se pare o retroceda.
    const time = this.droppedAt === undefined ? 0 : math.clamp(now - this.droppedAt, 0, LAND + 0.24);
    const remain = math.clamp((this.at - d - ROAD.settled) / (ROAD.approach - ROAD.settled), 0, 1);
    const phase = this.car ? remain : time;
    const side = blockedSide(s, this.at);
    if (this.previous === phase && this.side === side) return;
    this.previous = phase;
    this.side = side;
    const from = this.car ? -6.15 : ROAD.lane;
    const x = side * (ROAD.lane + (this.car ? 9 * remain : 0));
    const fall = this.car ? CFrame.identity : barrierPose(time, s.slot + s.fails);
    const delta = this.axis
      .mul(new CFrame(x, 0, 0))
      .mul(fall)
      .mul(new CFrame(-from, 0, 0))
      .mul(this.axis.Inverse());
    this.shift = delta;
    this.group.PivotTo(delta.mul(this.home));
    this.hit.CFrame = delta.mul(this.collider);
  }

  private clear() {
    this.added?.Disconnect();
    this.added = undefined;
    if (this.group?.Parent) this.group.PivotTo(this.home);
    if (this.hit?.Parent) this.hit.CFrame = this.collider;
    this.group = undefined;
    this.hit = undefined;
    this.previous = undefined;
  }
}

// El hueco y la luz pertenecen al intento de este jugador, igual que la figura.
export class Chase {
  private readonly car = new Obstacle(ROAD.wreck, true);
  private readonly barrier = new Obstacle(ROAD.barricade, false);
  private readonly hidden = new Map<BasePart, number>();
  private readonly sky = new Instance('Sky');
  private original?: Sky;
  private zone?: Instance;

  private added?: RBXScriptConnection;
  private readonly shadow = block(
    undefined,
    'MissingRoad',
    road((ROAD.breakStart + ROAD.breakEnd) / 2).mul(new CFrame(0, -9, 0)),
    new Vector3(28, 0.06, ROAD.breakEnd - ROAD.breakStart),
    Colors.void,
  );

  private hide(part: Instance) {
    if (!part.IsA('BasePart') || part === this.shadow || this.hidden.has(part)) return;
    const d = distance(part.CFrame.Position);
    if (d < ROAD.breakStart || d >= ROAD.breakEnd) return;
    this.hidden.set(part, part.Transparency);
    part.Transparency = 1;
  }

  private gap(zone?: Instance) {
    if (this.zone === zone) return;
    this.added?.Disconnect();
    for (const [part, alpha] of this.hidden) if (part.Parent) part.Transparency = alpha;
    this.hidden.clear();
    this.zone = zone;
    this.shadow.Parent = zone;
    if (!zone) return;
    for (const part of zone.GetChildren()) this.hide(part);
    this.added = zone.ChildAdded.Connect((part) => this.hide(part));
  }

  // La panorámica de la mañana ya incluye el sol. Se guarda mientras el
  // cielo de Roblox recorre sus órbitas y se devuelve al salir de la niebla.
  private time(s: Personal, now: number, d: number) {
    if (!chasing(s)) {
      if (this.sky.Parent) {
        this.sky.Parent = undefined;
        if (this.original) this.original.Parent = Lighting;
        this.original = undefined;
      }
      return;
    }
    if (!this.sky.Parent) {
      this.original = Lighting.FindFirstChildOfClass('Sky');
      if (this.original) this.original.Parent = undefined;
      this.sky.Parent = Lighting;
    }
    const reduced = GuiService.ReducedMotionEnabled || VRService.VREnabled;
    const t = math.max(0, now - s.chaseStart);
    const period = reduced ? ROAD.daySeconds * 3 : ROAD.daySeconds;
    // Al levantarse, el cielo termina su vuelta sin saltar de noche a día.
    let cycle = t / period;
    if (s.stoodAt !== undefined) {
      const start = (s.stoodAt - s.chaseStart) / period;
      const elapsed = math.max(0, now - s.stoodAt);
      const dawn = math.min(1, elapsed / 1.5);
      const rush = math.max(0, elapsed - ROAD.recoveryTime - ROAD.calmSeconds) / period;
      cycle = start + (math.ceil(start) - start) * dawn + rush;
    }
    const hour = (11.5 + 24 * cycle) % 24;
    const night = (1 + math.cos((hour * math.pi) / 12)) / 2;
    const evening = math.sin((hour * math.pi) / 12) ** 4;
    const strength = math.clamp((ROAD.wall - d) / 35, 0, 1);
    Lighting.ClockTime = hour;
    Lighting.Brightness = 3.35 - strength * night * 2.82;
    Lighting.OutdoorAmbient = Color3.fromRGB(143, 149, 157)
      .Lerp(Color3.fromRGB(245, 149, 99), evening * strength)
      .Lerp(Color3.fromRGB(51, 61, 108), night * strength);
    Lighting.Ambient = Color3.fromRGB(82, 89, 108).Lerp(Color3.fromRGB(44, 47, 79), night * strength);
    Lighting.FogColor = Color3.fromRGB(190, 204, 232)
      .Lerp(Color3.fromRGB(251, 166, 125), evening * strength)
      .Lerp(Color3.fromRGB(47, 56, 99), night * strength);
  }

  update(world: Instance | undefined, s: Personal, d: number, now: number) {
    const zone = chasing(s) ? world?.FindFirstChild('Chase') : undefined;
    this.gap(s.repaired ? undefined : zone);
    if (zone || this.sky.Parent) {
      this.car.update(zone, s, d, now);
      this.barrier.update(zone, s, d, now);
    }
    this.time(s, now, d);
  }
}
