// Ayudas que comparten los NPC (npcs/*): la carpeta workspace.Npcs, figuras con nombre y prompt
// de "Hablar", piezas sueltas y sonidos, y la escena en que el hijo de Sol y la Luna viene
// corriendo y se lleva a un NPC para el resto de la partida (el Cartero y la Oculista, al terminar
// su encargo).
//
// workspace.Npcs: cada NPC es un modelo con el nombre de su id de diálogo. client/DialogueUi lo
// busca ahí para el retrato y para cerrar la caja si te alejas: no cambies el nombre.
import { Players, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import * as LowPoly from 'common/shared/LowPoly';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as CreatureLook from 'game/shared/appearances/Creature';
import * as NpcFigure from 'game/shared/appearances/NpcFigure';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { NpcDialogues } from 'game/shared/story/NpcDialogues';
import { Dialogue } from './Dialogue';

const HALF_MAP = Config.MAP_SIZE / 2;

function makeFolder(): Folder {
  const folder = new Instance('Folder');
  folder.Name = 'Npcs';
  folder.Parent = Workspace;
  return folder;
}

export const npcFolder = makeFolder();

// Ids de los NPC que el hijo ya se llevó (vuelven con una partida nueva).
const takenNpcs = new Set<string>();

// Geometría ----------------------------------------------------------------------------------

export function flat(vector: Vector3): Vector3 {
  return new Vector3(vector.X, 0, vector.Z);
}

// Distancia ignorando la altura.
export function flatDist(a: Vector3, b: Vector3): number {
  return flat(a).sub(flat(b)).Magnitude;
}

export function ground(x: number, z: number): number {
  return TerrainGen.groundAt(x, z);
}

// De pie en `position` (en el suelo), mirando al centro del mapa (el refugio). Los puestos.
export function standingFacingRefuge(position: Vector3): CFrame {
  const feet = new Vector3(
    position.X,
    ground(position.X, position.Z),
    position.Z,
  );
  return CFrame.lookAt(feet, new Vector3(0, feet.Y, 0));
}

// La raíz del personaje, solo si está vivo.
export function getRoot(player: Player): BasePart | undefined {
  const character = player.Character;
  const humanoid = character?.FindFirstChildOfClass('Humanoid');
  const root = character?.FindFirstChild('HumanoidRootPart') as
    | BasePart
    | undefined;
  return humanoid && root && humanoid.Health > 0 ? root : undefined;
}

// Piezas, sonidos y figuras -------------------------------------------------------------------

// Una pieza anclada y sin colisión (los puestos, lo que lleva puesto un NPC).
export function part(
  parent: Instance,
  name: string,
  size: Vector3,
  cf: CFrame,
  color: Color3,
  material: Enum.Material = Enum.Material.SmoothPlastic,
  shape: Enum.PartType = Enum.PartType.Block,
): Part {
  return LowPoly.part({
    Name: name,
    Size: size,
    CFrame: cf,
    Color: color,
    Material: material,
    Shape: shape,
    CanQuery: true,
    Parent: parent,
  });
}

// Sonido 3D de un NPC o de la escena (`name` es un nombre de Sfx: "son.growl", "cry.sob"…), sin reproducir.
export function sound(
  parent: Instance,
  name: string,
  volume: number,
  looped: boolean,
  speed?: number,
  range = 80,
): Sound {
  return Sfx.make(name, parent, {
    volume,
    looped,
    speed,
    minDistance: 6,
    maxDistance: range,
  });
}

// Nombre flotando sobre la cabeza: letra del tema, del color de cada quien, con contorno de tinta.
export function nameTag(head: BasePart, text: string, color: Color3) {
  const gui = new Instance('BillboardGui');
  gui.Name = 'Tag';
  gui.Size = UDim2.fromOffset(170, 28);
  gui.StudsOffset = new Vector3(0, head.Size.Y / 2 + 1, 0);
  gui.MaxDistance = 45;
  gui.LightInfluence = 0;
  const label = new Instance('TextLabel');
  label.Size = UDim2.fromScale(1, 1);
  label.BackgroundTransparency = 1;
  label.Text = text;
  label.TextColor3 = color;
  label.TextStrokeColor3 = Colors.ink;
  label.TextStrokeTransparency = 0.15;
  label.TextScaled = true;
  label.FontFace = Fonts.title;
  label.Parent = gui;
  gui.Parent = head;
}

// Figura humanoide anclada en workspace.Npcs. `cf` = pies en el suelo. El cuerpo es de
// appearances/NpcFigure; respirar, caminar y mirar lo anima cada cliente según `style` (atributo Style).
export function figure(
  npcId: string,
  cf: CFrame,
  options: NpcFigure.NpcFigureOptions,
  style: string,
): NpcFigure.NpcFigure {
  const built = NpcFigure.create(npcId, cf, options);
  built.model.SetAttribute('Style', style);
  if (MapIcons.KINDS[npcId] !== undefined) {
    MapIcons.add(built.model, npcId); // el Cartero y la Oculista salen en el mapa
  }
  built.model.Parent = npcFolder;
  return built;
}

// Suelda accesorios (gorra, lentes, bigote) a un hueso para que se muevan con él.
export function wear(bone: BasePart, parts: BasePart[]) {
  for (const accessory of parts) {
    accessory.Anchored = false;
    accessory.Massless = true;
    accessory.CanCollide = false;
    const weld = new Instance('WeldConstraint');
    weld.Part0 = bone;
    weld.Part1 = accessory;
    weld.Parent = accessory;
  }
}

// El prompt de "Hablar" (E) en la PrimaryPart de `model`: abre el diálogo de `npcId` (Dialogue.define).
export function talkPrompt(model: Model, npcId: string): ProximityPrompt {
  const prompt = new Instance('ProximityPrompt');
  prompt.ActionText = NpcDialogues.talkPrompt;
  prompt.ObjectText = Dialogue.speakerOf(npcId) ?? '';
  prompt.KeyboardKeyCode = Enum.KeyCode.E;
  prompt.HoldDuration = 0;
  prompt.RequiresLineOfSight = false;
  prompt.MaxActivationDistance = 10;
  prompt.Parent = model.PrimaryPart;
  prompt.Triggered.Connect((player) => {
    if (model.Parent) {
      Dialogue.talk(player, npcId);
    }
  });
  return prompt;
}

// El hijo de Sol y la Luna -------------------------------------------------------------------

// Su modelo para una escena (appearances/Creature), en el mundo, sin colisión. Solo la raíz va
// anclada: el resto cuelga de sus huesos y así el cliente lo anima.
export function childModel(position: Vector3): Model {
  const child = CreatureLook.forCutscene(position);
  for (const descendant of child.GetDescendants()) {
    if (descendant.IsA('BasePart')) {
      descendant.Anchored = descendant === child.PrimaryPart;
      descendant.CanCollide = false;
    }
  }
  child.Parent = Workspace;
  return child;
}

// Acerca al hijo a `goal` (por el suelo) a tirones. Devuelve la distancia que le falta.
export function stepChild(
  child: Model,
  goal: Vector3,
  speed: number,
  dt: number,
): number {
  const position = child.GetPivot().Position;
  const heightOverGround = position.Y - ground(position.X, position.Z);
  const delta = flat(goal).sub(flat(position));
  const distance = delta.Magnitude;
  if (distance < 0.1) {
    return 0;
  }
  const step = flat(position).add(
    delta.Unit.mul(math.min(distance, speed * dt)),
  );
  const nextPosition = new Vector3(
    step.X,
    ground(step.X, step.Z) + math.max(heightOverGround, 0),
    step.Z,
  );
  const jerk = CFrame.Angles(
    math.rad(math.random(-12, 12)),
    math.rad(math.random(-8, 8)),
    math.rad(math.random(-15, 15)),
  );
  child.PivotTo(
    CFrame.lookAt(nextPosition, nextPosition.add(delta.Unit)).mul(jerk),
  );
  return distance - speed * dt;
}

export function isTaken(npcId: string): boolean {
  return takenNpcs.has(npcId);
}

// Partida nueva: los que se llevó vuelven (Npcs.start lo conecta a Run.restarted).
export function forgetTakenNpcs() {
  takenNpcs.clear();
}

// Lo que llevaba puesto cae al suelo, cerca de donde estaba.
function dropLeftover(leftover: BasePart[]) {
  for (const piece of leftover) {
    if (!piece.Parent) {
      continue;
    }
    for (const child of piece.GetChildren()) {
      if (child.IsA('WeldConstraint')) {
        child.Destroy();
      }
    }
    piece.Anchored = true;
    piece.Parent = Workspace;
    const position = piece.Position;
    piece.CFrame = new CFrame(
      position.X + math.random(-2, 2),
      ground(position.X, position.Z) + piece.Size.Y / 2,
      position.Z + math.random(-2, 2),
    ).mul(
      CFrame.Angles(
        math.rad(math.random(-30, 30)),
        math.random() * 6,
        math.rad(80),
      ),
    );
  }
}

// El hijo viene corriendo desde lejos, agarra al NPC (suelta `leftover`, lo que llevaba puesto)
// y se va con él fuera del mapa para siempre. Quien lo vea de cerca gana el logro "testigo".
// Espera hasta que termina la escena (unos 30 s como mucho).
export function takeNpc(
  npcId: string,
  model: Model,
  leftover: BasePart[],
  notice: string,
) {
  if (takenNpcs.has(npcId) || !model.Parent) {
    return;
  }
  takenNpcs.add(npcId);
  model.PrimaryPart?.FindFirstChildOfClass('ProximityPrompt')?.Destroy();
  Dialogue.closeFor(npcId);

  // Llega corriendo desde 120 studs, en una dirección al azar (dentro del mapa)
  const npcPosition = model.GetPivot().Position;
  const angle = math.random() * math.pi * 2;
  const away = npcPosition.add(
    new Vector3(math.cos(angle), 0, math.sin(angle)).mul(120),
  );
  const startX = math.clamp(away.X, -HALF_MAP + 10, HALF_MAP - 10);
  const startZ = math.clamp(away.Z, -HALF_MAP + 10, HALF_MAP - 10);
  const child = childModel(new Vector3(startX, ground(startX, startZ), startZ));
  sound(child.PrimaryPart!, 'son.growl', 1, true, undefined, 200).Play();
  let deadline = os.clock() + 12;
  while (stepChild(child, npcPosition, 48, 0.05) > 3 && os.clock() < deadline) {
    task.wait(0.05);
  }

  dropLeftover(leftover);
  if (model.PrimaryPart) {
    sound(model.PrimaryPart, 'son.scream', 1, true, undefined, 220).Play();
  }
  for (const player of Players.GetPlayers()) {
    const root = getRoot(player);
    if (root && flatDist(root.Position, npcPosition) <= 100) {
      Collection.award(player, 'testigo');
    }
  }
  Remotes.Notify.fireAll(notice);

  // Se lo lleva cargado hacia afuera del mapa, sacudiéndolo
  const outward =
    flat(npcPosition).Magnitude > 1
      ? flat(npcPosition).Unit
      : new Vector3(1, 0, 0);
  const exit = outward.mul(HALF_MAP + 220);
  const carried = new CFrame(0, 1.5, -1.5).mul(
    CFrame.Angles(0, 0, math.rad(90)),
  );
  deadline = os.clock() + 20;
  while (stepChild(child, exit, 42, 0.05) > 2 && os.clock() < deadline) {
    model.PivotTo(
      child
        .GetPivot()
        .mul(carried)
        .mul(CFrame.Angles(math.rad(math.random(-25, 25)), 0, 0)),
    );
    task.wait(0.05);
  }
  child.Destroy();
  model.Destroy();
}
