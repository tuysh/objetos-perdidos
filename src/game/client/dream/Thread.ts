// La sombra retrocede sin andar. Al girarte sigue de espaldas, con la mano
// atada a la costura. El control de la cámara siempre queda en manos del jugador.
import { Workspace } from '@rbxts/services';
import { type Double, double } from 'game/shared/appearances/dream/Shadow';
import { DREAM } from 'game/shared/Config';

function smooth(t: number) {
  const v = math.clamp(t, 0, 1);
  return v * v * (3 - 2 * v);
}

function pull(figure: Double, cf: CFrame, t: number) {
  const { thread, hand, knot } = figure;
  const palm = cf.mul(hand);
  let start = palm;
  thread.forEach((piece, i) => {
    const u = (i + 1) / thread.size();
    const curve = math.sin(math.pi * u);
    const slack = figure.arrival.VectorToWorldSpace(
      new Vector3(-0.58 + 0.21 * math.sin(9 * t + u), -0.98, -0.5),
    );
    const point = palm.Lerp(knot, u).add(slack.mul(curve));
    piece.Size = new Vector3(0.044, 0.044, point.sub(start).Magnitude + 0.02);
    piece.CFrame = CFrame.lookAt(start.Lerp(point, 0.5), point);
    start = point;
  });
}

export class Thread {
  private figure?: Double;
  private start = 0;

  clear() {
    this.figure?.shadow.Destroy();
    this.figure = undefined;
  }

  cast(character: Model, arrival: CFrame) {
    this.clear();
    const figure = double(character, arrival);
    if (figure) {
      this.start = os.clock();
      this.figure = figure;
      this.update(this.start);
      figure.shadow.Parent = Workspace;
    }
  }

  update(now: number) {
    const figure = this.figure;
    if (!figure) {
      return;
    }
    const t = (now - this.start) / DREAM.threadTime;
    if (t >= 1) {
      this.clear();
      return;
    }
    const glide = smooth((t - 0.164) / 0.255);
    const drift = smooth((t - 0.36) / 0.48);
    const pose = new CFrame(
      2.87 - 0.61 * glide - drift * 0.45,
      0.34 + 1.23 * glide + 0.11 * math.sin(12 * t),
      -4.1 + (DREAM.landing + 2.26) * glide,
    ).mul(CFrame.Angles(0, math.pi * glide - 0.18, 0.08 * math.sin(9 * t)));
    const cf = figure.arrival.mul(pose);
    figure.mannequin.PivotTo(cf);
    pull(figure, cf, t);
    if (t > 0.8) {
      const fade = (t - 0.8) * 5;
      for (const piece of figure.pieces) {
        piece.part.Transparency = smooth((fade - piece.level * 0.64) / 0.36);
      }
      figure.border.OutlineTransparency = 0.44 + fade * 0.56;
      for (const yarn of figure.thread) {
        yarn.Transparency = fade;
      }
    }
  }
}
