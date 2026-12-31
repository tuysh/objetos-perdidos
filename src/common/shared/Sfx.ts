// Sonidos (docs/direccion-arte.md, sección 7). Cada sonido es un tramo de un archivo de audio: el
// archivo (su ID en Sounds.ts) y dónde empieza y termina (SoundAtlas.ts y PaisajeAtlas.ts, que genera
// tools/gen_audio.py). Un nombre sin número elige al azar entre sus variantes: "step.grass" toca
// step.grass.1, step.grass.2…
//
//   Sfx.play(name, options)           2D, para la interfaz (solo en el cliente)
//   Sfx.at(where, name, options)      3D en una parte, un Attachment o un punto; se borra solo
//   Sfx.loop(name, parent, options)   en bucle y ya sonando; devuelve el Sound (cámbiale el volumen)
//   Sfx.make(name, parent, options)   el Sound sin reproducir, para quien lo controla
//   Sfx.piece(name, volume, keepPlaying)  una pieza de música entera, con fundidos (espera)
// make y loop siempre devuelven un Sound (mudo si su archivo no tiene ID): nunca hay que revisar nil.
import { Debris, SoundService, TweenService } from '@rbxts/services';
import { PaisajeAtlas } from './PaisajeAtlas';
import { SoundAtlas, type SoundRegion } from './SoundAtlas';
import { SoundFileIds } from './Sounds';

// Opcional y local al cliente. Un grupo explícito (música o ambiente) siempre gana.
let defaultGroup: SoundGroup | undefined;
export function setDefaultGroup(group?: SoundGroup) {
  defaultGroup = group;
}

export interface SoundOptions {
  volume?: number;
  speed?: number; // × la velocidad base
  vary?: number; // ± fracción al azar de la velocidad
  minDistance?: number; // del RollOff (3D)
  maxDistance?: number;
  group?: SoundGroup;
  looped?: boolean;
}

// Efectos de la biblioteca de Roblox (con licencia para cualquier experiencia, no se suben). Son
// el ruido largo: el viento, la lluvia y el fuego hechos con ruido los tumbaba el filtro de
// copyright. gainDb los iguala a nuestros archivos (vienen mucho más bajos); speed < 1 = más grave.
const ROBLOX_LIBRARY: Record<
  string,
  {
    id: number;
    gainDb: number;
    speed: number;
    length: number;
  }
> = {
  'amb.wind': {
    id: 9114228774,
    gainDb: 11,
    speed: 0.85,
    length: 36,
  }, // Eerie Wind Constant 1
  'amb.rain': {
    id: 1516791621,
    gainDb: 13,
    speed: 0.9,
    length: 59.4,
  }, // Rain Effect
  'amb.fire': {
    id: 9112780193,
    gainDb: 15,
    speed: 0.95,
    length: 36,
  }, // Fireplace Constant Burning Flame 1
};

// "step.grass" → ["step.grass.1", "step.grass.2", …]
const regions: Record<string, SoundRegion> = { ...SoundAtlas, ...PaisajeAtlas };
const variantsOf = new Map<string, string[]>();
const lastTake = new Map<string, number>();
for (const [name] of pairs(regions)) {
  const [base] = name.match('^(.+)%.%d+$');
  if (typeIs(base, 'string')) {
    const list = variantsOf.get(base) ?? [];
    list.push(name);
    variantsOf.set(base, list);
  }
}

function regionOf(name: string): SoundRegion | undefined {
  const exact = regions[name];
  if (exact) {
    return exact;
  }
  const variants = variantsOf.get(name);
  if (!variants) return undefined;
  // No repetir la misma toma de Foley en dos apoyos consecutivos.
  const recorded = PaisajeAtlas[variants[0]] !== undefined;
  const previous = recorded ? lastTake.get(name) : undefined;
  let index = math.random(0, variants.size() - 1);
  if (previous !== undefined && previous === index && variants.size() > 1) {
    index = (index + math.random(1, variants.size() - 1)) % variants.size();
  }
  if (recorded) lastTake.set(name, index);
  return regions[variants[index]];
}

function assetIdOf(file: string): string | undefined {
  const id = SoundFileIds[file];
  if (id === undefined || id === '') {
    return undefined;
  }
  return id.match('^%d+$')[0] !== undefined ? `rbxassetid://${id}` : id;
}

// Configura `sound` para tocar `name`. Devuelve su duración en segundos (undefined = mudo).
function setUp(sound: Sound, name: string): number | undefined {
  const library = ROBLOX_LIBRARY[name];
  if (library) {
    sound.SoundId = `rbxassetid://${library.id}`;
    sound.PlaybackSpeed = library.speed;
    sound.Looped = true;
    // Un compresor que no comprime (Ratio 1) sirve de ganancia: Volume solo llega a ×10
    const gain = new Instance('CompressorSoundEffect');
    gain.Ratio = 1;
    gain.Threshold = 0;
    gain.GainMakeup = library.gainDb;
    gain.Parent = sound;
    return library.length;
  }
  const region = regionOf(name);
  if (!region) {
    return undefined;
  }
  const [file, start, finish, looped] = region;
  const id = assetIdOf(file);
  if (!id) {
    return undefined;
  }
  sound.SoundId = id;
  sound.PlaybackRegionsEnabled = true;
  sound.PlaybackRegion = new NumberRange(start, finish);
  sound.LoopRegion = new NumberRange(start, finish); // Looped = true repite solo su tramo
  sound.Looped = looped === true;
  return finish - start;
}

function build(
  name: string,
  parent: Instance | undefined,
  options: SoundOptions = {},
): [Sound, number | undefined] {
  const sound = new Instance('Sound');
  sound.Name = name;
  const length = setUp(sound, name);
  sound.Volume = options.volume ?? 0.5;
  const randomness = options.vary !== undefined ? (math.random() * 2 - 1) * options.vary : 0;
  const speed = (options.speed ?? 1) * (1 + randomness);
  sound.PlaybackSpeed *= speed;
  if (options.looped !== undefined) {
    sound.Looped = options.looped;
  }
  if (options.minDistance !== undefined || options.maxDistance !== undefined) {
    sound.RollOffMode = Enum.RollOffMode.InverseTapered;
    sound.RollOffMinDistance = options.minDistance ?? 8;
    sound.RollOffMaxDistance = options.maxDistance ?? 120;
  }
  const group = options.group ?? defaultGroup;
  if (group) {
    sound.SoundGroup = group;
  }
  sound.Parent = parent;
  return [sound, length !== undefined ? length / math.max(speed, 0.05) : undefined];
}

function playOnce(sound: Sound, length: number | undefined) {
  if (length === undefined) {
    sound.Destroy();
    return;
  }
  sound.Play();
  Debris.AddItem(sound, length + 0.5);
}

export function make(name: string, parent?: Instance, options?: SoundOptions): Sound {
  return build(name, parent, options)[0];
}

export function loop(name: string, parent: Instance = SoundService, options: SoundOptions = {}): Sound {
  const sound = make(name, parent, { ...options, looped: true });
  sound.Play();
  return sound;
}

export function play(name: string, options?: SoundOptions): void {
  const [sound, length] = build(name, SoundService, options);
  playOnce(sound, length);
}

export function at(where: BasePart | Attachment | Vector3, name: string, options: SoundOptions = {}): void {
  const settings = {
    ...options,
    minDistance: options.minDistance ?? 8,
    maxDistance: options.maxDistance ?? 120,
  };
  let parent: Instance;
  if (typeIs(where, 'Vector3')) {
    const point = new Instance('Attachment');
    point.WorldPosition = where;
    point.Parent = game.Workspace.Terrain;
    parent = point;
  } else {
    parent = where;
  }
  const [sound, length] = build(name, parent, settings);
  playOnce(sound, length);
  if (typeIs(where, 'Vector3')) {
    Debris.AddItem(parent, (length ?? 0) + 0.6);
  }
}

// Una pieza de música en 2D: entra y sale con un fundido de 3 s y suena una vez (o hasta
// `maxSeconds` si es un bucle). Se corta antes si `keepPlaying()` deja de dar true. Espera a que
// termine; devuelve false si no había con qué sonar.
export function piece(
  name: string,
  volume: number,
  keepPlaying: () => boolean,
  group?: SoundGroup,
  maxSeconds?: number,
): boolean {
  const [sound, length] = build(name, SoundService, { volume: 0, group });
  if (length === undefined) {
    sound.Destroy();
    return false;
  }
  const fade = new TweenInfo(3);
  sound.Play();
  TweenService.Create(sound, fade, { Volume: volume }).Play();
  const duration = sound.Looped ? (maxSeconds ?? length) : math.min(length, maxSeconds ?? length);
  const fadeOutAt = os.clock() + duration - 3;
  while (os.clock() < fadeOutAt && keepPlaying()) {
    task.wait(0.25);
  }
  TweenService.Create(sound, fade, { Volume: 0 }).Play();
  task.wait(3);
  sound.Destroy();
  return true;
}
