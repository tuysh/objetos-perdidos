// Lo que va encima de toda la pantalla: las grietas dibujadas (una por grieta, desde las esquinas)
// y el tinte naranja con su aviso cuando el día que no termina te está quemando.
import { Players } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { SystemLines } from 'game/shared/story/SystemLines';
import { readPlayer } from 'game/shared/WorldState';

// Desde dónde sale cada grieta (en escala de pantalla) y hacia dónde apunta, en grados.
const CRACK_STARTS: { x: number; y: number; rotation: number }[] = [
  { x: 0, y: 0, rotation: 35 },
  { x: 1, y: 0, rotation: 145 },
  { x: 0, y: 1, rotation: -35 },
  { x: 1, y: 1, rotation: -145 },
  { x: 0.5, y: 0, rotation: 90 },
];
const SEGMENTS_PER_CRACK = 4;
const CRACK_COLOR = Color3.fromRGB(255, 255, 255);
const CRACK_EDGE_COLOR = Color3.fromRGB(40, 0, 20);
const BURN_COLOR = Color3.fromRGB(255, 150, 60);

export class ScreenOverlay {
  private readonly cracks: Frame;
  private readonly burn: Frame;

  constructor() {
    const overlay = Ui.screenGui('HudOverlay', true);
    overlay.DisplayOrder = -1;

    this.cracks = Ui.make(
      'Frame',
      { Size: UDim2.fromScale(1, 1), BackgroundTransparency: 1, Active: false, Interactable: false },
      overlay,
    );
    this.burn = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: BURN_COLOR,
        BackgroundTransparency: 0.82,
        BorderSizePixel: 0,
        Active: false,
        Interactable: false,
        Visible: false,
      },
      overlay,
    );
    Ui.label(
      {
        Text: SystemLines.hud.burning,
        Size: new UDim2(1, 0, 0, 30),
        Position: new UDim2(0, 0, 0.2, 0),
        TextColor3: Colors.paper,
        FontFace: Fonts.title,
        TextStrokeTransparency: 0.3,
        TextStrokeColor3: Colors.ink,
      },
      this.burn,
    );
  }

  refresh() {
    this.burn.Visible = readPlayer(Players.LocalPlayer, 'Burning') === true;
  }

  // Cada grieta es una línea quebrada: segmentos cada vez más cortos que zigzaguean hacia el centro.
  drawCracks(count: number) {
    this.cracks.ClearAllChildren();
    const crackCount = math.min(count, CRACK_STARTS.size());
    for (let i = 0; i < crackCount; i++) {
      const start = CRACK_STARTS[i];
      const directionX = start.x === 1 ? -1 : 1;
      const directionY = start.y === 1 ? -1 : 1;
      for (let step = 0; step < SEGMENTS_PER_CRACK; step++) {
        const zigzag = step % 2 === 0 ? 14 : -18;
        const segment = Ui.make(
          'Frame',
          {
            AnchorPoint: new Vector2(0, 0.5),
            Position: new UDim2(start.x, directionX * step * 38, start.y, directionY * step * 30),
            Size: UDim2.fromOffset(60 - step * 8, 2),
            Rotation: start.rotation + zigzag,
            BackgroundColor3: CRACK_COLOR,
            BackgroundTransparency: 0.35,
            BorderSizePixel: 0,
            Active: false,
          },
          this.cracks,
        );
        Ui.make('UIStroke', { Color: CRACK_EDGE_COLOR, Thickness: 1, Transparency: 0.4 }, segment);
      }
    }
  }
}
