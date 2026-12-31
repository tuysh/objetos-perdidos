// Un Eco: el acompañante de un jugador (uno por jugador; lo crea y lo avisa creatures/Companion).
// Te sigue de día, trae objetos sueltos (R) y olfatea (F) (docs/diseno-loop.md, secciones 3 y 8).
// Incómodo a propósito: te mira cuando te detienes, aparece donde no debe, repite lo que haces.
//   Hueco: si miras la Luna muere para toda la partida y vuelve lejos, de frente, sin hablar.
//   Perdido ("Eco se pierde"): amanece lejos repitiendo lo que hiciste; encontrarlo lo devuelve y
//     su siguiente olfateo marca el objeto perdido (EVENT.EcoPerdido.markRange).
//   Deformidad: 5 etapas (16.3); cada etapa vista se guarda como cosmético ("eco_k") y la puesta se
//     ve aunque esta partida vaya en otra.
//   Al atardecer jala hacia el refugio; de noche espera "en el pasillo" (no está).
// Lo que dice está en story/EcoLines; el cuerpo, en appearances/Companion. Lo anima el cliente
// (atributo Rig = "eco"); aquí solo se mueve la raíz y se tuerce el cuello.
import { Collection } from 'common/server/Collection';
import * as Sfx from 'common/shared/Sfx';
import type { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { Digging } from 'game/server/economy/Digging';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as CompanionLook from 'game/shared/appearances/Companion';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EcoLines } from 'game/shared/story/EcoLines';
import { EventCopy } from 'game/shared/story/EventCopy';
import { writePlayer } from 'game/shared/WorldState';
import { addNameTag, SpeechBubble } from './EcoBillboards';

// R: va por un objeto suelto.
interface FetchActivity {
  kind: 'fetch';
  item: Model;
  giveUpAt: number;
}

// F: va a un spot oculto (o al objeto perdido) y se queda ahí un rato.
interface SniffActivity {
  kind: 'sniff';
  target: Vector3;
  lostItem: boolean;
  giveUpAt: number;
  stayUntil?: number; // desde que llegó
}

interface BarkActivity {
  kind: 'bark';
  target: Vector3;
  giveUpAt: number;
  onLanded?: () => void;
}

// Lo que está haciendo (de día; de noche no hay Eco, salvo en modo difícil).
type EcoActivity =
  | {
      kind: 'follow';
    }
  | FetchActivity
  | SniffActivity
  | BarkActivity
  | {
      kind: 'home';
    } // atardecer: jala hacia el refugio
  | {
      kind: 'leaving';
    }; // anocheció: se va

interface EcoParts {
  model: Model;
  root: BasePart;
  neck: Motor6D;
  neckBase: CFrame; // C0 del cuello ya deformado: los tirones vuelven aquí
  humanoid?: Humanoid; // el Eco hueco no tiene: está anclado
  speech: SpeechBubble;
}

const MAP_EDGE = Config.MAP_SIZE / 2 - 8;
const BY_THE_REFUGE = Config.REFUGE_CENTER.add(new Vector3(4, 0, 10)); // espera aquí al atardecer o si el dueño no está en el mapa
const WALK_SPEED = 18;
const FOLLOW: EcoActivity = { kind: 'follow' };

function outsideMap(position: Vector3): boolean {
  return math.max(math.abs(position.X), math.abs(position.Z)) > Config.MAP_SIZE / 2 + 50;
}

function flatDistance(a: Vector3, b: Vector3): number {
  return new Vector3(a.X - b.X, 0, a.Z - b.Z).Magnitude;
}

function randomDirection(): Vector3 {
  const angle = math.random() * math.pi * 2;
  return new Vector3(math.cos(angle), 0, math.sin(angle));
}

function clampToMap(position: Vector3): Vector3 {
  return new Vector3(
    math.clamp(position.X, -MAP_EDGE, MAP_EDGE),
    0,
    math.clamp(position.Z, -MAP_EDGE, MAP_EDGE),
  );
}

function pick<T>(list: readonly T[]): T {
  return list[math.random(0, list.size() - 1)];
}

// "Cavaste. Cavaste. Cavaste."
function repeated(action: string): string {
  return `${action}. ${action}. ${action}.`;
}

// La raíz del dueño, si está vivo.
function ownerRoot(player: Player): BasePart | undefined {
  const character = player.Character;
  const humanoid = character?.FindFirstChildOfClass('Humanoid');
  const root = character?.FindFirstChild('HumanoidRootPart');
  return humanoid && humanoid.Health > 0 && root?.IsA('BasePart') ? root : undefined;
}

// De pie sobre el suelo en `position` (fuera del mapa, a la altura dada: salas secretas).
function standCFrame(position: Vector3): CFrame {
  if (outsideMap(position)) {
    return new CFrame(position);
  }
  const ground = TerrainGen.groundAt(position.X, position.Z);
  return new CFrame(position.X, ground + CompanionLook.HIP + CompanionLook.BODY.Y / 2, position.Z);
}

// En `position`, mirando (en horizontal) hacia `target`.
function facing(position: Vector3, target: Vector3): CFrame {
  const level = new Vector3(target.X, position.Y, target.Z);
  if (level.sub(position).Magnitude < 0.5) {
    return new CFrame(position);
  }
  return CFrame.lookAt(position, level);
}

export class Eco {
  lastAction?: string; // lo último que hizo el dueño (Eco lo repite)
  private deformStage = 0; // 0..5 en esta partida
  private dead = false; // miró la Luna: hueco hasta el final de la partida
  private lost = false;
  private markNext = false; // tras encontrarlo: el siguiente F marca un objeto perdido
  private activity: EcoActivity = FOLLOW;
  private parts?: EcoParts;
  private lastFetch = -math.huge;
  private lastSniff = -math.huge;
  private nextTalk = 0;
  private nextOdd = 0;
  private nextRelocate = 0; // el Eco hueco cambia de sitio
  private hold?: {
    until: number;
    kind: 'front' | 'far';
  }; // quieto mirándote tras una rareza
  private lastMoved = 0; // cuándo se movió el dueño por última vez
  private lastOwnerPosition?: Vector3;
  private staring = false;
  private promptFetch?: ProximityPrompt;

  constructor(
    readonly player: Player,
    private readonly sniffed: Signal<[player: Player]>,
  ) {}

  isDead(): boolean {
    return this.dead;
  }

  hasBody(): boolean {
    return this.parts !== undefined;
  }

  canBark(): boolean {
    return !this.dead && !this.lost && this.parts?.humanoid !== undefined;
  }

  // Lo pone junto al dueño (o donde le toque, si está hueco o perdido).
  spawn() {
    const owner = ownerRoot(this.player);
    if (Run.hasMod('SinEco') || !owner) {
      return;
    }
    if (DayNight.getPhase() !== 'Day' && !Run.rules().ecoAtNight) {
      return;
    }
    if (this.lost) {
      if (!this.parts) {
        this.placeLost();
      }
      return;
    }
    const ownerAway = outsideMap(owner.Position);
    const at = standCFrame(ownerAway ? BY_THE_REFUGE : owner.CFrame.mul(new CFrame(3, 0, 3)).Position);
    const parts = this.parts ?? this.build(at);
    if (this.dead) {
      this.relocateHollow(parts, ownerAway ? BY_THE_REFUGE : owner.Position);
    } else {
      parts.model.PivotTo(at);
      this.hold = undefined;
    }
  }

  removeBody(delaySeconds = 0) {
    const parts = this.parts;
    this.parts = undefined;
    if (Run.isHard()) writePlayer(this.player, 'EcoReady', false);
    this.promptFetch = undefined;
    if (parts) {
      task.delay(delaySeconds, () => parts.model.Destroy());
    }
  }

  // Lo del día ------------------------------------------------------------------------------

  onDayStarted(day: number) {
    if (this.activity.kind === 'home') {
      this.activity = FOLLOW; // un día sin noche
    }
    if (this.promptFetch) {
      this.promptFetch.Enabled = true;
    }
    this.spawn();
    if (day === 2 && !this.dead && !this.lost) {
      task.delay(4, () => {
        if (this.parts && !this.dead) {
          this.say(EcoLines.dayTwoNote);
        }
      });
    }
  }

  onDusk() {
    if (this.parts && !this.dead && !this.lost && this.activity.kind === 'follow') {
      this.activity = { kind: 'home' };
      this.nextTalk = 0;
    }
  }

  onNight() {
    if (!this.parts) {
      return;
    }
    if (Run.rules().ecoAtNight) {
      // En modo difícil Eco se queda de noche; se apaga el prompt Traer para no chocar con el ladrido
      if (this.promptFetch) {
        this.promptFetch.Enabled = false;
      }
      return;
    }
    this.activity = { kind: 'leaving' };
    if (!this.dead && !this.lost) {
      this.say(EcoLines.nightLeave);
    }
    this.removeBody(3);
  }

  // Mirar la Luna acaba con Eco para toda la partida.
  stareAtMoon() {
    if (this.dead || DayNight.getPhase() !== 'Night' || DayNight.getDay() < Config.MOON_FROM_DAY) {
      return;
    }
    this.dead = true;
    this.removeBody();
    Collection.award(this.player, 'eco_hueco');
    Remotes.Notify.fireClient(this.player, EcoLines.moonBroken);
  }

  // Sube una etapa de deformidad y lo reconstruye donde esté.
  deform() {
    this.deformStage = math.min(this.deformStage + 1, EcoLines.deform.size());
    const parts = this.parts;
    if (!parts || this.lost) {
      return;
    }
    const at = parts.root.CFrame;
    this.removeBody();
    this.build(at);
    this.say(EcoLines.deform[this.deformStage - 1][0], 8);
  }

  lose() {
    if (this.dead) {
      return;
    }
    this.lost = true;
    if (Run.isHard()) writePlayer(this.player, 'EcoReady', false);
    if (DayNight.getPhase() === 'Day') {
      this.placeLost();
    }
  }

  found() {
    if (!this.lost) {
      return;
    }
    this.lost = false;
    this.markNext = true;
    const at = this.parts?.model.GetPivot();
    this.removeBody();
    if (at) {
      this.build(at);
    }
    this.say(EcoLines.found, 6);
    Run.fragment('eco_repite');
    Remotes.Notify.fireClient(this.player, EventCopy.lines.ecoFound);
  }

  // Terminó "Eco se pierde" sin que nadie lo encontrara: vuelve solo.
  comeBack() {
    if (!this.lost) {
      return;
    }
    this.lost = false;
    if (this.parts) {
      // todavía es de día (normalmente ya se fue al anochecer): el hueco perdido vuelve a ser Eco
      this.removeBody();
      this.spawn();
    }
  }

  // Mesa para tres: el objeto lo da Companion; Eco solo lo anuncia.
  announceGift() {
    if (this.parts && !this.dead) {
      this.say(EcoLines.bring, 6);
    }
  }

  // Cada tick ------------------------------------------------------------------------------

  update(chatty: boolean) {
    const parts = this.parts;
    const owner = ownerRoot(this.player);
    if (!parts || !owner || this.activity.kind === 'leaving') {
      return;
    }
    const now = os.clock();
    const position = parts.root.Position;
    const ownerPosition = owner.Position;
    if (!this.lastOwnerPosition || ownerPosition.sub(this.lastOwnerPosition).Magnitude > 0.5) {
      this.lastOwnerPosition = ownerPosition;
      this.lastMoved = now;
    }
    if (this.lost) {
      this.updateLost(parts, owner, now);
      return;
    }
    this.headTic(parts);
    const humanoid = parts.humanoid;
    if (outsideMap(ownerPosition)) {
      humanoid?.MoveTo(position);
      return;
    }
    if (this.dead || !humanoid) {
      this.updateHollow(parts, owner, now);
      return;
    }

    const activity = this.activity;
    if (activity.kind === 'bark' && this.keepBarking(activity, humanoid, position, now)) {
      return;
    }
    if (activity.kind === 'fetch' && this.keepFetching(activity, humanoid, position, now)) {
      return;
    }
    if (activity.kind === 'sniff' && this.keepSniffing(activity, humanoid, position, ownerPosition, now)) {
      return;
    }
    if (activity.kind === 'home') {
      this.pullHome(parts, humanoid, ownerPosition, now);
      return;
    }
    if (this.hold) {
      if (now < this.hold.until) {
        humanoid.MoveTo(position);
        parts.root.CFrame = facing(position, ownerPosition);
        return;
      }
      const kind = this.hold.kind;
      this.hold = undefined;
      if (kind === 'far') {
        // se quedó lejos... y de pronto está al lado
        parts.model.PivotTo(
          facing(standCFrame(owner.CFrame.mul(new CFrame(1.5, 0, 1.5)).Position).Position, ownerPosition),
        );
        this.say(`${this.player.DisplayName}.`);
        return;
      }
    }
    this.follow(parts, humanoid, owner, now);
    if (now > this.nextOdd && !parts.speech.isBusy()) {
      this.oddEvent(parts, owner, now);
    }
    if (now > this.nextTalk && !parts.speech.isBusy()) {
      this.nextTalk = now + (chatty ? math.random(8, 14) : math.random(18, 35));
      this.talk();
    }
  }

  private follow(parts: EcoParts, humanoid: Humanoid, owner: BasePart, now: number) {
    const position = parts.root.Position;
    const stareAfter = Run.isTruth() ? 2 : 4; // con Verdad alta te mira más tiempo (señal indirecta)
    if (owner.Position.sub(position).Magnitude > 70) {
      parts.model.PivotTo(standCFrame(owner.CFrame.mul(new CFrame(3, 0, 3)).Position));
    } else if (now - this.lastMoved > stareAfter) {
      // te detuviste: se detiene y te mira
      humanoid.MoveTo(position);
      parts.root.CFrame = facing(position, owner.Position);
      if (!this.staring) {
        this.staring = true;
        if (math.random() < 0.35 && !parts.speech.isBusy()) {
          this.say(Run.isTruth() && math.random() < 0.3 ? EcoLines.truthStare : pick(EcoLines.stare));
        }
      }
    } else {
      this.staring = false;
      humanoid.MoveTo(owner.CFrame.mul(new CFrame(0, 0, 4)).Position);
    }
  }

  // true mientras siga yendo por el objeto.
  private keepFetching(fetch: FetchActivity, humanoid: Humanoid, position: Vector3, now: number): boolean {
    const itemPosition = fetch.item.Parent ? fetch.item.PrimaryPart?.Position : undefined;
    if (!itemPosition || now > fetch.giveUpAt) {
      this.activity = FOLLOW;
      return false;
    }
    if (flatDistance(itemPosition, position) < 4) {
      if (Digging.pickLoose(this.player, fetch.item)) {
        this.say(EcoLines.fetchBack);
      }
      this.activity = FOLLOW;
      return false;
    }
    humanoid.MoveTo(itemPosition);
    return true;
  }

  // true mientras siga olfateando. Mover el modelo es la pista: la posición nunca viaja por remotes.
  private keepSniffing(
    sniff: SniffActivity,
    humanoid: Humanoid,
    position: Vector3,
    ownerPosition: Vector3,
    now: number,
  ): boolean {
    if (sniff.stayUntil === undefined && flatDistance(sniff.target, position) < 4) {
      sniff.stayUntil = now + (sniff.lostItem ? 25 : 10);
      this.say(sniff.lostItem ? EcoLines.sniffLost : EcoLines.sniffFound);
    }
    const ownerArrived = ownerPosition.sub(position).Magnitude < 6;
    const done =
      (sniff.stayUntil !== undefined && (now > sniff.stayUntil || ownerArrived)) || now > sniff.giveUpAt;
    if (done) {
      this.activity = FOLLOW;
      return false;
    }
    humanoid.MoveTo(sniff.target);
    return true;
  }

  private pullHome(parts: EcoParts, humanoid: Humanoid, ownerPosition: Vector3, now: number) {
    const position = parts.root.Position;
    if (flatDistance(position, BY_THE_REFUGE) > 6) {
      humanoid.MoveTo(BY_THE_REFUGE);
    } else {
      humanoid.MoveTo(position);
      parts.root.CFrame = facing(position, ownerPosition);
    }
    if (now > this.nextTalk && !parts.speech.isBusy()) {
      this.nextTalk = now + math.random(8, 14);
      this.say(pick(EcoLines.dusk));
    }
  }

  // Eco hueco: lejos, siempre de frente al dueño, nunca se acerca.
  private updateHollow(parts: EcoParts, owner: BasePart, now: number) {
    const position = parts.root.Position;
    const distance = flatDistance(owner.Position, position);
    if (now > this.nextRelocate || distance < 45 || distance > 110) {
      this.relocateHollow(parts, owner.Position);
    } else {
      parts.model.PivotTo(facing(position, owner.Position));
    }
    if (now > this.nextTalk && !parts.speech.isBusy()) {
      this.nextTalk = now + math.random(15, 30);
      this.say(math.random() < 0.5 ? '...' : this.player.DisplayName);
    }
  }

  private relocateHollow(parts: EcoParts, ownerPosition: Vector3) {
    const spot = clampToMap(ownerPosition.add(randomDirection().mul(math.random(60, 90))));
    parts.model.PivotTo(facing(standCFrame(spot).Position, ownerPosition));
    this.nextRelocate = os.clock() + math.random(17, 23);
  }

  // Eco perdido: lejos, quieto, repitiendo lo que hiciste. Acercarse lo encuentra.
  private updateLost(parts: EcoParts, owner: BasePart, now: number) {
    const position = parts.root.Position;
    if (flatDistance(owner.Position, position) < 8) {
      this.found();
      return;
    }
    parts.model.PivotTo(facing(position, owner.Position));
    if (now > this.nextTalk && !parts.speech.isBusy()) {
      this.nextTalk = now + math.random(6, 10);
      this.say(this.lastAction !== undefined ? repeated(this.lastAction) : pick(EcoLines.lost), 6);
    }
  }

  private placeLost() {
    const spot = randomDirection().mul(math.random(140, 260));
    this.removeBody();
    this.build(standCFrame(spot));
  }

  // Rarezas ocasionales: cabeza torcida, aparece delante, o se queda lejos y de pronto está al lado.
  private oddEvent(parts: EcoParts, owner: BasePart, now: number) {
    this.nextOdd = now + math.random(25, 60);
    const roll = math.random();
    if (roll < 0.4) {
      this.twistHead(parts);
    } else if (roll < 0.6) {
      const inFront = standCFrame(owner.CFrame.mul(new CFrame(0, 0, -5)).Position).Position;
      parts.model.PivotTo(facing(inFront, owner.Position));
      this.hold = { until: now + 3.5, kind: 'front' };
    } else if (roll < 0.8) {
      const far = clampToMap(owner.Position.add(randomDirection().mul(math.random(45, 65))));
      parts.model.PivotTo(facing(standCFrame(far).Position, owner.Position));
      this.hold = {
        until: now + math.random(4, 7),
        kind: 'far',
      };
    }
  }

  // La cabeza gira a un ángulo imposible un momento.
  private twistHead(parts: EcoParts) {
    const side = math.random(1, 2) === 1 ? 1 : -1;
    parts.neck.C0 = parts.neckBase.mul(
      CFrame.Angles(math.rad(math.random(-30, 30)), 0, math.rad(math.random(70, 140)) * side),
    );
    task.delay(1.2, () => {
      parts.neck.C0 = parts.neckBase;
    });
  }

  // Tics: pequeñas sacudidas de la cabeza, más seguido cuanto más deforme.
  private headTic(parts: EcoParts) {
    const stage = this.shownDeformStage();
    if (stage <= 0 || math.random() >= 0.12 * stage) {
      return;
    }
    const jolt = CFrame.Angles(
      math.rad(math.random(-12, 12)),
      math.rad(math.random(-20, 20)),
      math.rad(math.random(-15, 15)),
    );
    parts.neck.C0 = parts.neckBase.mul(jolt);
    task.delay(0.15, () => {
      parts.neck.C0 = parts.neckBase;
    });
  }

  // Hablar ---------------------------------------------------------------------------------

  // %n = el nombre del dueño (formato de story/EcoLines).
  private say(text: string, busySeconds?: number) {
    this.parts?.speech.say(this.withName(text), busySeconds);
  }

  private withName(text: string): string {
    return text.gsub('%%n', () => this.player.DisplayName)[0];
  }

  private talk() {
    const roll = math.random();
    const stage = this.shownDeformStage();
    let text: string;
    if (this.lastAction !== undefined && roll < 0.25) {
      text = repeated(this.lastAction);
      this.lastAction = undefined;
    } else if (stage > 0 && roll < 0.4) {
      text = pick(EcoLines.deform[math.random(0, stage - 1)]);
    } else if (DayNight.getDay() >= Config.MOON_FROM_DAY && roll < 0.55) {
      text = pick(EcoLines.moon);
    } else {
      text = pick(EcoLines.ambient);
    }
    const [first, second] = text.match('^(.-)|(.+)$');
    if (typeIs(first, 'string') && typeIs(second, 'string')) {
      this.parts?.speech.sayInTwoParts(this.withName(first), this.withName(second));
    } else {
      this.say(text);
    }
  }

  // Etapa que se ve: la de esta partida o, si es mayor, la puesta como cosmético.
  private shownDeformStage(): number {
    const skin = Collection.equipped(this.player, 'eco');
    const skinStage = skin !== undefined ? (tonumber(skin.match('^eco_(%d)$')[0]) ?? 0) : 0;
    return math.max(this.deformStage, skinStage);
  }

  // R y F ----------------------------------------------------------------------------------

  // R: trae el objeto suelto más cercano.
  private fetch() {
    const owner = ownerRoot(this.player);
    if (
      DayNight.getPhase() !== 'Day' ||
      this.dead ||
      this.lost ||
      !this.parts ||
      !owner ||
      this.activity.kind !== 'follow'
    ) {
      return;
    }
    const rest = Config.COMPANION_FETCH_COOLDOWN - (os.clock() - this.lastFetch);
    if (rest > 0) {
      Remotes.Notify.fireClient(this.player, EcoLines.fetchRest(math.ceil(rest)));
      return;
    }
    const item = Digging.nearestLoose(owner.Position, Config.COMPANION_FETCH_RANGE);
    if (!item) {
      this.say(EcoLines.fetchNone);
      return;
    }
    this.lastFetch = os.clock();
    this.activity = {
      kind: 'fetch',
      item,
      giveUpAt: os.clock() + 30,
    };
    this.say(pick(EcoLines.send), 6);
  }

  // F: olfatea un spot oculto. Con nivel alto (o tras encontrarlo perdido) va al objeto perdido.
  private sniff() {
    const owner = ownerRoot(this.player);
    const parts = this.parts;
    if (this.dead || this.lost || !parts || !owner || this.activity.kind !== 'follow') {
      return;
    }
    const level = PlayerData.level(this.player, 'Companion');
    const rest = Config.SNIFF_COOLDOWN[level] - (os.clock() - this.lastSniff);
    if (rest > 0) {
      Remotes.Notify.fireClient(this.player, EcoLines.sniffRest(math.ceil(rest)));
      return;
    }
    this.lastSniff = os.clock();
    this.sniffed.fire(this.player);
    const range = Config.SNIFF_RANGE[level];
    const lostSpot = Digging.lostSpot();
    const marksLost = level >= Config.SNIFF_MARKS_LOST_LEVEL || this.markNext;
    const lostRange = this.markNext ? math.max(range, Config.EVENT.EcoPerdido.markRange) : range;
    if (marksLost && lostSpot && flatDistance(lostSpot, owner.Position) <= lostRange) {
      this.markNext = false;
      this.activity = {
        kind: 'sniff',
        target: lostSpot,
        lostItem: true,
        giveUpAt: os.clock() + 60,
      };
    } else {
      const spot = Digging.nearestCommon(owner.Position, range);
      if (!spot) {
        this.say(EcoLines.sniffEmpty);
        return;
      }
      this.activity = {
        kind: 'sniff',
        target: spot,
        lostItem: false,
        giveUpAt: os.clock() + 40,
      };
    }
    this.say(EcoLines.sniffStart);
    Sfx.at(parts.root, 'eco.sniff', { volume: 0.8, maxDistance: 40 });
  }

  commandBark(target: Vector3, onBark?: () => void) {
    if (!this.parts || !this.canBark()) {
      return;
    }
    const humanoid = this.parts.humanoid;
    if (humanoid) {
      humanoid.WalkSpeed = 18;
    }
    this.activity = {
      kind: 'bark',
      target,
      giveUpAt: os.clock() + 3,
      onLanded: onBark,
    };
  }

  private keepBarking(activity: BarkActivity, humanoid: Humanoid, position: Vector3, now: number): boolean {
    const parts = this.parts;
    if (!parts) {
      return false;
    }
    humanoid.WalkSpeed = 18;
    humanoid.MoveTo(activity.target);
    const dist = position.sub(activity.target).Magnitude;
    if (dist <= 4 || now >= activity.giveUpAt) {
      Sfx.at(parts.root, 'eco.sniff');
      if (activity.onLanded) {
        activity.onLanded();
      }
      humanoid.WalkSpeed = WALK_SPEED;
      this.activity = FOLLOW;
      return false;
    }
    return true;
  }

  // Armar el cuerpo ------------------------------------------------------------------------

  private build(at: CFrame): EcoParts {
    const hollow = this.dead || this.lost;
    const stage = this.shownDeformStage();
    const body = CompanionLook.assemble(`Eco_${this.player.Name}`, at, hollow, stage);
    if (stage > 0) {
      Collection.giveSkin(this.player, `eco_${stage}`);
    }

    if (Run.isHard() && !hollow) {
      const collarLight = new Instance('PointLight');
      collarLight.Name = 'CollarLight';
      collarLight.Color = Color3.fromRGB(255, 230, 180);
      collarLight.Range = 12;
      collarLight.Brightness = 1;
      collarLight.Parent = body.neck;
    }

    let humanoid: Humanoid | undefined;
    if (!hollow) {
      humanoid = new Instance('Humanoid');
      humanoid.RigType = Enum.HumanoidRigType.R15;
      humanoid.HipHeight = CompanionLook.HIP;
      humanoid.WalkSpeed = WALK_SPEED;
      humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
      humanoid.Parent = body.model;
      addNameTag(body.head, EcoLines.nameTag);
      this.promptFetch = this.addPrompt(body.root, EcoLines.promptSend, Enum.KeyCode.R, () => this.fetch());
      if (DayNight.getPhase() === 'Night' && Run.rules().ecoAtNight) {
        this.promptFetch.Enabled = false;
      }
      this.addPrompt(body.root, EcoLines.promptSniff, Enum.KeyCode.F, () => this.sniff());
      body.root.SetNetworkOwner(undefined);
    }
    // el hueco se oye de más lejos (el perdido, desde muy lejos)
    let speechDistance = 80;
    if (hollow) {
      speechDistance = this.lost ? 400 : 150;
    }
    const parts: EcoParts = {
      model: body.model,
      root: body.root,
      neck: body.neck,
      neckBase: body.neckBase,
      humanoid,
      speech: new SpeechBubble(body.head, speechDistance),
    };
    this.parts = parts;
    if (Run.isHard()) writePlayer(this.player, 'EcoReady', this.canBark());
    this.activity = FOLLOW;
    this.hold = undefined;
    this.staring = false;
    this.nextTalk = os.clock() + math.random(15, 30);
    this.nextOdd = os.clock() + math.random(25, 60);
    return parts;
  }

  private addPrompt(
    parent: BasePart,
    action: string,
    key: Enum.KeyCode,
    onTriggered: () => void,
  ): ProximityPrompt {
    const prompt = new Instance('ProximityPrompt');
    prompt.ActionText = action;
    prompt.ObjectText = EcoLines.nameTag;
    prompt.KeyboardKeyCode = key;
    prompt.HoldDuration = 0;
    prompt.MaxActivationDistance = 10;
    prompt.RequiresLineOfSight = false;
    // dos prompts en la misma parte se dibujan uno encima del otro: apilarlos
    prompt.UIOffset = new Vector2(0, parent.FindFirstChildOfClass('ProximityPrompt') ? 80 : 0);
    prompt.Parent = parent;
    prompt.Triggered.Connect((who) => {
      if (who === this.player) {
        onTriggered();
      }
    });
    return prompt;
  }
}
