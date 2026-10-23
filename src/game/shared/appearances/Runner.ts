// El corredor: la cosa deformada que cruza corriendo de día (client/Runner la anima).
// Low-poly: tronco de 5 lados con joroba, cabeza larga y abollada con una boca que no cierra,
// extremidades de 4 lados con garra. Cada pieza es un Model con pivote en su centro, para
// moverla entera con PivotTo; los ojos son Parts de neón sueltas.
import * as LowPoly from 'common/shared/LowPoly';

export interface RunnerParts {
  model: Model; // contiene todo
  torso: Model;
  head: Model;
  eyes: Part[];
  limbs: Model[]; // uno por longitud pedida, centrado (mide `length` en Y)
  sound: BasePart; // donde poner el sonido
}

const BLACK = new Color3(0.02, 0.02, 0.02);
const PALE = Color3.fromRGB(235, 228, 215);

function piece(name: string, parent: Instance): Model {
  const model = new Instance('Model');
  model.Name = name;
  model.WorldPivot = CFrame.identity;
  model.Parent = parent;
  return model;
}

export function build(limbLengths: number[]): RunnerParts {
  const model = new Instance('Model');
  model.Name = 'Runner';

  const torso = piece('Torso', model);
  const black: LowPoly.PartProps = {
    Color: BLACK,
    Parent: torso,
  };
  LowPoly.frustum(CFrame.identity, 5, 0.45, 0.75, 5.5, black, true);
  LowPoly.blob(new CFrame(0, 1.6, 0.45), new Vector3(0.9, 1.6, 0.8), black, {
    jitter: 0.25,
    seed: 5,
  }); // joroba
  const sound = LowPoly.part(
    {
      Name: 'Sound',
      Transparency: 1,
      Parent: torso,
    },
    {
      Size: Vector3.one,
      CFrame: CFrame.identity,
    },
  );

  const head = piece('Head', model);
  LowPoly.blob(
    CFrame.identity,
    new Vector3(0.9, 2.6, 0.75),
    {
      Color: PALE,
      Parent: head,
    },
    {
      jitter: 0.2,
      seed: 9,
    },
  );
  LowPoly.blob(
    new CFrame(0, -0.55, -0.32),
    new Vector3(0.45, 0.95, 0.12),
    {
      Color: Color3.fromRGB(40, 0, 6),
      Parent: head,
    },
    {
      detail: 'octa',
    },
  ); // la boca

  const eyes = [
    0.25,
    0.18,
  ].map((size) => {
    return LowPoly.part(
      {
        Color: new Color3(1, 1, 1),
        Material: Enum.Material.Neon,
        Parent: model,
      },
      {
        Size: new Vector3(size, size, 0.1),
      },
    );
  });

  const limbs = limbLengths.map((length, index) => {
    const limb = piece(`Limb${index + 1}`, model);
    const limbProps: LowPoly.PartProps = {
      Color: BLACK,
      Parent: limb,
    };
    LowPoly.frustum(CFrame.identity, 4, 0.1, 0.2, length, limbProps);
    LowPoly.frustum(
      new CFrame(0, -length / 2 - 0.3, 0),
      3,
      0.01,
      0.12,
      0.6,
      limbProps,
    ); // garra
    return limb;
  });

  return {
    model,
    torso,
    head,
    eyes,
    limbs,
    sound,
  };
}
