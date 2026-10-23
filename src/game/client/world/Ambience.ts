// Ambiente sonoro en capas (docs/direccion-arte.md, sección 7):
//   música     de día, piezas sueltas (la Gymnopédie en caja de música, Chopin, la caja de música
//              del día) con silencio entre una y otra; al atardecer la Gnossienne; de noche, nada
//   ambientes  viento (más fuerte en altura), dron (más grave de noche), zumbido de los
//              fluorescentes del refugio, campanitas de día, grillos raros de noche, la fogata
//              cerca del fuego, la lluvia con el evento Lluvia
//   sucesos    de noche, voces que orbitan y la Luna que llora (más cerca con la Luna roja) y,
//              muy de vez en cuando, un gramófono lejano (una nana de 1915 o un vals de 1913);
//              de día, risas de niño a lo lejos; quieto más de 6 s afuera, unos pasos detrás
// Fuera del campo (alcantarilla, habitación) se apaga todo.
import { Players, RunService, SoundService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import * as Config from 'game/shared/Config';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

const MUSIC_VOLUME = 0.3;
const DAY_PIECES = [
  'mus.campo',
  'mus.day',
  'mus.nocturne',
];
const GRAMOPHONE_PIECES = [
  'mus.cradle',
  'mus.waltz',
];

function isNight(): boolean {
  return readWorld('Phase') !== 'Day';
}

function isInField(pos: Vector3): boolean {
  return math.max(math.abs(pos.X), math.abs(pos.Z)) <= Config.MAP_SIZE / 2 + 50;
}

function makeInvisiblePart(pos: Vector3): Part {
  const part = new Instance('Part');
  part.Anchored = true;
  part.CanCollide = false;
  part.CanQuery = false;
  part.CanTouch = false;
  part.Transparency = 1;
  part.Size = Vector3.one;
  part.Position = pos;
  part.Parent = Workspace;
  return part;
}

function playFootstepsBehind() {
  const camera = Workspace.CurrentCamera;
  if (!camera) {
    return;
  }

  const part = makeInvisiblePart(
    camera.CFrame.mul(new CFrame(0, -2, 6)).Position,
  );
  const count = math.random(3, 4);
  for (let i = 0; i < count; i++) {
    const cam = Workspace.CurrentCamera;
    if (cam) {
      part.CFrame = cam.CFrame.mul(
        new CFrame(math.random(-10, 10) / 10, -2, 6),
      );
    }
    Sfx.at(part, 'step.grass', {
      volume: 0.7,
      speed: 0.8,
      vary: 0.05,
      minDistance: 2,
      maxDistance: 40,
    });
    task.wait(0.55 + math.random() * 0.15);
  }
  task.wait(1);
  part.Destroy();
}

export function startAmbience() {
  const player = Players.LocalPlayer;

  const ambientGroup = new Instance('SoundGroup');
  ambientGroup.Name = 'Ambiente';
  ambientGroup.Parent = SoundService;

  const musicGroup = new Instance('SoundGroup');
  musicGroup.Name = 'Musica';
  musicGroup.Parent = SoundService;

  const equalizer = new Instance('EqualizerSoundEffect');
  equalizer.HighGain = -25;
  equalizer.MidGain = -8;
  equalizer.LowGain = 2;
  equalizer.Enabled = false;
  equalizer.Parent = ambientGroup;

  const makeLoop = (
    name: string,
    parent: Instance = SoundService,
    options: Sfx.SoundOptions = {},
  ): Sound => {
    return Sfx.loop(name, parent, {
      ...options,
      volume: 0,
      group: options.group ?? ambientGroup,
    });
  };

  // Un sonido de un solo uso a `radius` studs del jugador, en una dirección al azar.
  const playFarSound = (
    name: string,
    radius: number,
    options?: Sfx.SoundOptions,
  ) => {
    const root = player.Character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    if (!root) {
      return;
    }
    const angle = math.random() * math.pi * 2;
    const position = root.Position.add(
      new Vector3(math.cos(angle) * radius, 3, math.sin(angle) * radius),
    );
    Sfx.at(position, name, options);
  };

  const hum = makeLoop('amb.hum');
  const drone = makeLoop('amb.drone');
  const wind = makeLoop('amb.wind');
  const chimes = makeLoop('amb.day');
  const crickets = makeLoop('amb.night');
  const rain = makeLoop('amb.rain');
  const windSpeed = wind.PlaybackSpeed; // la del sonido (el de la biblioteca va más grave)
  let gust = 0;

  // Música de día: una pieza, un silencio largo, otra (sin repetir hasta que suenen todas)
  const isCalmDay = (): boolean => {
    return !isNight() && readWorld('Dusk') !== true;
  };

  task.spawn(() => {
    let bag: string[] = [];
    task.wait(12);
    for (;;) {
      if (isCalmDay()) {
        if (bag.size() === 0) {
          bag = [
            ...DAY_PIECES,
          ];
          for (let i = bag.size() - 1; i > 0; i--) {
            const j = math.random(0, i);
            [bag[i], bag[j]] = [
              bag[j],
              bag[i],
            ];
          }
        }
        const nextPiece = bag.pop()!;
        const played = Sfx.piece(
          nextPiece,
          MUSIC_VOLUME,
          isCalmDay,
          musicGroup,
          90,
        );
        task.wait(played ? math.random(40, 100) : 15);
      } else {
        task.wait(2);
      }
    }
  });

  // Al atardecer, la Gnossienne; se apaga cuando llega la noche
  onWorldChanged('Dusk', (dusk) => {
    if (dusk === true) {
      task.spawn(() => {
        Sfx.piece(
          'mus.gnossienne',
          MUSIC_VOLUME + 0.05,
          () => {
            return readWorld('Dusk') === true;
          },
          musicGroup,
        );
      });
    }
  });

  // La fogata suena cerca del fuego (la luz del fuego la pone server/World)
  let fire: Sound | undefined;
  task.spawn(() => {
    const refuge = Workspace.WaitForChild('Refuge', 20);
    const light = refuge?.FindFirstChild('FireLight', true);
    if (light) {
      fire = makeLoop('amb.fire', light, {
        minDistance: 6,
        maxDistance: 40,
      });
    }
  });

  // Voces nocturnas: parte invisible que orbita al jugador; a veces salta detrás y una voz se acerca
  const voicePart = makeInvisiblePart(Vector3.zero);
  const voices = makeLoop('amb.voices', voicePart, {
    minDistance: 8,
    maxDistance: 90,
  });
  let voiceAngle = math.random() * 6.28;
  let voiceRadius = 32;
  let voiceBoost = 0;
  let voiceSilentUntil = 0;

  task.spawn(() => {
    for (;;) {
      task.wait(math.random(6, 18));
      gust = 0.8 + math.random();
    }
  });

  task.spawn(() => {
    for (;;) {
      task.wait(math.random(20, 50));
      if (isNight()) {
        if (math.random() < 0.5) {
          const cam = Workspace.CurrentCamera;
          if (cam) {
            const look = cam.CFrame.LookVector;
            voiceAngle = math.atan2(-look.Z, -look.X); // justo detrás
          }
        } else {
          voiceBoost = 1;
          voiceRadius = 6;
          task.wait(2);
          voiceBoost = 0;
          voiceRadius = 32;
          voiceSilentUntil = os.clock() + math.random(5, 9);
        }
      }
    }
  });

  // De noche la Luna llora por su hijo (más seguido y más cerca con la Luna roja);
  // de día, a veces, un niño se ríe muy lejos.
  task.spawn(() => {
    for (;;) {
      let red = readWorld('RedMoon') === true;
      let waitTime = math.random(70, 150);
      if (red) {
        waitTime = math.random(15, 35);
      } else if (isNight()) {
        waitTime = math.random(40, 90);
      }
      task.wait(waitTime);

      const root = player.Character?.FindFirstChild('HumanoidRootPart') as
        | BasePart
        | undefined;
      if (root && isInField(root.Position)) {
        red = readWorld('RedMoon') === true;
        if (isNight() && !red && math.random() < 0.2) {
          // Un gramófono que nadie ve; si caminas hacia él, se oye más
          const track =
            GRAMOPHONE_PIECES[math.random(0, GRAMOPHONE_PIECES.size() - 1)];
          playFarSound(track, math.random(70, 120), {
            volume: 1.2,
            minDistance: 25,
            maxDistance: 240,
            looped: false,
            group: ambientGroup,
          });
        } else if (isNight()) {
          playFarSound(
            'cry.moon',
            red ? math.random(25, 60) : math.random(50, 120),
            {
              volume: red ? 1.4 : 1,
              minDistance: 20,
              maxDistance: 260,
            },
          );
        } else if (math.random() < 0.6) {
          playFarSound('laugh.child', math.random(60, 120), {
            volume: 0.9,
            minDistance: 25,
            maxDistance: 220,
          });
        }
      }
    }
  });

  let stillSeconds = 0;
  let footstepsDone = false;
  let elapsed = 0;

  RunService.Heartbeat.Connect((dt) => {
    elapsed += dt;
    const night = isNight();
    const dusk = readWorld('Dusk') === true;
    equalizer.Enabled = night;

    const root = player.Character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    const camPos = Workspace.CurrentCamera?.CFrame.Position ?? Vector3.zero;
    const pos = root ? root.Position : camPos;
    const distFromOrigin = new Vector3(pos.X, 0, pos.Z).Magnitude;
    const away = !isInField(pos);

    // Fuera del campo (alcantarilla / habitación) se silencia todo
    const blend = math.min(1, dt * 3);
    const targetGroupVol = away ? 0 : 1;
    ambientGroup.Volume += (targetGroupVol - ambientGroup.Volume) * blend;
    musicGroup.Volume += (targetGroupVol - musicGroup.Volume) * blend;

    // Viento: al aire libre, más fuerte en altura, con ondas lentas y ráfagas; poco en el refugio
    gust = math.max(0, gust - dt * 0.4);
    const high = math.clamp(pos.Y / 60, 0, 1);
    const inRefuge = Config.isInRefuge(pos);
    wind.Volume =
      (0.12 + 0.25 * high) *
      (0.75 +
        0.25 * math.sin(elapsed * 0.3) +
        0.15 * math.sin(elapsed * 0.83)) *
      (1 + gust) *
      (inRefuge ? 0.3 : 1);
    wind.PlaybackSpeed = windSpeed * (1 + gust * 0.08);

    // Voces: solo de noche, orbitan; una voz cercana y luego silencio
    voiceAngle += dt * 0.06;
    const orbitRadius =
      voiceBoost > 0
        ? voiceRadius
        : 25 + 15 * (0.5 + 0.5 * math.sin(elapsed * 0.05));
    voicePart.Position = pos.add(
      new Vector3(
        math.cos(voiceAngle) * orbitRadius,
        0,
        math.sin(voiceAngle) * orbitRadius,
      ),
    );
    let wantedVoiceVol = 0;
    if (night && os.clock() >= voiceSilentUntil) {
      wantedVoiceVol = voiceBoost > 0 ? 0.5 : 0.12;
    }
    voices.Volume += (wantedVoiceVol - voices.Volume) * math.min(1, dt * 2);

    // Zumbido de los fluorescentes, más fuerte cerca del refugio (solo con las luces prendidas)
    const lights = readWorld('Lights') === true;
    hum.Volume =
      math.clamp(1 - distFromOrigin / (Config.REFUGE_RADIUS * 2.5), 0, 1) *
      (lights ? 0.25 : 0.05);

    // Dron: siempre, más fuerte y grave de noche; vaga de tono
    let droneVolume = 0.15;
    if (night) {
      droneVolume = 0.45;
    } else if (dusk) {
      droneVolume = 0.35;
    }
    drone.Volume = droneVolume;
    drone.PlaybackSpeed =
      (night || dusk ? 0.85 : 1) +
      math.sin(elapsed * 0.07) * 0.05 +
      math.sin(elapsed * 0.23) * 0.02;

    // Campanitas de día, grillos raros de noche, lluvia con el evento
    chimes.Volume += ((night ? 0 : 0.22) - chimes.Volume) * blend;
    crickets.Volume += ((night ? 0.3 : 0) - crickets.Volume) * blend;
    rain.Volume +=
      ((readWorld('DayEvent') === 'Lluvia' && !night ? 0.5 : 0) - rain.Volume) *
      blend;
    if (fire) {
      fire.Volume = 0.6;
    }

    // Quieto más de 6 s afuera: unos pasos detrás. Luego nada.
    if (root && root.AssemblyLinearVelocity.Magnitude < 0.5 && !inRefuge) {
      stillSeconds += dt;
      if (stillSeconds > 6 && !footstepsDone) {
        footstepsDone = true;
        task.spawn(playFootstepsBehind);
      }
    } else {
      stillSeconds = 0;
      footstepsDone = false;
    }
  });
}
