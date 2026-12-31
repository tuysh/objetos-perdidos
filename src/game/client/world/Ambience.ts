// Ambiente sonoro en capas (docs/direccion-arte.md, sección 7):
//   música     ambience/Music.ts
//   ambientes  viento (más fuerte en altura), dron (más grave de noche), zumbido de los
//              fluorescentes del refugio, campanitas de día, grillos raros de noche, la fogata
//              cerca del fuego, la lluvia con el evento Lluvia
//   sucesos    de noche, voces que orbitan (ambience/NightVoices.ts) y la Luna que llora (más cerca
//              con la Luna roja) y, muy de vez en cuando, un gramófono lejano (una nana de 1915 o
//              un vals de 1913); de día, risas de niño a lo lejos; quieto más de 6 s afuera, unos
//              pasos detrás
// Fuera del campo (alcantarilla, habitación) se apaga todo.
import { Players, RunService, SoundService, Workspace } from '@rbxts/services';
import { setStepPlayer } from 'common/client/animation/RigAnimation';
import * as Foley from 'common/client/Foley';
import * as Sfx from 'common/shared/Sfx';
import * as Config from 'game/shared/Config';
import { readWorld } from 'game/shared/WorldState';
import { Music } from './ambience/Music';
import { NightVoices } from './ambience/NightVoices';
import { playFarSound, playFootstepsBehind } from './ambience/SoundSpots';
import { playSurvivalStep } from './ambience/Steps';

const GRAMOPHONE_PIECES = ['mus.cradle', 'mus.waltz'];
const SECONDS_STILL_BEFORE_FOOTSTEPS = 6;
// Posición del reloj de Camp y ajustes de mezcla (no está en el anexo).
const CLOCK = Config.REFUGE_CENTER.add(new Vector3(-4, 7.8, 19));
const CLOCK_RANGE = 20;

function isNight(): boolean {
  return readWorld('Phase') !== 'Day';
}

function isInField(position: Vector3): boolean {
  return math.max(math.abs(position.X), math.abs(position.Z)) <= Config.MAP_SIZE / 2 + 50;
}

function rootPart(): BasePart | undefined {
  const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
  return root?.IsA('BasePart') ? root : undefined;
}

function makeSoundGroup(name: string): SoundGroup {
  const group = new Instance('SoundGroup');
  group.Name = name;
  group.Parent = SoundService;
  return group;
}

// Acerca `current` a `target` un poco cada cuadro (suaviza los cambios de volumen).
function approach(current: number, target: number, blend: number): number {
  return current + (target - current) * blend;
}

class Ambience {
  private readonly ambientGroup = makeSoundGroup('Ambiente');
  private readonly musicGroup = makeSoundGroup('Musica');
  // De noche apaga los agudos de todo el ambiente.
  private readonly nightEqualizer: EqualizerSoundEffect;

  private readonly hum = this.makeLoop('amb.hum');
  private readonly drone = this.makeLoop('amb.drone');
  private readonly wind = this.makeLoop('amb.wind');
  private readonly chimes = this.makeLoop('amb.day');
  private readonly crickets = this.makeLoop('amb.night');
  private readonly rain = this.makeLoop('amb.rain');
  private fire: Sound | undefined;

  private readonly baseWindSpeed: number;
  private gust = 0;
  private readonly voices = new NightVoices(this.ambientGroup);

  private elapsed = 0;
  private nextDetail = 0;
  private nextTick = 0;
  private secondsStandingStill = 0;
  private playedFootsteps = false;

  constructor() {
    this.nightEqualizer = new Instance('EqualizerSoundEffect');
    this.nightEqualizer.HighGain = -25;
    this.nightEqualizer.MidGain = -8;
    this.nightEqualizer.LowGain = 2;
    this.nightEqualizer.Enabled = false;
    this.nightEqualizer.Parent = this.ambientGroup;

    // La del sonido (el viento de la biblioteca ya va más grave)
    this.baseWindSpeed = this.wind.PlaybackSpeed;
  }

  // Un ambiente en bucle, en silencio hasta que update() le sube el volumen.
  private makeLoop(name: string, parent: Instance = SoundService, options: Sfx.SoundOptions = {}): Sound {
    return Sfx.loop(name, parent, { ...options, volume: 0, group: this.ambientGroup });
  }

  start() {
    setStepPlayer(playSurvivalStep);
    new Music(this.musicGroup).start();
    this.voices.startSurprises(isNight);
    task.spawn(() => this.attachFireSound());
    task.spawn(() => this.makeGustsForever());
    task.spawn(() => this.playDistantEventsForever());
    RunService.Heartbeat.Connect((dt) => this.update(dt));
  }

  // La fogata suena cerca del fuego (la luz del fuego la pone server/World).
  private attachFireSound() {
    const refuge = Workspace.WaitForChild('Refuge', 20);
    const fireLight = refuge?.FindFirstChild('FireLight', true);
    if (fireLight) {
      this.fire = this.makeLoop('amb.fire', fireLight, { minDistance: 6, maxDistance: 40 });
    }
  }

  private makeGustsForever() {
    for (;;) {
      task.wait(math.random(6, 18));
      this.gust = 0.8 + math.random();
    }
  }

  // De noche la Luna llora por su hijo (más seguido y más cerca con la Luna roja), y a veces suena
  // un gramófono que nadie ve; de día, a veces, un niño se ríe muy lejos.
  private playDistantEventsForever() {
    for (;;) {
      task.wait(this.secondsUntilNextDistantEvent());

      const root = rootPart();
      if (!root || !isInField(root.Position) || readWorld('Silence') === true) {
        continue;
      }
      const isRedMoon = readWorld('RedMoon') === true;
      if (isNight() && !isRedMoon && math.random() < 0.2) {
        // Si caminas hacia él, se oye más
        const track = GRAMOPHONE_PIECES[math.random(0, GRAMOPHONE_PIECES.size() - 1)];
        playFarSound(track, math.random(70, 120), {
          volume: 1.2,
          minDistance: 25,
          maxDistance: 240,
          looped: false,
          group: this.ambientGroup,
        });
      } else if (isNight()) {
        playFarSound('cry.moon', isRedMoon ? math.random(25, 60) : math.random(50, 120), {
          volume: isRedMoon ? 1.4 : 1,
          minDistance: 20,
          maxDistance: 260,
        });
      } else if (math.random() < 0.6) {
        playFarSound('laugh.child', math.random(60, 120), { volume: 0.9, minDistance: 25, maxDistance: 220 });
      }
    }
  }

  private secondsUntilNextDistantEvent(): number {
    if (readWorld('RedMoon') === true) {
      return math.random(15, 35);
    }
    if (isNight()) {
      return math.random(40, 90);
    }
    return math.random(70, 150);
  }

  // ---------- Cada cuadro ----------

  private update(dt: number) {
    this.elapsed += dt;
    const night = isNight();
    const dusk = readWorld('Dusk') === true;
    const root = rootPart();
    const listener = root?.Position ?? Workspace.CurrentCamera?.CFrame.Position ?? Vector3.zero;
    const inRefuge = Config.isInRefuge(listener);
    const blend = math.min(1, dt * 3);

    this.nightEqualizer.Enabled = night;

    // Fuera del campo (alcantarilla / habitación) o con Silencio total se silencia todo
    const isSilenced = readWorld('Silence') === true;
    const groupVolume = !isSilenced && isInField(listener) ? 1 : 0;
    this.ambientGroup.Volume = approach(this.ambientGroup.Volume, groupVolume, blend);
    this.musicGroup.Volume = approach(this.musicGroup.Volume, groupVolume, blend);

    this.updateWind(dt, listener, inRefuge);
    this.voices.update(dt, listener, night);
    this.updateHum(listener);
    this.updateDrone(night, dusk);

    // Campanitas de día, grillos raros de noche, lluvia con el evento
    const isRaining = readWorld('DayEvent') === 'Lluvia' && !night;
    this.chimes.Volume = approach(this.chimes.Volume, night ? 0 : 0.22, blend);
    this.crickets.Volume = approach(this.crickets.Volume, night ? 0.3 : 0, blend);
    this.rain.Volume = approach(this.rain.Volume, isRaining ? 0.5 : 0, blend);
    if (this.fire) {
      this.fire.Volume = 0.6;
    }

    const audible = root && isInField(listener) && !isSilenced;
    if (audible) this.details(listener, inRefuge, night, dusk);
    this.checkStandingStill(dt, audible ? root : undefined, inRefuge);
  }

  private details(listener: Vector3, inside: boolean, night: boolean, dusk: boolean) {
    if (inside && this.elapsed >= this.nextTick && listener.sub(CLOCK).Magnitude < CLOCK_RANGE) {
      this.nextTick = math.floor(this.elapsed) + 1;
      Sfx.at(CLOCK, Foley.sound('foley.tick', 'ui.tick'), {
        group: this.ambientGroup,
        volume: 0.095,
        minDistance: 6,
        maxDistance: CLOCK_RANGE,
      });
    }
    if (this.elapsed < this.nextDetail) return;
    this.nextDetail = this.elapsed + math.random(14, 29);
    if (inside || night || dusk || readWorld('DayEvent') === 'Lluvia' || !Foley.ready()) return;
    playFarSound(math.random() < 0.5 ? 'foley.bird' : 'foley.stalks', math.random(14, 30), {
      group: this.ambientGroup,
      volume: 0.14,
      vary: 0.12,
      minDistance: 14,
      maxDistance: 65,
    });
  }

  // Al aire libre, más fuerte en altura, con ondas lentas y ráfagas; poco en el refugio.
  private updateWind(dt: number, listener: Vector3, inRefuge: boolean) {
    this.gust = math.max(0, this.gust - dt * 0.4);
    const height = math.clamp(listener.Y / 60, 0, 1);
    const slowWaves = 0.75 + 0.25 * math.sin(this.elapsed * 0.3) + 0.15 * math.sin(this.elapsed * 0.83);
    const refugeFactor = inRefuge ? 0.3 : 1;
    this.wind.Volume = (0.12 + 0.25 * height) * slowWaves * (1 + this.gust) * refugeFactor;
    this.wind.PlaybackSpeed = this.baseWindSpeed * (1 + this.gust * 0.08);
  }

  // Zumbido de los fluorescentes, más fuerte cerca del refugio (y casi nada con las luces apagadas).
  private updateHum(listener: Vector3) {
    const distanceFromCenter = new Vector3(listener.X, 0, listener.Z).Magnitude;
    const nearness = math.clamp(1 - distanceFromCenter / (Config.REFUGE_RADIUS * 2.5), 0, 1);
    const lightsOn = readWorld('Lights') === true;
    this.hum.Volume = nearness * (lightsOn ? 0.25 : 0.05);
  }

  // Siempre suena; más fuerte y grave de noche, y su tono vaga despacio.
  private updateDrone(night: boolean, dusk: boolean) {
    if (night) {
      this.drone.Volume = 0.45;
    } else if (dusk) {
      this.drone.Volume = 0.35;
    } else {
      this.drone.Volume = 0.15;
    }
    const baseSpeed = night || dusk ? 0.85 : 1;
    const wander = math.sin(this.elapsed * 0.07) * 0.05 + math.sin(this.elapsed * 0.23) * 0.02;
    this.drone.PlaybackSpeed = baseSpeed + wander;
  }

  // Quieto más de 6 s afuera: unos pasos detrás. Luego nada hasta que te vuelvas a mover.
  private checkStandingStill(dt: number, root: BasePart | undefined, inRefuge: boolean) {
    const isStill = root !== undefined && root.AssemblyLinearVelocity.Magnitude < 0.5 && !inRefuge;
    if (!isStill) {
      this.secondsStandingStill = 0;
      this.playedFootsteps = false;
      return;
    }
    this.secondsStandingStill += dt;
    if (this.secondsStandingStill > SECONDS_STILL_BEFORE_FOOTSTEPS && !this.playedFootsteps) {
      this.playedFootsteps = true;
      task.spawn(playFootstepsBehind);
    }
  }
}

export function startAmbience() {
  new Ambience().start();
}
