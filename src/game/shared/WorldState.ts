// Estado que el servidor publica en atributos (Roblox los replica solo a los clientes): en
// workspace lo de la partida, en cada Player lo suyo y en su personaje un par de pistas.
// Aquí está la lista completa con su tipo. El servidor escribe con writeWorld/writePlayer y el
// cliente lee con readWorld/readPlayer y escucha con onWorldChanged/onPlayerChanged.
// Los nombres son los mismos que en Luau: no los cambies sin cambiar a todos los que los usan.
// Las etiquetas propias de un modelo (Rig, MapIcon, ItemTier, Loose…) viven en el módulo que las pone.
import { Workspace } from '@rbxts/services';
import type { Destination } from 'common/shared/GameMode';

export type DayPhase = 'Day' | 'Night';
export type RefugePartState = 'owned' | 'broken' | 'stolen' | 'cracked';
export type MoonPhase = 'creciente' | 'llena' | 'roja' | 'nueva';

// Quién lo vigila mientras está muerto: "night" vuelve al amanecer, "out" ya no vuelve.
export type SpectateMode = 'night' | 'out';
export type OculistaQuest = 'active' | 'hasitem' | 'done';
// Lo último que le hizo daño (Death decide con esto la causa de muerte).
export type HitCause = 'Criatura' | 'Mina' | 'Luz' | 'Agua';
// Modo difícil: cómo se mueve (sin valor = de pie, caminando).
export type Posture = 'stand' | 'crouch' | 'run';

// En workspace: lo de todos.
export interface WorldAttributes {
  StudioInicio: string; // Punto de partida opcional de Cinco minutos más en Studio.
  StudioMode: string; // solo Studio: atributo que el desarrollador pone a mano para elegir el recorrido
  Mode: Destination; // main.server: recorrido (fijo por servidor; sin valor hasta que se sabe)
  HardPhase: number; // Run: fase del modo difícil (1 = caza de objetos, 2 = supervivencia; solo en duro)
  HardMods: string; // Run: JSON con los ids de los modificadores activos
  LampState: 'stable' | 'failing' | 'dead'; // Lamp: estado de la lámpara en la noche del modo difícil
  BreathRange: number; // HardServer: a cuántos studs empieza a oírse la respiración del hijo (sin valor = el del modo normal)
  Phase: DayPhase; // DayNight: fase actual
  DayNumber: number; // DayNight: día (y noche) en curso, desde 1
  PhaseEnds: number; // DayNight: hora del servidor (GetServerTimeNow) en que acaba la fase
  Dusk: boolean; // DayNight: es el atardecer (el final del día)
  RedMoon: boolean; // Nights / Endings: esta noche hay Luna roja
  NightConds: string; // Nights: JSON con los ids de las condiciones de la noche, p. ej. ["Roja","Ciega"]
  NightModText: string; // Nights: esas condiciones en texto para el HUD ("" si no hay)
  DayEvent: string; // Run: id de la carta del día (sin valor si no hay)
  Delivered: number; // Run: objetos perdidos entregados a Sol
  DeliveredIds: string; // Run: JSON con los ids entregados, en orden
  Pot: number; // Run: dinero en el bote del refugio
  Lights: boolean; // World: el refugio tiene las luces encendidas
  Fog: boolean; // Escalation: niebla activa en la noche del modo difícil
  FalseDawn: boolean; // Escalation: falso amanecer en curso
  GroundSeed: number; // TerrainGen: semilla del terreno (el cliente decora con ella)
  HouseHill: Vector3; // TerrainGen: cima de la colina de la casa lejana
  Silence?: boolean; // SilencioTotal: silencia el audio ambiente
  RedSky?: boolean; // CieloRojo: cielo rojo y mapa completo visible
  FaseLuna: MoonPhase; // Solo cliente (no se replica): Moon le dice a LunaConOjos qué luna dibujar
  [part: `Part_${string}`]: RefugePartState; // World: estado de cada parte del refugio (sin valor = no la tienen)
}

// En cada Player: lo suyo.
export interface PlayerAttributes {
  // PlayerData.sync, cada vez que cambia su perfil
  Money: number;
  BagCount: number;
  BagCap: number;
  BagValue: number; // lo que vale hoy la bolsa
  Carried: string; // JSON con los ids de los objetos perdidos que lleva encima
  Grietas: number;
  GrietasMax: number;
  Streak: number; // noches seguidas sin morir
  // Modo difícil (hard/Presence): sin valor en el modo normal
  EcoReady: boolean; // Eco tiene cuerpo y puede acudir al ladrido
  LampOn: boolean; // la lámpara está encendida (sin valor = encendida)
  LampBlackout: boolean; // Lamp: la lámpara está apagada por fallo/muerte
  CandlesBoughtToday: number; // Shop: velas compradas hoy (tope 3 en noches >= 18)
  SpiralDay: number; // Death: día en que vende con bono tras 2 noches muriendo
  Frozen: boolean; // está quieto a la fuerza (vendas, capturas): sin velocidad ni salto
  HiddenIn: string; // id del escondite en el que está
  HighOn: string; // id del lugar alto donde está subido
  [item: `Item_${string}`]: number; // consumibles que tiene (Item_Vela, Item_Venda)
  [upgrade: `Up_${string}`]: number; // nivel comprado de cada mejora
  [upgrade: `Lv_${string}`]: number; // nivel que cuenta (agrietada = uno menos)
  [upgrade: `Cracked_${string}`]: boolean; // esa mejora está agrietada
  // Otros sistemas del servidor
  CarryPart: string; // World: id de la parte robada que lleva de vuelta al refugio
  CarryBundle: number; // Death: UserId del dueño del bulto que carga
  Spectating: SpectateMode; // Death: está muerto mirando a los demás
  Burning: boolean; // Events/DiaSinFin: le está dando el sol
  InVision: boolean; // Nights: está en la visión de la Luna roja (la criatura lo ignora)
  OjoLuna: boolean; // Npcs/Oculista: tiene el Ojo de la Luna (destellos dobles)
  Estampilla: boolean; // Liminal (Pasillo): tiene la estampilla para el Cartero
  QuestOculista: OculistaQuest; // Npcs/Oculista: en qué va su encargo
  // Solo cliente, en el jugador local (no se replica): estática que pinta el VHS, 0..1
  Static: number; // SewerFx
  StaticCreature: number; // CreatureFx
}

// En el personaje (Model) de cada jugador.
export interface CharacterAttributes {
  LastHit: HitCause; // quien hace daño (Mines, Creature, Npcs/Nest, DiaSinFin, Piscina) -> Death
  DigAt: number; // Digging: hora del servidor del último golpe de pala -> la animación de cavar
  Tint: Color3; // common/server/Avatar: color de su pijama -> su punto en el mapa
  Posture: Posture; // hard/Presence: de pie, agachado o corriendo -> velocidad y animación (se borra al reaparecer)
}

export function readWorld<K extends keyof WorldAttributes>(key: K): WorldAttributes[K] | undefined {
  return Workspace.GetAttribute(key) as WorldAttributes[K] | undefined;
}

// undefined borra el atributo.
export function writeWorld<K extends keyof WorldAttributes>(key: K, value: WorldAttributes[K] | undefined) {
  Workspace.SetAttribute(key, value);
}

// Llama a `callback` con el valor nuevo cada vez que cambia.
export function onWorldChanged<K extends keyof WorldAttributes>(
  key: K,
  callback: (value: WorldAttributes[K] | undefined) => void,
): RBXScriptConnection {
  return Workspace.GetAttributeChangedSignal(key).Connect(() => callback(readWorld(key)));
}

export function readPlayer<K extends keyof PlayerAttributes>(
  player: Player,
  key: K,
): PlayerAttributes[K] | undefined {
  return player.GetAttribute(key) as PlayerAttributes[K] | undefined;
}

export function writePlayer<K extends keyof PlayerAttributes>(
  player: Player,
  key: K,
  value: PlayerAttributes[K] | undefined,
) {
  player.SetAttribute(key, value);
}

export function onPlayerChanged<K extends keyof PlayerAttributes>(
  player: Player,
  key: K,
  callback: (value: PlayerAttributes[K] | undefined) => void,
): RBXScriptConnection {
  return player.GetAttributeChangedSignal(key).Connect(() => callback(readPlayer(player, key)));
}

export function readCharacter<K extends keyof CharacterAttributes>(
  character: Model,
  key: K,
): CharacterAttributes[K] | undefined {
  return character.GetAttribute(key) as CharacterAttributes[K] | undefined;
}

export function writeCharacter<K extends keyof CharacterAttributes>(
  character: Model,
  key: K,
  value: CharacterAttributes[K] | undefined,
) {
  character.SetAttribute(key, value);
}
