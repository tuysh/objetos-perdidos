// RemoteEvents del juego. Los de la colección (logros, fragmentos…) están en
// common/shared/CollectionRemotes. Cada remote dice quién lo dispara y qué lleva; los tipos de los
// datos se exportan para que el servidor y el cliente usen los mismos.
// Lo que manda el cliente llega al servidor como `unknown` (Net): el servidor lo revisa antes de usarlo.
import { ClientToServer, ServerToClient } from 'common/shared/Net';
import type { ItemTier } from 'game/shared/Config';
import type { AlbumData, Company, SideRoom } from 'game/shared/dream/Album';
import type { SceneId } from 'game/shared/dream/Map';
import type { Intent, Message } from 'game/shared/road/Journey';
import type { HitCause } from 'game/shared/WorldState';

const FOLDER = 'Remotes';

// --- Excavación y objetos ---

// Lo que pasó al dar un golpe de pala (o al recoger algo del suelo).
export type DigResult =
  | {
      kind: 'progress';
      hits: number;
      need: number;
    } // el hoyo aún no se termina
  | {
      kind: 'empty';
    } // hoyo sin nada
  | {
      kind: 'dug';
    } // aquí ya se cavó hoy
  | {
      kind: 'common';
      name: string;
      value: number;
      tier: ItemTier;
    } // algo vendible, a la bolsa
  | {
      kind: 'lost';
      name: string;
      desc: string;
    } // un objeto perdido
  | {
      kind: 'bagfull';
    };

// El detector: intensidad 0..1 y, desde el nivel 2, la rareza de lo más cercano.
export interface DetectorReading {
  intensity: number;
  tier?: 'common' | 'uncommon' | 'rare' | 'lost';
}

// Cómo se ve un destello hacia el objeto perdido.
export interface BeaconStyle {
  bright: boolean; // false = destello falso (Noche de Ecos), más tenue
  long: boolean; // Noche Ciega: dura el doble
  sound: boolean; // Noche Silenciosa: suena una nota
}

// Marca fija en el campo y en el mapa: un bulto ("bundle_<userId>"), una parte robada
// ("stolen_<parte>") o el sobre del Cartero ("envelope"). Sin `position` la marca se quita.
export interface FixedMarker {
  key: string;
  position?: Vector3;
  label?: string;
}

// Marca que un jugador puso en el mapa. `index` es su lugar (desde 0) en la lista de su dueño.
export interface MapMarker {
  x: number;
  z: number;
  ownerId: number;
  index: number;
}

// --- Refugio y tienda ---

// "upgrade" sube una mejora tuya · "part" compra una parte del refugio para todos ·
// "item" un consumible · "crack" repara tu mejora agrietada · "repair" una parte rota o robada
export type BuyKind = 'upgrade' | 'part' | 'item' | 'crack' | 'repair';

// La nota de Sol de hoy: el tono depende de cuántos objetos le entregaron.
export interface SolNoteInfo {
  day: number;
  delivered: number;
  warm: boolean; // el medidor oculto apunta a Víctima (en duro siempre false)
  text?: string; // modo difícil: la nota de hábitos, ya rellenada
}

// --- Ciclo ---

// La pantalla del amanecer de cada jugador.
export interface DawnSummary {
  night: number;
  died: boolean;
  delivered: number;
  total: number;
  conditions: string[]; // ids de las condiciones de la noche
  bonus: number;
  streak: number;
  outside: boolean; // pasó la noche fuera del refugio (bono extra)
  crackHealed: boolean; // se curaron sus mejoras agrietadas
  grietaHealed: boolean; // se le cerró una grieta
  record: number;
  newBest: boolean;
  learned?: string[];
}

export interface EventCardInfo {
  id: string; // id de la carta (EventCopy.cards)
  kind: 'day' | 'night';
}

// --- Muerte y finales ---

export type DeathCause = HitCause | 'Otro';
// Cuándo vuelve: ya, al amanecer o nunca (se quedó sin grietas)
export type RespawnTime = 'now' | 'dawn' | 'never';

export type FinalKind = 'final1' | 'final2' | 'final3' | 'gameover';

// Lo que la pantalla final suma en el modo difícil (docs/modo-dificil.md, sección 11). Si existe,
// el botón «Otra vez» aparece y las metas del modo normal (fragmentos, modificador) se ocultan.
// La forma queda cerrada aquí; la rebanada «cómo te encontró» solo llena los campos opcionales.
export interface HardFinalInfo {
  line?: string; // cómo te encontró, en una línea
  learned?: string[]; // lo que el hijo había aprendido
  route?: Vector2[]; // su ruta en los últimos 20 s (x = X del mundo, y = Z del mundo)
}

export interface FinalScreen {
  kind: FinalKind;
  title: string;
  lines: string[];
  continued?: string; // el "CONTINUARÁ" del final 3
  night: number; // noches sobrevividas
  best: number;
  newBest: boolean;
  missing: number; // noches que faltaron para el récord
  fragments: number;
  totalFragments: number;
  hint?: string; // pista del primer fragmento que le falta
  nextMod?: {
    name: string;
    unlock: string;
  }; // el modificador más cercano y cómo se desbloquea
  hard?: HardFinalInfo; // solo en el modo difícil
}

// --- Diálogos y votos ---

export interface ChoiceOption {
  id: string;
  label: string;
}

export interface DialogueBox {
  npc: string;
  speaker: string;
  lines: string[];
  options: ChoiceOption[];
}

export interface VoteBallot {
  id: string;
  question: string;
  options: ChoiceOption[];
  seconds: number;
}

// --- Alcantarilla ---

export type SewerUpdate =
  | {
      state: 'enter';
    }
  | {
      state: 'reward';
      name: string;
    } // la mejora que encontró abajo
  | {
      state: 'chase';
    }
  | {
      state: 'escaped';
    }
  | {
      state: 'caught';
      lines: string[];
    };

// El cliente del capítulo confirma una carga. Los destinos y los hallazgos los calcula el servidor.
export type DreamIntent = 'Sync' | 'Photo' | 'Negative' | 'Ready' | 'Stay' | 'Lobby';
export type DreamUpdate =
  | { kind: 'Album'; data: AlbumData; cue?: string }
  | { kind: 'Company'; data: Company }
  | { kind: 'Here'; room: SceneId; pose: CFrame; stitch?: { from: SceneId; at: CFrame } }
  | { kind: 'Fade'; room: SceneId; ticket: number; position: Vector3 }
  | { kind: 'Stay' }
  | { kind: 'Line'; id: string }
  | { kind: 'Lane'; active: boolean }
  | { kind: 'View'; id: string; pose: CFrame; focus: Vector3 }
  | { kind: 'Song'; notes: number[]; start: number }
  | { kind: 'Key'; id: number; index: number }
  | { kind: 'Finale'; threshold: CFrame };

export const Remotes = {
  RoadIntent: new ClientToServer<[operation: Intent]>(FOLDER, 'RoadIntent'),
  RoadUpdate: new ServerToClient<[message: Message]>(FOLDER, 'RoadUpdate'),
  DreamIntent: new ClientToServer<[operation: DreamIntent, value?: number | SideRoom]>(FOLDER, 'DreamIntent'),
  DreamUpdate: new ServerToClient<[event: DreamUpdate]>(FOLDER, 'DreamUpdate'),
  // Excavación y objetos
  Dig: new ClientToServer(FOLDER, 'Dig'), // golpe de pala donde está el jugador
  // Modo difícil: lo que el jugador quiere (agacharse, correr) y la lámpara. El servidor decide la velocidad.
  Posture: new ClientToServer<[crouch: boolean, sprint: boolean]>(FOLDER, 'Posture'),
  ToggleLamp: new ClientToServer(FOLDER, 'ToggleLamp'),
  EcoBark: new ClientToServer<[x: number, y: number, z: number]>(FOLDER, 'EcoBark'),
  UseTool: new ClientToServer<[kind: string, ax: number, ay: number, az: number]>(FOLDER, 'UseTool'),
  DigResult: new ServerToClient<[result: DigResult]>(FOLDER, 'DigResult'),
  Detector: new ServerToClient<[reading: DetectorReading]>(FOLDER, 'Detector'), // cada tick, mientras marque algo
  Beacon: new ServerToClient<[position: Vector3, style: BeaconStyle]>(FOLDER, 'Beacon'), // destello breve
  Marker: new ServerToClient<[marker: FixedMarker]>(FOLDER, 'Marker'),
  MapZone: new ServerToClient<[position: Vector3, radius: number, seconds: number]>(FOLDER, 'MapZone'), // zona borrosa (Televisores)
  MapDug: new ServerToClient<[holes: Vector3[]]>(FOLDER, 'MapDug'), // los hoyos terminados hoy

  // Refugio y tienda
  Buy: new ClientToServer<[kind: BuyKind, id: string]>(FOLDER, 'Buy'),
  OpenShop: new ServerToClient(FOLDER, 'OpenShop'),
  OpenMap: new ServerToClient(FOLDER, 'OpenMap'),
  OpenAlbum: new ServerToClient(FOLDER, 'OpenAlbum'), // álbum de fragmentos (mesa de Sol)
  AddMarker: new ClientToServer<[x: number, z: number]>(FOLDER, 'AddMarker'),
  RemoveMarker: new ClientToServer<[index: number]>(FOLDER, 'RemoveMarker'), // una marca propia (MapMarker.index)
  Markers: new ServerToClient<[markers: MapMarker[]]>(FOLDER, 'Markers'), // las de todos
  OpenNote: new ServerToClient<[note: SolNoteInfo]>(FOLDER, 'OpenNote'),
  SolNote: new ServerToClient<[delivery: number]>(FOLDER, 'SolNote'), // la nota que deja Sol al recibir el objeto número `delivery` (1..8)

  // Ciclo
  Dawn: new ServerToClient<[summary: DawnSummary]>(FOLDER, 'Dawn'),
  EventCard: new ServerToClient<[card: EventCardInfo]>(FOLDER, 'EventCard'), // carta del mazo de hoy (o de esta noche)
  Alarm: new ServerToClient<[text: string]>(FOLDER, 'Alarm'), // aviso urgente: el hijo entra o rompe algo
  MoonStare: new ClientToServer(FOLDER, 'MoonStare'), // miró la Luna fijamente (acaba con su Eco)
  Vision: new ServerToClient(FOLDER, 'Vision'), // visión de la Luna roja
  FalseDawn: new ServerToClient<[on: boolean]>(FOLDER, 'FalseDawn'),

  // Muerte y finales
  DeathScreen: new ServerToClient<[cause: DeathCause, lines: string[], respawn: RespawnTime]>(
    FOLDER,
    'DeathScreen',
  ),
  Final: new ServerToClient<[screen: FinalScreen]>(FOLDER, 'Final'),
  // Botón de la pantalla final: "lobby" (volver a la sala de espera) o "again" (solo modo difícil)
  FinalChoice: new ClientToServer<[choice: string]>(FOLDER, 'FinalChoice'),
  FinalClosed: new ServerToClient(FOLDER, 'FinalClosed'), // alguien empezó otra vez: cerrar la pantalla final
  HardSolDeath: new ServerToClient(FOLDER, 'HardSolDeath'), // modo difícil: se entregó el 8.º objeto
  LearnNotice: new ServerToClient<[id: string, text: string]>(FOLDER, 'LearnNotice'),
  // Modo difícil: cómo te encontró, el fantasma de tu mejor partida y la escarcha de una zona fría.
  HardCapture: new ServerToClient<[info: HardFinalInfo]>(FOLDER, 'HardCapture'),
  GhostRoute: new ServerToClient<[night: number, samples: number[]]>(FOLDER, 'GhostRoute'),
  GhostSetting: new ClientToServer<[off: boolean]>(FOLDER, 'GhostSetting'),
  Frost: new ServerToClient<[on: boolean]>(FOLDER, 'Frost'),

  // Diálogos y votos (undefined = cerrar)
  Dialogue: new ServerToClient<[dialogue: DialogueBox | undefined]>(FOLDER, 'Dialogue'),
  DialogueChoice: new ClientToServer<[npc: string, option: string]>(FOLDER, 'DialogueChoice'),
  Vote: new ServerToClient<[ballot: VoteBallot | undefined]>(FOLDER, 'Vote'),
  VoteCast: new ClientToServer<[voteId: string, option: string]>(FOLDER, 'VoteCast'),
  Letter: new ServerToClient(FOLDER, 'Letter'), // la carta de amor a Sol

  // Alcantarilla
  SewerState: new ServerToClient<[update: SewerUpdate]>(FOLDER, 'SewerState'),

  // Avisos
  Notify: new ServerToClient<[text: string]>(FOLDER, 'Notify'),
};
