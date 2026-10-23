// Un hoyo a medio cavar (uno por jugador). Cada golpe lo agranda y hace saltar terrones; al
// terminarlo o abandonarlo queda en el suelo HOLE_LIFETIME segundos. Cómo se ve: appearances/Dig.
import { Debris } from '@rbxts/services';
import * as DigLook from 'game/shared/appearances/Dig';
import { holeFolder } from './Field';

const HOLE_LIFETIME = 45;

export class DigHole {
  hits = 0;
  private model?: Model;
  private readonly seed = math.random(1, 1e6); // la misma forma en cada golpe, solo más grande

  constructor(
    readonly position: Vector3,
    private readonly normal: Vector3,
  ) {}

  strike(hitsNeeded: number) {
    this.hits += 1;
    this.model?.Destroy();
    this.model = DigLook.hole(
      this.position,
      this.normal,
      math.min(this.hits / hitsNeeded, 1),
      this.seed,
      holeFolder,
    );
    DigLook.burst(this.position, holeFolder);
  }

  // Lo deja en el suelo un rato y se olvida de él.
  leave() {
    if (this.model) {
      Debris.AddItem(this.model, HOLE_LIFETIME);
    }
    this.model = undefined;
  }
}
