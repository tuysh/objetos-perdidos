// La tierra que se abre: la pala, el hoyo, los terrones que saltan en cada golpe, lo que sale
// del hoyo y la explosión de una mina. Los hoyos son modelos low-poly encima del pasto (no se
// abre el terreno). La lógica está en server/Digging y server/Mines; el icono de la pala, en
// client/Hotbar.
import { Debris, TweenService } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';

const SOIL = Color3.fromRGB(150, 112, 104); // tierra un poco malva, no café de Roblox
const DEEP = Color3.fromRGB(70, 48, 58);
const MOUND = Color3.fromRGB(176, 138, 122);

// A la medida del soñador (common/server/Avatar): la pala es un poco más corta que una de verdad.
const SHOVEL_SCALE = 0.8;

// Pala con mango rosa, agarradera en D y hoja lila con un corazón. Tool listo para StarterPack.
export function shovel(name: string): Tool {
  const S = SHOVEL_SCALE;
  const tool = new Instance('Tool');
  tool.Name = name;
  tool.CanBeDropped = false;
  tool.GripPos = new Vector3(0, 1.2, 0); // se sujeta por arriba: la hoja queda abajo

  const handle = new Instance('Part');
  handle.Name = 'Handle';
  handle.Size = new Vector3(0.3, 4 * S, 0.3);
  handle.Color = Color3.fromRGB(244, 176, 196);
  handle.Material = Enum.Material.Wood;
  handle.CanCollide = false;
  handle.CFrame = CFrame.identity;
  handle.Parent = tool;

  const grip: LowPoly.PartProps = {
    Color: Color3.fromRGB(252, 240, 230),
    Material: Enum.Material.SmoothPlastic,
    Parent: tool,
  };
  for (const x of [
    -0.35,
    0.35,
  ]) {
    LowPoly.part(grip, {
      Size: new Vector3(0.14, 0.7, 0.2).mul(S),
      CFrame: new CFrame(x * S, 2.3 * S, 0),
    });
  }
  LowPoly.part(grip, {
    Size: new Vector3(0.84, 0.16, 0.22).mul(S),
    CFrame: new CFrame(0, 2.65 * S, 0),
  });
  const metal: LowPoly.PartProps = {
    Color: Color3.fromRGB(210, 204, 236),
    Material: Enum.Material.Metal,
    Parent: tool,
  };
  LowPoly.frustum(
    new CFrame(0, -1.85 * S, 0),
    6,
    0.26 * S,
    0.2 * S,
    0.45 * S,
    metal,
    true,
  );
  // Hoja: pentágono con punta, apenas grueso
  const blade = [
    new Vector2(-0.55, 0.45),
    new Vector2(0.55, 0.45),
    new Vector2(0.6, -0.3),
    new Vector2(0, -0.95),
    new Vector2(-0.6, -0.3),
  ].map((p) => {
    return p.mul(S);
  });
  LowPoly.prism(blade, 0.08, new CFrame(0, -2.55 * S, 0), metal);
  LowPoly.prism(
    LowPoly.heartPoints(0.4 * S),
    0,
    new CFrame(0, -2.45 * S, -0.06),
    {
      Color: Color3.fromRGB(255, 130, 170),
      Parent: tool,
    },
  );

  LowPoly.attach(tool, handle);
  return tool;
}

// Hoyo irregular sobre el suelo en `position`, alineado a `normal`. `progress` de 0 a 1 lo agranda.
// Misma semilla = misma forma, para que crezca sin cambiar de cara en cada golpe.
export function hole(
  position: Vector3,
  normal: Vector3,
  progress: number,
  seed: number,
  parent: Instance,
): Model {
  const model = new Instance('Model');
  model.Name = 'Hole';
  const random = new Random(seed);
  const radius = 1.1 + 1.4 * progress;
  const outer: Vector2[] = [];
  const inner: Vector2[] = [];
  for (let i = 0; i <= 8; i++) {
    const angle = (i / 9) * 2 * math.pi;
    const point = new Vector2(math.cos(angle), math.sin(angle)).mul(
      radius * (0.8 + random.NextNumber() * 0.35),
    );
    outer.push(point);
    inner.push(point.mul(0.45 + 0.2 * progress));
  }
  // Plano del suelo: -Z local apunta hacia arriba (a lo largo de la normal)
  const ground = CFrame.lookAt(position, position.add(normal), Vector3.zAxis);
  LowPoly.prism(outer, 0, ground.mul(new CFrame(0, 0, -0.06)), {
    Color: SOIL,
    Material: Enum.Material.Ground,
    Parent: model,
  });
  LowPoly.prism(inner, 0, ground.mul(new CFrame(0, 0, -0.1)), {
    Color: DEEP,
    Parent: model,
  });
  // Tierra amontonada alrededor
  const mounds = 5 + math.floor(progress * 3);
  for (let i = 1; i <= mounds; i++) {
    const angle = random.NextNumber() * 2 * math.pi;
    const distance = radius * (1 + random.NextNumber() * 0.25);
    const at = ground
      .mul(
        new CFrame(
          math.cos(angle) * distance,
          math.sin(angle) * distance,
          -0.2,
        ),
      )
      .mul(CFrame.Angles(random.NextNumber() * 6, random.NextNumber() * 6, 0));
    const size = new Vector3(0.7, 0.45, 0.6).mul(0.8 + progress * 0.6);
    LowPoly.blob(
      at,
      size,
      {
        Color: MOUND,
        Material: Enum.Material.Ground,
        Parent: model,
      },
      {
        detail: 'octa',
        jitter: 0.25,
        seed: seed + i,
      },
    );
  }
  model.Parent = parent;
  return model;
}

// Terrones que saltan del hoyo y caen. Son cubos girados: ya parecen piedritas low-poly.
export function burst(position: Vector3, parent: Instance) {
  for (let i = 1; i <= 4; i++) {
    const chunk = LowPoly.part(
      {
        Color: i % 2 === 0 ? SOIL : MOUND,
        Material: Enum.Material.Ground,
        Parent: parent,
      },
      {
        Size: Vector3.one.mul(0.35 + math.random() * 0.25),
        CFrame: new CFrame(position.add(new Vector3(0, 0.3, 0))).mul(
          CFrame.Angles(
            math.random() * 6,
            math.random() * 6,
            math.random() * 6,
          ),
        ),
      },
    );
    const out = new Vector3(
      math.random() - 0.5,
      0,
      math.random() - 0.5,
    ).Unit.mul(1 + math.random() * 1.5);
    const up = TweenService.Create(
      chunk,
      new TweenInfo(0.25, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
      {
        CFrame: new CFrame(
          position
            .add(out.mul(0.6))
            .add(new Vector3(0, 1.6 + math.random(), 0)),
        ).mul(CFrame.Angles(math.random() * 6, math.random() * 6, 0)),
      },
    );
    const down = TweenService.Create(
      chunk,
      new TweenInfo(0.35, Enum.EasingStyle.Quad, Enum.EasingDirection.In),
      {
        CFrame: new CFrame(position.add(out).add(new Vector3(0, 0.1, 0))),
        Transparency: 1,
      },
    );
    up.Completed.Connect(() => {
      return down.Play();
    });
    up.Play();
    Debris.AddItem(chunk, 0.7);
  }
}

// Lo que encontraste sube del hoyo girando y desaparece. `model` = Items.build(...).
export function reveal(model: Model, position: Vector3, parent: Instance) {
  const root = LowPoly.part(
    {
      Name: 'RevealRoot',
      Transparency: 1,
      Parent: model,
    },
    {
      Size: Vector3.one.mul(0.2),
      CFrame: model.GetPivot(),
    },
  );
  LowPoly.attach(model, root);
  model.PrimaryPart = root;
  const sparkle = new Instance('ParticleEmitter');
  sparkle.Color = new ColorSequence(
    Color3.fromRGB(255, 240, 200),
    Color3.fromRGB(255, 170, 210),
  );
  sparkle.LightEmission = 1;
  sparkle.Size = new NumberSequence(0.35, 0);
  sparkle.Lifetime = new NumberRange(0.5, 0.9);
  sparkle.Rate = 30;
  sparkle.Speed = new NumberRange(1.5, 3);
  sparkle.SpreadAngle = new Vector2(180, 180);
  sparkle.Parent = root;
  model.Parent = parent;
  TweenService.Create(
    root,
    new TweenInfo(1.4, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
    {
      CFrame: new CFrame(position.add(new Vector3(0, 3, 0))).mul(
        CFrame.Angles(0, math.pi * 0.9, 0),
      ), // media vuelta: un CFrame no interpola más de 180°
    },
  ).Play();
  Debris.AddItem(model, 2.6);
}

// Explosión de mina: dos cubos de neón que crecen y se apagan, terrones y un hoyo que queda.
export function blast(position: Vector3, parent: Instance) {
  const flashColors = [
    Color3.fromRGB(255, 150, 110),
    Color3.fromRGB(255, 110, 170),
  ];
  for (let n = 1; n <= flashColors.size(); n++) {
    const flash = LowPoly.part(
      {
        Color: flashColors[n - 1],
        Material: Enum.Material.Neon,
        Parent: parent,
      },
      {
        Size: Vector3.one,
        CFrame: new CFrame(position.add(new Vector3(0, 1, 0))).mul(
          CFrame.Angles(n, n * 0.7, 0.4),
        ),
      },
    );
    TweenService.Create(
      flash,
      new TweenInfo(0.45, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
      {
        Size: Vector3.one.mul(7 - n),
        Transparency: 1,
      },
    ).Play();
    Debris.AddItem(flash, 0.5);
  }
  burst(position, parent);
  burst(position, parent);
  const crater = hole(position, Vector3.yAxis, 1, math.random(1, 1e6), parent);
  Debris.AddItem(crater, 40);
}
