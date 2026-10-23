// Cuerpo de Eco: low-poly (cuerpo de 5 lados, pies, bracitos, cabeza de icosaedro con ojos,
// mejillas y una costura en el cuello: le prestaron la forma) y sus deformidades. Lo usa
// server/Companion, que le pone el Humanoid, el nombre, los globos y los prompts.
// HumanoidRootPart y Head son invisibles y conservan su tamaño (física, cuello); lo que se ve va
// soldado a los huesos.
//
// Es un esqueleto de common/shared/Rig (atributo Rig = "eco"): el Animator le da saltitos y le
// mueve los bracitos al hablar. Huesos: Torso (articulación "Waddle", cuelga de la raíz) ·
// Head ("Neck", el mismo Motor6D que server/Companion tuerce con C0) · ArmL / ArmR.
//
// Deformidad (sube un nivel cada vez que escapas de la alcantarilla; docs/diseno-loop.md 16.3),
// acumulativa: 1 cuello largo · 2 cabeza ladeada · 3 manchas de humedad · 4 extremidades de más ·
// 5 segunda cabeza (parte "SecondHead") con la cara borrosa, como la de la foto.
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Rig from 'common/shared/Rig';

export const HIP = 1;
export const BODY = new Vector3(1.5, 2.5, 1);
export const NECK = new CFrame(0, BODY.Y / 2 + 0.6, 0);

export interface EcoBody {
  model: Model;
  root: BasePart; // HumanoidRootPart
  head: BasePart;
  neck: Motor6D;
  neckBase: CFrame; // C0 del cuello ya deformado
}

// Pieza de la deformidad, soldada al torso con un Weld. `round` = bola abollada (la segunda cabeza).
function weldToTorso(
  torso: BasePart,
  size: Vector3,
  offset: CFrame,
  color: Color3,
  round = false,
): Part {
  const piece = new Instance('Part');
  piece.Size = size;
  piece.Color = color;
  piece.Material = Enum.Material.SmoothPlastic;
  piece.Shape = round ? Enum.PartType.Ball : Enum.PartType.Block;
  piece.CanCollide = false;
  piece.CanQuery = false;
  piece.CanTouch = false;
  piece.Massless = true;
  piece.CFrame = torso.CFrame.mul(offset);
  const weld = new Instance('Weld');
  weld.Part0 = torso;
  weld.Part1 = piece;
  weld.C0 = offset;
  weld.Parent = piece;
  piece.Parent = torso.Parent;
  if (round) {
    // la bola lisa no se ve: encima va un icosaedro abollado
    piece.Transparency = 1;
    LowPoly.blob(
      piece.CFrame,
      size,
      {
        Color: color,
        Parent: piece,
      },
      {
        jitter: 0.15,
        seed: 3,
      },
    );
    LowPoly.attach(piece, piece);
  }
  return piece;
}

// Deforma a Eco hasta `level` y devuelve el C0 del cuello ya deformado.
function applyDeform(
  torso: BasePart,
  head: BasePart,
  neck: Motor6D,
  level: number,
): CFrame {
  if (level <= 0) {
    return NECK;
  }
  const random = new Random(level * 17);
  const skin = torso.Color.Lerp(Color3.fromRGB(120, 105, 95), 0.1 * level);
  torso.Color = skin;
  head.Color = head.Color.Lerp(Color3.fromRGB(95, 80, 75), 0.08 * level);

  // 1: cuello largo (2: además ladeado; 4: todavía más largo)
  const stretch = 1.4 + (level >= 4 ? 0.5 : 0);
  const tilt =
    level >= 2 ? CFrame.Angles(math.rad(10), 0, math.rad(32)) : CFrame.identity;
  const neckBase = new CFrame(0, BODY.Y / 2 + 0.6 + stretch, 0.1).mul(tilt);
  neck.C0 = neckBase;
  head.CFrame = torso.CFrame.mul(neckBase);
  weldToTorso(
    torso,
    new Vector3(0.35, stretch + 0.4, 0.35),
    new CFrame(0, BODY.Y / 2 + stretch / 2, 0.05),
    skin,
  );

  if (level >= 3) {
    // manchas de humedad, como de agua estancada
    const damp = Color3.fromRGB(70, 92, 88);
    for (let k = 1; k <= 6; k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const offset = new CFrame(
        (side * random.NextInteger(0, 6)) / 10,
        random.NextInteger(-10, 10) / 10,
        side * 0.6,
      );
      weldToTorso(torso, new Vector3(0.55, 0.65, 0.1), offset, damp);
    }
  }
  if (level >= 4) {
    // brazos finos de más, en ángulos que no son de brazo
    const length = 2.2;
    for (let k = 1; k <= 3; k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const angle = CFrame.Angles(
        math.rad(random.NextInteger(-25, 25)),
        0,
        math.rad(side * random.NextInteger(15, 50)),
      );
      const offset = new CFrame(side * 0.85, 0.4 - k * 0.3, 0)
        .mul(angle)
        .mul(new CFrame(0, -length / 2, 0));
      weldToTorso(torso, new Vector3(0.15, length, 0.15), offset, skin);
    }
  }
  if (level >= 5) {
    const turned = CFrame.Angles(0, math.rad(40), math.rad(-60));
    const secondHead = weldToTorso(
      torso,
      Vector3.one.mul(0.8),
      new CFrame(0.75, BODY.Y / 2 + 0.3, 0.2).mul(turned),
      skin.Lerp(new Color3(), 0.2),
      true,
    );
    secondHead.Name = 'SecondHead';
    // la cara borrosa: un parche claro casi transparente
    const blur = weldToTorso(
      torso,
      new Vector3(0.5, 0.5, 0.05),
      new CFrame(0.75, BODY.Y / 2 + 0.3, -0.2).mul(turned),
      Color3.fromRGB(230, 220, 210),
    );
    blur.Transparency = 0.55;
  }
  return neckBase;
}

// Lo que se ve de Eco, con los colores finales (después de deformar).
function dress(model: Model, torso: BasePart, head: BasePart, hollow: boolean) {
  const skin: LowPoly.PartProps = {
    Color: torso.Color,
    Parent: torso,
  };
  LowPoly.frustum(
    torso.CFrame.mul(CFrame.Angles(0, math.rad(36), 0)),
    5,
    0.82,
    0.62,
    BODY.Y,
    skin,
    true,
  );
  for (const sx of [
    -1,
    1,
  ]) {
    LowPoly.blob(
      torso.CFrame.mul(new CFrame(sx * 0.4, -BODY.Y / 2 + 0.1, -0.15)),
      new Vector3(0.6, 0.35, 0.8),
      skin,
      {
        detail: 'octa',
      },
    ); // pie
  }
  // La costura del cuello: puntadas alrededor (le prestaron la forma)
  const stitch: LowPoly.PartProps = {
    Color: hollow ? Color3.fromRGB(60, 10, 10) : Color3.fromRGB(150, 120, 120),
    Parent: torso,
  };
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * math.pi * 2;
    const at = new CFrame(
      math.cos(angle) * 0.6,
      BODY.Y / 2 - 0.08,
      math.sin(angle) * 0.6,
    ).mul(CFrame.Angles(0, -angle, math.rad(40)));
    LowPoly.part(stitch, {
      Size: new Vector3(0.05, 0.16, 0.05),
      CFrame: torso.CFrame.mul(at),
    });
  }
  LowPoly.attach(torso, torso);

  // Bracitos en sus huesos (aletean al hablar)
  for (const sx of [
    -1,
    1,
  ]) {
    Rig.addDressedBone(
      model,
      sx < 0 ? 'ArmL' : 'ArmR',
      torso,
      new CFrame(sx * 0.82, 0.75, 0),
      (armCFrame, look) => {
        const arm = armCFrame
          .mul(new CFrame(sx * 0.1, -0.68, 0))
          .mul(CFrame.Angles(0, 0, sx * math.rad(10)));
        LowPoly.frustum(arm, 4, 0.12, 0.18, 1.4, {
          Color: torso.Color,
          Parent: look,
        });
      },
    );
  }

  LowPoly.blob(
    head.CFrame,
    Vector3.one.mul(1.35),
    {
      Color: head.Color,
      Parent: head,
    },
    {
      jitter: 0.06,
      seed: 11,
    },
  );
  const eyes: LowPoly.PartProps = {
    Color: hollow ? Color3.fromRGB(150, 20, 20) : Color3.fromRGB(30, 24, 30),
    Parent: head,
  };
  for (const sx of [
    -1,
    1,
  ]) {
    LowPoly.part(eyes, {
      Size: new Vector3(0.16, 0.22, 0.08),
      CFrame: head.CFrame.mul(new CFrame(sx * 0.22, 0.1, -0.58)),
    });
    if (!hollow) {
      const cheek = head.CFrame.mul(new CFrame(sx * 0.38, -0.12, -0.55));
      LowPoly.prism(LowPoly.regularPolygon(6, 0.12), 0, cheek, {
        Color: Color3.fromRGB(255, 150, 180),
        Parent: head,
      });
    }
  }
  LowPoly.attach(head, head);
  torso.Transparency = 1;
  head.Transparency = 1;
}

// Arma a Eco en `cf` y lo deja en Workspace (las partes de la deformidad se sueldan dentro).
// hollow = Eco después de mirar la Luna: oscuro, anclado y sin colisión.
export function assemble(
  name: string,
  cf: CFrame,
  hollow: boolean,
  deformLevel: number,
): EcoBody {
  const model = new Instance('Model');
  model.Name = name;
  model.SetAttribute('Rig', 'eco');
  const root = new Instance('Part');
  root.Name = 'HumanoidRootPart';
  root.Size = BODY;
  root.Transparency = 1;
  root.Anchored = hollow;
  root.CanCollide = !hollow;
  root.CFrame = cf;
  root.Parent = model;
  model.PrimaryPart = root;

  const torso = Rig.addBone(
    model,
    'Torso',
    root,
    CFrame.identity,
    BODY,
    'Waddle',
  );
  torso.Color = hollow
    ? Color3.fromRGB(14, 14, 16)
    : Color3.fromRGB(222, 210, 180);
  const head = new Instance('Part');
  head.Name = 'Head';
  head.Shape = Enum.PartType.Ball;
  head.Size = Vector3.one.mul(1.3);
  head.Color = hollow ? Color3.fromRGB(70, 70, 74) : torso.Color;
  head.Material = Enum.Material.SmoothPlastic;
  head.CanCollide = false;
  head.CanQuery = false;
  head.CanTouch = false;
  head.Massless = true;
  head.CFrame = cf.mul(NECK);
  head.Parent = model;
  const neck = new Instance('Motor6D');
  neck.Name = 'Neck';
  neck.Part0 = torso;
  neck.Part1 = head;
  neck.C0 = NECK;
  neck.Parent = torso;

  model.Parent = Workspace; // antes de deformar: las partes nuevas se sueldan dentro del modelo
  const neckBase = applyDeform(torso, head, neck, deformLevel);
  dress(model, torso, head, hollow);
  return {
    model,
    root,
    head,
    neck,
    neckBase,
  };
}
