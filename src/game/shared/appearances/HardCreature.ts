// El hijo del modo difícil en cuatro patas (docs/modo-dificil.md, sección 3): el mismo cuerpo de
// appearances/Creature, pero con la caja de colisión baja (1.8 de alto, larga como un animal) y
// pegada al suelo, y un emisor de pasto bajo los pies (una de sus señales: se ve cuando se mueve).
// El aspecto sigue siendo Rig = "son" y su nombre "Criatura", así que el Animator, CreatureFx y
// Hallucination lo tratan igual; el atributo Quad = true le dice a SonAnimation que ande en cuatro patas.
// Como Creature.create, no le pone Humanoid ni lo mete en el mundo.
import * as Config from 'game/shared/Config';
import * as CreatureLook from 'game/shared/appearances/Creature';

const H = Config.HardMode;

export const GRASS_NAME = 'Grass';

// Caja de colisión: ancha, baja y larga (mira hacia -Z).
const BODY_SIZE = new Vector3(2.4, H.HARD_SON_HITBOX_HEIGHT, 3.2);
// El Humanoid deja la raíz a HipHeight + la mitad de su alto sobre el suelo.
export const ROOT_HEIGHT = H.HARD_SON_HIP + BODY_SIZE.Y / 2;
// Creature.create pone la raíz a HIP_HEIGHT + 1 del suelo y los huesos cuelgan de ella; al bajar la
// raíz se sube el resto igual, para que las patas sigan tocando el suelo.
const ORIGINAL_ROOT_HEIGHT = CreatureLook.HIP_HEIGHT + 1;
const BODY_RISE = ORIGINAL_ROOT_HEIGHT - ROOT_HEIGHT;

const GRASS_COLOR = Color3.fromRGB(150, 190, 120);

// Baja la raíz (la caja de colisión) y sube todo lo demás lo mismo, huesos y soldaduras incluidos.
function lowerRoot(model: Model, root: BasePart) {
  const rise = new Vector3(0, BODY_RISE, 0);
  for (const descendant of model.GetDescendants()) {
    if (descendant.IsA('BasePart') && descendant !== root) {
      descendant.CFrame = descendant.CFrame.add(rise);
    }
  }
  // Los huesos cuelgan de Hips con un Motor6D: su desplazamiento también sube.
  const hipsMotor = model.FindFirstChild('Hips')?.FindFirstChildOfClass('Motor6D');
  if (hipsMotor) {
    hipsMotor.C0 = hipsMotor.C0.add(rise);
  }
}

// Pasto que salta bajo los pies. Apagado: HardSon lo prende al andar y lo sube al agacharse.
function addGrass(root: BasePart, scale = 1) {
  const feet = new Instance('Attachment');
  feet.Name = 'Feet';
  feet.Position = new Vector3(0, -ROOT_HEIGHT * scale, 0);
  feet.Parent = root;

  const grass = new Instance('ParticleEmitter');
  grass.Name = GRASS_NAME;
  grass.Color = new ColorSequence(GRASS_COLOR);
  grass.Size = new NumberSequence(0.7 * scale, 0.1 * scale);
  grass.Transparency = new NumberSequence(0.1, 1);
  grass.Lifetime = new NumberRange(0.5, 0.9);
  grass.Speed = new NumberRange(5 * scale, 9 * scale);
  grass.SpreadAngle = new Vector2(35, 35);
  grass.Acceleration = new Vector3(0, -14 * scale, 0);
  grass.Rate = H.GRASS_RATE;
  grass.Enabled = false;
  grass.Parent = feet;
}

// El cuerpo con los pies en `position` (el suelo), sin padre. `silent` = noche silenciosa.
export function create(position: Vector3, silent: boolean, scale = 1): Model {
  const model = CreatureLook.create(position, silent);
  model.SetAttribute('Quad', true);
  if (scale !== 1) {
    model.SetAttribute('Scale', scale);
  }
  const root = model.PrimaryPart!;
  root.Size = BODY_SIZE;
  lowerRoot(model, root);
  if (scale !== 1) {
    model.ScaleTo(scale);
  }
  model.PivotTo(new CFrame(position.add(new Vector3(0, ROOT_HEIGHT * scale, 0))));
  addGrass(root, scale);
  return model;
}
