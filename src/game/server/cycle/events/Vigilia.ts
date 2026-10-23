// Vigilia de velas (docs/diseno-loop.md, 6.2, carta de noche): EVENT.Vigilia.candles velas alrededor
// del refugio; el hijo apaga las que pasa cerca y volver a encenderlas exige salir. Mientras estén
// todas encendidas el hijo no rompe partes (Creature lee Run.nightFlags.noBreak) y, si siguen así al
// amanecer, el bono vale ×bonusMult (Nights lee nightFlags.vigilMult al cobrar, antes de que Deck
// borre las banderas y llame a stop) y todos ganan el fragmento "vigilia".
import { Workspace } from '@rbxts/services';
import type { Connection } from 'common/shared/Signal';
import { Creature } from 'game/server/creatures/Creature';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as EventProps from 'game/shared/appearances/EventProps';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { cardPrompt, flatDistance } from './CardKit';
import type { DeckEvent } from './DeckEvent';

const SNUFF_RADIUS = 8; // el hijo apaga las que pasa a esta distancia
const RING_OFFSET = 12; // studs por fuera del borde del refugio

// Una vela con su prompt para volver a encenderla (solo se ve apagada).
class VigilCandle {
  lit = true;
  readonly prompt: ProximityPrompt;

  constructor(
    readonly position: Vector3,
    private readonly flame: BasePart,
    private readonly light: PointLight,
  ) {
    this.prompt = cardPrompt(flame, {
      action: EventCopy.prompts.candleLight,
      object: EventCopy.prompts.candleObject,
      distance: 8,
    });
    this.setLit(true);
  }

  setLit(on: boolean) {
    this.lit = on;
    this.flame.Transparency = on ? 0 : 1;
    this.light.Enabled = on;
    this.prompt.Enabled = !on;
  }
}

class VigilCard implements DeckEvent {
  private folder?: Folder;
  private candles: VigilCandle[] = [];
  private sonConnection?: Connection;

  start() {
    const folder = new Instance('Folder');
    folder.Name = 'Vigilia';
    folder.Parent = Workspace;
    this.folder = folder;
    const center = Config.REFUGE_CENTER;
    const ringRadius = Config.REFUGE_RADIUS + RING_OFFSET;
    const count = Config.EVENT.Vigilia.candles;
    this.candles = [];
    for (let i = 0; i < count; i++) {
      const angle = ((i + 0.5) / count) * math.pi * 2;
      const x = center.X + math.cos(angle) * ringRadius;
      const z = center.Z + math.sin(angle) * ringRadius;
      const position = new Vector3(x, TerrainGen.groundAt(x, z), z);
      const { flame, light } = EventProps.vigilCandle(
        new CFrame(position),
        folder,
      );
      const candle = new VigilCandle(position, flame, light);
      candle.prompt.Triggered.Connect((player) => {
        return this.relight(player, candle);
      });
      this.candles.push(candle);
    }
    this.publishFlags();
    this.sonConnection = Creature.moved.connect((sonPosition) => {
      return this.snuffNear(sonPosition);
    });
  }

  // Se llama al amanecer, después de cobrar la noche: si llegaron todas encendidas, el fragmento.
  stop() {
    if (this.allLit()) {
      Run.fragment('vigilia');
    }
    this.sonConnection?.disconnect();
    this.sonConnection = undefined;
    this.folder?.Destroy();
    this.folder = undefined;
    this.candles = [];
  }

  private relight(player: Player, candle: VigilCandle) {
    if (candle.lit) {
      return;
    }
    candle.setLit(true);
    this.publishFlags();
    Remotes.Notify.fireClient(player, EventCopy.lines.candleLit);
    if (this.allLit()) {
      Remotes.Notify.fireAll(EventCopy.lines.candlesAll);
    }
  }

  private snuffNear(sonPosition: Vector3) {
    for (const candle of this.candles) {
      if (
        candle.lit &&
        flatDistance(candle.position, sonPosition) <= SNUFF_RADIUS
      ) {
        candle.setLit(false);
        this.publishFlags();
        Remotes.Notify.fireAll(EventCopy.lines.candleOut);
      }
    }
  }

  private allLit(): boolean {
    return (
      this.candles.size() > 0 &&
      this.candles.every((candle) => {
        return candle.lit;
      })
    );
  }

  private publishFlags() {
    const allLit = this.allLit();
    Run.nightFlags.noBreak = allLit;
    Run.nightFlags.vigilMult = allLit ? Config.EVENT.Vigilia.bonusMult : 1;
  }
}

export const VigiliaEvent = new VigilCard();
