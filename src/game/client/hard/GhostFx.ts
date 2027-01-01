// Silueta de tu mejor partida, solo en tu cliente (docs/modo-dificil.md, sección 11).
// El servidor manda la noche de ahora; si la apagaste, manda la noche 0.
import { RunService, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { hudLayout } from 'game/client/hud/SurvivalLayout';
import * as Config from 'game/shared/Config';
import { heightAt } from 'game/shared/Ground';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';

const H = Config.HardMode;
const HIP = 3;

class GhostFx {
  private readonly button: TextButton;
  private readonly icon: Frame;
  private readonly slash: Frame;
  private model?: Model;
  private playback?: RBXScriptConnection;
  private off = false;

  constructor() {
    const gui = Ui.screenGui('HardGhost');
    gui.DisplayOrder = 20;
    this.button = Ui.button(
      HardStory.ghostOn,
      {
        Name: 'GhostSetting',
        AnchorPoint: new Vector2(1, 0),
        BackgroundColor3: Colors.plum,
      },
      gui,
      () => this.toggle(),
    );
    this.icon = Ui.icon('ghost', 25, Colors.paper, this.button);
    this.icon.Position = UDim2.fromScale(0.5, 0.5);
    this.slash = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(32, 3),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        BackgroundColor3: Colors.rose,
        BorderSizePixel: 0,
        Rotation: -45,
      },
      this.icon,
    );
    Ui.outline(this.slash, Colors.plum, 1);
    Ui.watchArea(gui, (area) => {
      const { ghost } = hudLayout(area);
      this.button.Size = UDim2.fromOffset(ghost.width, ghost.height);
      this.button.Position = new UDim2(1, -ghost.right, 0, ghost.top);
      this.icon.Visible = ghost.compact;
      this.updateLabel();
    });
    Ui.ModalChanged.connect((open) => (gui.Enabled = !open));
  }

  start() {
    Remotes.GhostRoute.onClient((night, samples) => this.onRoute(night, samples));
  }

  private updateLabel() {
    this.slash.Visible = this.off;
    this.button.Text = this.icon.Visible ? '' : this.off ? HardStory.ghostOff : HardStory.ghostOn;
  }

  private toggle() {
    this.off = !this.off;
    this.updateLabel();
    Remotes.GhostSetting.fireServer(this.off);
    if (this.off) {
      this.stop();
    }
  }

  private onRoute(night: number, samples: number[]) {
    if (night === 0 || samples.size() < 4) {
      this.off = night === 0;
      this.updateLabel();
      this.stop();
      return;
    }
    this.off = false;
    this.updateLabel();
    this.play(samples);
  }

  private play(samples: number[]) {
    this.playback?.Disconnect();
    const model = this.ensure();
    const count = math.floor(samples.size() / 2);
    // La altura se lee en la misma malla del mapa. Un tejado o la copa de un árbol no son el suelo.
    const point = (index: number) => {
      const x = samples[index * 2] * H.GHOST_QUANT_STUDS;
      const z = samples[index * 2 + 1] * H.GHOST_QUANT_STUDS;
      return new Vector3(x, heightAt(x, z) + HIP, z);
    };
    let elapsed = 0;
    let segment = -1;
    let from = Vector3.zero;
    let to = Vector3.zero;
    let facing = Vector3.zAxis;
    const move = (dt: number) => {
      if (!model.Parent) {
        this.stop();
        return;
      }
      elapsed = (elapsed + dt) % (count * H.GHOST_SAMPLE_SECONDS);
      const cursor = elapsed / H.GHOST_SAMPLE_SECONDS;
      const index = math.floor(cursor);
      if (segment !== index) {
        segment = index;
        from = point(index);
        // Mantiene el último punto en vez de dibujar una ruta inventada de vuelta al inicio.
        to = index + 1 < count ? point(index + 1) : from;
        const direction = new Vector3(to.X - from.X, 0, to.Z - from.Z);
        if (direction.Magnitude > 0) facing = direction.Unit;
      } else if (from === to) {
        return;
      }
      const position = from.Lerp(to, cursor - index);
      model.PivotTo(CFrame.lookAt(position, position.add(facing)));
    };
    move(0);
    this.playback = RunService.Heartbeat.Connect(move);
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
    part.CanTouch = false;
    part.CastShadow = false;
    part.Transparency = 0.6;
    part.Color = Colors.lavender;
    part.Material = Enum.Material.SmoothPlastic;
    return part;
  }

  private stop() {
    this.playback?.Disconnect();
    this.playback = undefined;
    this.model?.Destroy();
    this.model = undefined;
  }
}

export function startGhostFx() {
  new GhostFx().start();
}
