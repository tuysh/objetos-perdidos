// El soñador (docs/direccion-arte.md, secciones 4 y 9): el personaje de todos los jugadores en los
// dos places, en vez del avatar de Roblox. Chibi low-poly en pijama con pantuflas de conejo. El
// color del pijama, la piel, el pelo y el peinado salen del UserId: cada quien se ve siempre igual
// y distinto de los demás.
//
// Es un rig R15 de verdad (mismas partes, articulaciones y RigAttachments): las herramientas, los
// gorros cosméticos y el Animator funcionan como con un avatar normal. Las partes con nombre de R15
// son huesos invisibles (avatar/DreamerSkeleton.ts); lo que se ve va soldado encima
// (avatar/DreamerLook.ts). Aquí se arma, se pinta según el UserId y se pone como StarterCharacter.
// AVATAR_ENABLED = false vuelve al avatar de Roblox (el Animator también lo anima).
import { Players, StarterPlayer } from '@rbxts/services';
import { dressDreamer, FIXED_COLORS } from './avatar/DreamerLook';
import { buildSkeleton, HIP_HEIGHT } from './avatar/DreamerSkeleton';

const AVATAR_ENABLED = true;

const SKINS = [
  Color3.fromRGB(255, 226, 202),
  Color3.fromRGB(244, 198, 166),
  Color3.fromRGB(214, 160, 122),
  Color3.fromRGB(170, 116, 84),
  Color3.fromRGB(124, 84, 62),
  Color3.fromRGB(255, 214, 220),
];
const PAJAMAS = [
  Color3.fromRGB(255, 182, 206), // rosa
  Color3.fromRGB(196, 182, 240), // lavanda
  Color3.fromRGB(166, 224, 204), // menta
  Color3.fromRGB(176, 206, 245), // celeste
  Color3.fromRGB(255, 224, 150), // mantequilla
  Color3.fromRGB(255, 198, 172), // durazno
  Color3.fromRGB(226, 178, 236), // lila
];
const HAIR = [
  Color3.fromRGB(74, 52, 46),
  Color3.fromRGB(40, 34, 42),
  Color3.fromRGB(132, 86, 62),
  Color3.fromRGB(236, 206, 142),
  Color3.fromRGB(255, 168, 200),
  Color3.fromRGB(186, 168, 240),
  Color3.fromRGB(242, 238, 232),
];
const SLIPPERS = [
  Color3.fromRGB(252, 246, 236),
  Color3.fromRGB(255, 214, 230),
  Color3.fromRGB(214, 236, 255),
];
const HAIR_STYLES = ['plain', 'pigtails', 'bun', 'sprout'];

function buildDreamer(): Model {
  const model = new Instance('Model');
  model.Name = 'StarterCharacter';
  const skeleton = buildSkeleton(model);
  dressDreamer(model, skeleton);

  const humanoid = new Instance('Humanoid');
  humanoid.RigType = Enum.HumanoidRigType.R15;
  humanoid.AutomaticScalingEnabled = false;
  humanoid.HipHeight = HIP_HEIGHT;
  humanoid.BreakJointsOnDeath = false; // se desploma (Animator), no se despedaza
  humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
  humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff;
  humanoid.Parent = model;
  model.PrimaryPart = skeleton.root;
  model.SetAttribute('Dreamer', true);
  return model;
}

// Colores y peinado de cada quien, siempre los mismos para el mismo UserId.
export function paintDreamer(character: Model, userId: number) {
  const random = new Random(math.abs(userId) * 7 + 13);
  const pick = <T>(list: T[]) => list[random.NextInteger(0, list.size() - 1)];
  const pajamas = pick(PAJAMAS);
  const colors: Record<string, Color3> = {
    skin: pick(SKINS),
    pj: pajamas,
    pjDark: pajamas.Lerp(FIXED_COLORS.ink, 0.35),
    pants: pajamas.Lerp(new Color3(1, 1, 1), 0.4),
    hair: pick(HAIR),
    slipper: pick(SLIPPERS),
  };
  const style = pick(HAIR_STYLES);
  character.SetAttribute('Tint', pajamas); // su color en el mapa
  for (const descendant of character.GetDescendants()) {
    if (!descendant.IsA('BasePart')) {
      continue;
    }
    const paintKey = descendant.GetAttribute('Paint');
    if (typeIs(paintKey, 'string') && colors[paintKey]) {
      descendant.Color = colors[paintKey];
    }
    const hairStyle = descendant.GetAttribute('HairStyle');
    if (hairStyle !== undefined) {
      descendant.Transparency = hairStyle === style ? 0 : 1;
    }
  }
}

export function startAvatar() {
  if (!AVATAR_ENABLED) {
    return;
  }
  const [ok, template] = pcall(buildDreamer);
  if (!ok) {
    warn('[Avatar] no se pudo armar el soñador; se usan los avatares de Roblox:', template);
    return;
  }
  template.Parent = StarterPlayer;
  StarterPlayer.LoadCharacterAppearance = false;
  const hook = (player: Player) => {
    player.CharacterAdded.Connect((character) => paintDreamer(character, player.UserId));
    if (player.Character) {
      paintDreamer(player.Character, player.UserId);
    }
  };
  Players.PlayerAdded.Connect(hook);
  for (const player of Players.GetPlayers()) {
    hook(player);
  }
}
