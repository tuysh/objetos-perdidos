// Voces nocturnas: un murmullo pegado a una parte invisible que orbita despacio alrededor del
// jugador. A veces salta justo detrás; otras, una voz se acerca de golpe y luego hay silencio.
import { Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { makeInvisiblePart } from './SoundSpots';

const ORBIT_SPEED = 0.06; // radianes por segundo
const CLOSE_VOICE_RADIUS = 6;

export class NightVoices {
  private readonly anchor: Part;
  private readonly sound: Sound;
  private angle = math.random() * math.pi * 2;
  private isClose = false;
  private silentUntil = 0;
  private elapsed = 0;

  constructor(group: SoundGroup) {
    this.anchor = makeInvisiblePart(Vector3.zero);
    this.sound = Sfx.loop('amb.voices', this.anchor, { volume: 0, group, minDistance: 8, maxDistance: 90 });
  }

  // De vez en cuando, de noche: la mitad de las veces se mueven detrás de ti, la otra mitad una
  // voz se acerca dos segundos y luego callan un rato.
  startSurprises(isNight: () => boolean) {
    task.spawn(() => {
      for (;;) {
        task.wait(math.random(20, 50));
        if (!isNight()) {
          continue;
        }
        if (math.random() < 0.5) {
          this.moveBehindCamera();
        } else {
          this.isClose = true;
          task.wait(2);
          this.isClose = false;
          this.silentUntil = os.clock() + math.random(5, 9);
        }
      }
    });
  }

  private moveBehindCamera() {
    const camera = Workspace.CurrentCamera;
    if (camera) {
      const look = camera.CFrame.LookVector;
      this.angle = math.atan2(-look.Z, -look.X);
    }
  }

  update(dt: number, center: Vector3, isNight: boolean) {
    this.elapsed += dt;
    this.angle += dt * ORBIT_SPEED;

    // Lejos, el radio respira entre 25 y 40 studs
    const radius = this.isClose ? CLOSE_VOICE_RADIUS : 25 + 15 * (0.5 + 0.5 * math.sin(this.elapsed * 0.05));
    this.anchor.Position = center.add(
      new Vector3(math.cos(this.angle) * radius, 0, math.sin(this.angle) * radius),
    );

    let targetVolume = 0;
    if (isNight && os.clock() >= this.silentUntil) {
      targetVolume = this.isClose ? 0.5 : 0.12;
    }
    this.sound.Volume += (targetVolume - this.sound.Volume) * math.min(1, dt * 2);
  }
}
