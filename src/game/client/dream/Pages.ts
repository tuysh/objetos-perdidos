// Estas páginas solo conocen los caminos ya cruzados. La foto se toma del cuarto de la partida.
import { Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import type { AlbumData } from 'game/shared/dream/Album';
import type { Pair, SceneId } from 'game/shared/dream/Map';
import { album, discovered, places } from 'game/shared/story/Dream';

function piece(parent: Frame, x: number, y: number, width: number, height: number, color: Color3, z = 1) {
  return Ui.make(
    'Frame',
    {
      AnchorPoint: new Vector2(0.5, 0.5),
      Position: UDim2.fromScale(x, y),
      Size: UDim2.fromScale(width, height),
      BackgroundColor3: color,
      BorderSizePixel: 0,
      ZIndex: z,
    },
    parent,
  );
}

function bedroom(paper: Frame, memory: boolean) {
  const room = Workspace.FindFirstChild('Dream')?.FindFirstChild('Bedroom');
  const pose = room?.GetAttribute(memory ? 'Memory' : 'Photo');
  if (!room?.IsA('Model') || !typeIs(pose, 'CFrame')) {
    return;
  }
  const viewport = Ui.make(
    'ViewportFrame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 1,
      Ambient: Colors.paperDim,
      LightColor: Colors.butter,
      LightDirection: new Vector3(0.4, -1, -0.4),
    },
    paper,
  );
  viewport.CurrentCamera = Ui.make('Camera', { FieldOfView: memory ? 70 : 50, CFrame: pose }, viewport);
  const copy = room.Clone();
  copy.FindFirstChild('Lookout')?.Destroy();
  copy.FindFirstChild('Darkroom')?.Destroy();
  // La fotografía se revela aunque Sight haya ocultado el cuarto en el mundo.
  for (const p of copy.GetDescendants()) {
    if (p.IsA('BasePart') || p.IsA('Decal')) {
      p.LocalTransparencyModifier = 0;
    }
  }
  copy.Parent = viewport;
}

// Una copia que nadie colgó asoma por la esquina. Las perforaciones y el
// número se distinguen también sin filtro. La hoja no es un botón.
function extraPrint(picture: Frame) {
  const slip = Ui.make(
    'Frame',
    {
      Name: 'ExtraPrint',
      AnchorPoint: new Vector2(1, 0),
      Position: new UDim2(1, -5, 0, 1),
      Size: UDim2.fromOffset(62, 72),
      Rotation: 7,
      BorderSizePixel: 0,
      BackgroundColor3: Colors.paper,
      ZIndex: 6,
    },
    picture,
  );
  Ui.outline(slip, Colors.inkSoft, 1);
  const print = piece(slip, 0.5, 0.42, 0.855, 0.706, Colors.night, 7);
  for (const x of [0.087, 0.913]) {
    for (let i = 0; i < 4; i++) {
      piece(print, x, 0.156 + i * 0.23, 0.085, 0.134, Colors.paperDim, 8);
    }
  }
  Ui.label(
    {
      Text: album.extra,
      FontFace: Fonts.hand,
      TextColor3: Colors.paper,
      Position: UDim2.fromScale(0.17, 0.07),
      Size: UDim2.fromScale(0.66, 0.86),
      ZIndex: 8,
    },
    print,
  );
  piece(slip, 0.5, 0.874, 0.42, 0.046, Colors.rose, 7);
}

export function photo(parent: ScrollingFrame, data: AlbumData, mode: 'family' | 'memory' | 'extra') {
  const memory = mode === 'memory';
  const picture = Ui.card(
    { Name: 'Photo', Size: new UDim2(1, 0, 0, memory ? 256 : 181), LayoutOrder: memory ? 2 : 3 },
    parent,
  );
  const paper = piece(picture, 0.5, 0.5, 0.958, 0.89, Colors.lavender);
  paper.ClipsDescendants = true;
  if (memory || data.flags.HallCorner || data.flags.PoolCorner) {
    bedroom(paper, memory);
  }
  if (memory) {
    return;
  }
  if (mode === 'extra') {
    extraPrint(picture);
  }
  if (data.found.Foto) {
    for (let i = -1; i <= 1; i++) {
      const x = 0.5 + i * 0.16;
      const head = piece(paper, x, i === 0 ? 0.72 : 0.58, 0.11, 0.32, i === 0 ? Colors.paper : Colors.ink, 2);
      Ui.round(head, 0, 0.5);
      head.BackgroundTransparency = i === 0 ? 0.61 : 0.13;
      piece(paper, x, i === 0 ? 0.99 : 0.92, 0.153, 0.4, Colors.plum, 2);
    }
  }
  // Una rasgadura irregular separa las dos mitades. Al principio solo queda una cama dibujada.
  for (let i = 1; i <= 14; i++) {
    const cut = 0.49 + 0.044 * math.sin(2.2 * i);
    const y = (i - 0.5) / 14;
    if (!data.flags.HallCorner) {
      piece(paper, cut / 2, y, cut, 0.081, Colors.paperDim, 3);
    }
    if (!data.flags.PoolCorner) {
      piece(paper, (1 + cut) / 2, y, 1 - cut, 0.081, Colors.paperDim, 3);
    }
    piece(paper, cut, y, 0.008, 0.076, Colors.paper, 4).BackgroundTransparency = 0.33;
  }
  if (!data.flags.HallCorner && !data.flags.PoolCorner) {
    piece(paper, 0.5, 0.65, 0.42, 0.051, Colors.inkSoft, 5);
    piece(paper, 0.301, 0.55, 0.022, 0.55, Colors.inkSoft, 5);
    piece(paper, 0.698, 0.66, 0.022, 0.31, Colors.inkSoft, 5);
    piece(paper, 0.52, 0.53, 0.331, 0.15, Colors.lavender, 5);
    piece(paper, 0.374, 0.43, 0.086, 0.11, Colors.paper, 6).Rotation = -8;
  }
}

// Dos columnas. Los tramos ortogonales mantienen la alineación al girar un teléfono.
function coords([column, row]: [number, number]) {
  return new Vector2(0.25 + (column - 1) * 0.5, 0.09 + row * 0.202);
}

export function chart(parent: ScrollingFrame, data: AlbumData, current: SceneId, seam?: Pair) {
  const map = Ui.make(
    'Frame',
    {
      Name: 'Chart',
      BackgroundTransparency: 1,
      Size: new UDim2(1, 0, 0, 311),
      LayoutOrder: 1,
    },
    parent,
  );
  for (const [start, target] of data.links) {
    const a = data.positions[start];
    const b = data.positions[target];
    if (!a || !b) {
      continue;
    }
    const p = coords(a);
    const q = coords(b);
    if (p.Y !== q.Y) {
      piece(map, q.X, (p.Y + q.Y) / 2, 0.008, math.abs(q.Y - p.Y), Colors.inkSoft);
    }
    if (p.X !== q.X) {
      const stitched = seam?.includes(start) && seam.includes(target);
      const middle = (p.X + q.X) / 2;
      piece(map, middle, p.Y, math.abs(p.X - q.X), 0.011, stitched ? Colors.rose : Colors.inkSoft);
      if (stitched) {
        for (let i = -1; i <= 1; i++) {
          const stitch = piece(map, middle + i * 0.018, p.Y, 0.007, 0.039, Colors.rose);
          stitch.Name = 'Stitch';
          stitch.Rotation = 28;
        }
      }
    }
  }
  for (const [id, position] of pairs(data.positions)) {
    const p = coords(position);
    const base = id === 'Field' ? Colors.mint : Colors.paper;
    const node = Ui.card(
      {
        Position: UDim2.fromScale(p.X, p.Y),
        AnchorPoint: new Vector2(0.5, 0.5),
        Size: UDim2.fromScale(0.425, 0.142),
        ZIndex: 2,
        BackgroundColor3: id === current ? Colors.butter : base,
      },
      map,
    );
    const found = discovered(id, data);
    if (found) {
      const dot = Ui.icon('dot', 13, Colors.plum, node);
      dot.Position = new UDim2(0, 12, 0.5, 0);
      dot.ZIndex = 3;
    }
    const inset = found ? 21 : 7;
    const name = Ui.label(
      {
        Size: new UDim2(1, -inset - 7, 1, -6),
        Position: UDim2.fromOffset(inset, 3),
        TextWrapped: true,
        Text: places[id],
        FontFace: Fonts.bodyBold,
        ZIndex: 3,
      },
      node,
    );
    Ui.make('UITextSizeConstraint', { MaxTextSize: 18 }, name);
  }
}
