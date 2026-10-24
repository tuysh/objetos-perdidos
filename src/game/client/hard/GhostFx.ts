// Silueta de tu mejor partida, solo en tu cliente (docs/modo-dificil.md, sección 11).
// El servidor manda la noche de ahora; si la apagaste, manda la noche 0.
import { Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';

const H = Config.HardMode;
const HIP = 3;

class GhostFx {
  private readonly button: TextButton;
  private model?: Model;
  private token = 0;
  private off = false;

  constructor() {
    const gui = Ui.screenGui('HardGhost', true);
    gui.DisplayOrder = 20;
    this.button = Ui.button(
      HardStory.ghostOn,
      {
        Size: UDim2.fromOffset(150, 36),
        Position: new UDim2(1, -16, 1, -16),
        AnchorPoint: new Vector2(1, 1),
        BackgroundColor3: Colors.plum,
      },
      gui,
      () => this.toggle(),
    );
  }

  start() {
    Remotes.GhostRoute.onClient((night, samples) => this.onRoute(night, samples));
  }

  private toggle() {
    this.off = !this.off;
    this.button.Text = this.off ? HardStory.ghostOff : HardStory.ghostOn;
    Remotes.GhostSetting.fireServer(this.off);
    if (this.off) {
      this.stop();
    }
  }

  private onRoute(night: number, samples: number[]) {
    if (night === 0 || samples.size() < 4) {
      this.off = night === 0;
      this.button.Text = this.off ? HardStory.ghostOff : HardStory.ghostOn;
      this.stop();
      return;
    }
    this.off = false;
    this.button.Text = HardStory.ghostOn;
    this.play(samples);
  }

  private play(samples: number[]) {
    this.token += 1;
    const token = this.token;
    const model = this.ensure();
    task.spawn(() => {
      let index = 0;
      const count = samples.size() - (samples.size() % 2);
      while (token === this.token && model.Parent) {
        const x = samples[index] * H.GHOST_QUANT_STUDS;
        const z = samples[index + 1] * H.GHOST_QUANT_STUDS;
        model.PivotTo(new CFrame(x, this.ground(x, z), z));
        index += 2;
        if (index >= count) {
          index = 0;
        }
        task.wait(H.GHOST_SAMPLE_SECONDS);
      }
    });
  }

  private ensure(): Model {
    if (this.model?.Parent) {
      return this.model;
    }
    const model = new Instance('Model');
    model.Name = 'Ghost';
    const torso = this.part(new Vector3(1.4, 2, 0.8));
    const head = this.part(new Vector3(1, 1, 1));
    head.CFrame = new CFrame(0, 1.6, 0);
    torso.Parent = model;
    head.Parent = model;
    model.PrimaryPart = torso;
    model.Parent = Workspace;
    this.model = model;
    return model;
  }

  private part(size: Vector3): Part {
    const part = new Instance('Part');
    part.Size = size;
    part.Anchored = true;
    part.CanCollide = false;
    part.CanQuery = false;
    part.Transparency = 0.6;
    part.Color = Colors.lavender;
    part.Material = Enum.Material.SmoothPlastic;
    return part;
  }

  private ground(x: number, z: number): number {
    const hit = Workspace.Raycast(new Vector3(x, 80, z), new Vector3(0, -160, 0));
    return hit ? hit.Position.Y + HIP : HIP;
  }

  private stop() {
    this.token += 1;
    this.model?.Destroy();
    this.model = undefined;
  }
}

export function startGhostFx() {
  new GhostFx().start();
}
