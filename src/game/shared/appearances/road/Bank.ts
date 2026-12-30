import { shade, sprigs } from 'game/shared/road/BankData';
import { foot, point } from 'game/shared/road/Route';
import { block, model } from './Parts';

interface Print {
  acquire(): Content | undefined;
  release(): void;
}

const base = point(foot.X, 2523.513);
const course = 15;
const crown = 450;

// Las manchas se solapan sobre la hierba nativa. Su intensidad procede de
// la pasada ortográfica del muro, incluida la zona de sombra de la escalera.
function cloudShade(loam: BasePart, print?: Print) {
  let painted = false;
  const screen = new Instance('SurfaceGui');
  screen.Name = 'CloudShade';
  screen.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize;
  screen.CanvasSize = new Vector2(2160, 612);
  screen.Face = Enum.NormalId.Back;
  screen.LightInfluence = 0.86;
  screen.MaxDistance = 760;
  screen.Parent = loam;
  // La primera aparición coincide con la carrera. Repartir las filas
  // entre fotogramas y parar si la malla ya sustituyó la superficie.
  task.defer(() => {
    if (screen.Parent !== loam) return;
    // Si falla solo la malla, una proyección de Cycles conserva la sombra
    // oblicua. Dejar parte del material nativo a la vista en primer plano.
    const photo = print?.acquire();
    if (photo) {
      const label = new Instance('ImageLabel');
      const [applied] = pcall(() => {
        label.ImageContent = photo;
      });
      if (applied) {
        painted = true;
        label.Name = 'Meadow';
        label.BackgroundTransparency = 1;
        label.Size = UDim2.fromScale(1, 1);
        // Transparencia e iluminación de la proyección (no está en el anexo).
        label.ImageTransparency = 0.18;
        screen.LightInfluence = 0.26;
        label.Parent = screen;
        return;
      }
      label.Destroy();
      print!.release();
    }
    const rng = new Random(34);
    for (let row = 0; row < shade.size(); row++) {
      if (row % 3 === 0) {
        task.wait();
        if (screen.Parent !== loam) return;
      }
      const samples = shade[row];
      for (let column = 0; column < samples.size(); column++) {
        const value = samples[column];
        const alpha = math.clamp((126 - value) / 108, 0.035, 0.7);
        if (alpha < 0.12 && rng.NextNumber() < 0.55) continue;
        const shadow = new Instance('ImageLabel');
        shadow.BackgroundTransparency = 1;
        shadow.AnchorPoint = new Vector2(0.5, 0.5);
        shadow.Image = 'rbxasset://textures/particles/smoke_main.dds';
        shadow.ImageColor3 = Color3.fromRGB(14, 40, 26);
        shadow.ImageTransparency = 1 - alpha;
        const x = 460 + column * 20 + rng.NextNumber(-4, 4);
        const y = 10 + row * 20 + rng.NextNumber(-4, 4);
        shadow.Position = UDim2.fromScale(x / 1800, y / 510);
        const span = rng.NextNumber(54, 79);
        shadow.Size = UDim2.fromScale(span / 1800, span / 510);
        shadow.Rotation = rng.NextNumber(-180, 180);
        shadow.Parent = screen;
      }
    }
  });
  return {
    screen,
    print,
    clear: () => {
      screen.Destroy();
      if (painted) print!.release();
    },
  };
}

// Las bases y puntas también proceden de Briznas • escalera. Entre descansos
// solo existen las franjas que rodean la cámara, incluso en la versión nativa.
function nativeBlades() {
  const patch = model(undefined, 'Sprigs');
  for (let i = 0; i < sprigs.size(); i += 4) {
    const [x, y, z, u, v, w] = sprigs[i];
    const root = new Vector3(x, y, z + 0.14);
    const tip = new Vector3(u, v, w + 0.14);
    const stem = tip.sub(root);
    const tone = math.clamp(stem.Magnitude + math.sin(i) * 0.18, 0, 1);
    const piece = block(
      patch,
      'Blade',
      CFrame.lookAt(root.Lerp(tip, 0.5), tip).mul(CFrame.Angles(0, 0, i)),
      new Vector3(0.074, 0.033, stem.Magnitude),
      Color3.fromRGB(42 + 64 * tone, 77 + 58 * tone, 27 + 20 * tone),
      false,
      Enum.Material.Grass,
    );
    piece.CastShadow = false;
  }
  patch.WorldPivot = CFrame.identity;
  return patch;
}

export class Bank {
  private overlay?: ReturnType<typeof cloudShade>;
  private native?: Model;
  private source?: MeshPart;
  private readonly rows = new Map<number, MeshPart | Model>();

  project(loam?: BasePart, print?: Print) {
    const source = loam ? print : undefined;
    if (loam && this.overlay?.screen.Parent === loam && this.overlay.print === source) return;
    this.overlay?.clear();
    this.overlay = loam ? cloudShade(loam, source) : undefined;
  }

  update(target: Instance | undefined, source: MeshPart | undefined, p: Vector3) {
    const at = math.floor(p.Y / course);
    const radius = source ? 2 : 1;
    const start = math.max(0, at - radius);
    const last = math.min(crown / course - 1, at + radius);
    for (const [index, batch] of this.rows) {
      if (target && target === batch.Parent && this.source === source && index >= start && index <= last)
        continue;
      batch.Destroy();
      this.rows.delete(index);
    }
    this.source = source;
    if (!target) return;
    for (let i = start; i <= last; i++) {
      if (this.rows.has(i)) continue;
      const position = base.add(new Vector3(0, i * course, 0));
      const patch = source ? source.Clone() : (this.native ??= nativeBlades()).Clone();
      if (patch.IsA('MeshPart')) {
        patch.CFrame = patch.CFrame.add(position);
        patch.CastShadow = false;
        const value = shade[math.clamp(math.round((440 - (i + 0.5) * course) / 20), 0, shade.size() - 1)][22];
        const light = math.clamp(value / 100, 0.58, 1);
        patch.Color = new Color3(light, light, light);
      } else patch.PivotTo(new CFrame(position));
      patch.Parent = target;
      this.rows.set(i, patch);
    }
  }
}
