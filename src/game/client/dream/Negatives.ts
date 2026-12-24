// El recuento de las dos señales es independiente de las ocho notas de Sol.
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { miniature } from 'game/shared/appearances/dream/Prints';
import { Stage } from 'game/shared/appearances/dream/Stage';
import {
  type AlbumData,
  type Company,
  developed,
  hasNegative,
  negatives,
  remaining,
  type SideRoom,
  signs,
} from 'game/shared/dream/Album';
import { places, signed } from 'game/shared/story/Dream';
import { exposures as copy, wings } from 'game/shared/story/Vigil';

export function signals(body: ScrollingFrame, data: AlbumData, inspected: boolean) {
  const flags = data.flags;
  signs.forEach((sign, i) => {
    const name = sign === 'Feather' ? wings.feather : wings.petal;
    const garden = data.positions.Park ? wings.garden : wings.findGarden;
    const goal = sign === 'Feather' ? wings.orchard : garden;
    const rest = remaining(flags, sign);
    const total = negatives[sign].size();
    const way = flags[sign] ? wings.gained : `${goal} ${wings.alternative}`;
    const known = rest.filter((id) => data.positions[id] !== undefined);
    const unseen = rest.size() - known.size();
    const after: string[] = [way];
    if (rest.isEmpty()) {
      after.push(wings.exposed);
    }
    if (!known.isEmpty()) {
      after.push(`${wings.absent} · ${known.map((id) => places[id]).join(', ')}.`);
    }
    if (unseen > 0) {
      after.push(`${wings.unseen} · ${unseen}`);
    }
    Ui.row(body, {
      grow: true,
      order: 5 + i,
      height: 110,
      title: signed(`${name} · ${wings.film} ${total - rest.size()} de ${total}`, data.credits[sign]),
      description: after.join('\n'),
    });
  });
  if (developed(flags)) {
    Ui.row(body, {
      grow: true,
      order: 7,
      height: 87,
      title: wings.ninth,
      description: inspected ? copy.Ninth : wings.surprise,
    });
  }
}

// Una copia del relieve del cuarto oscuro. Ninguna sala completa ni código
// de interacción entra en estos visores, incluso con la serie entera.
function preview(parent: GuiObject, id: SideRoom) {
  const viewport = Ui.make(
    'ViewportFrame',
    {
      Name: 'Negative',
      Size: UDim2.fromOffset(78, 78),
      AnchorPoint: new Vector2(0.5, 0),
      Position: new UDim2(1, -66, 0, 8),
      BackgroundColor3: Colors.night,
      BorderSizePixel: 0,
      Ambient: Colors.paperDim,
      LightColor: Colors.butter,
      LightDirection: new Vector3(0.4, -1, -0.4),
    },
    parent,
  );
  Ui.round(viewport, 4);
  viewport.CurrentCamera = Ui.make('Camera', { FieldOfView: 40, CFrame: new CFrame(0, 0, 5.3) }, viewport);
  const sheet = new Stage(id, CFrame.identity, {}, 0, 0);
  miniature(sheet, id);
  sheet.model.Parent = viewport;
}

export type VisitorLabel = (
  describe: (company: Company) => string,
) => Pick<Ui.RowOptions, 'description' | 'onDescription'>;

export function negativesPage(
  body: ScrollingFrame,
  data: AlbumData,
  visitors: VisitorLabel,
  selected: SideRoom | undefined,
  pin: (id?: SideRoom) => void,
) {
  let order = 3;
  Ui.row(body, {
    grow: true,
    title: wings.film,
    description: hasNegative(data.flags) ? wings.negativeHelp : wings.unexposed,
    order,
    height: 98,
  });
  for (const sign of signs) {
    for (const id of negatives[sign]) {
      const key: keyof typeof copy = `Print${id}`;
      if (!data.flags[key]) {
        continue;
      }
      const author = data.credits[key];
      const caption = author ? `${copy[key]}\n${wings.photographer} ${author}` : copy[key];
      const chosen = selected === id;
      const name = `Hang${id}`;
      const frame = Ui.row(body, {
        grow: true,
        order: ++order,
        title: places[id],
        ...visitors((company) => {
          const people = company[id];
          return people && !people.isEmpty()
            ? `${caption}\n${wings.company} · ${people.join(', ')}`
            : caption;
        }),
        height: 145,
        action: {
          name,
          text: chosen ? wings.takeDown : wings.hang,
          color: chosen ? Colors.butter : Colors.mint,
          onClick: () => pin(chosen ? undefined : id),
        },
      });
      const button = frame.FindFirstChild(name) as TextButton;
      button.AnchorPoint = new Vector2(1, 0);
      button.Position = new UDim2(1, -10, 0, 95);
      preview(frame, id);
    }
  }
}
