// El recuento de las dos señales es independiente de las ocho notas de Sol.
import * as Ui from 'common/client/ui';
import { type AlbumData, developed, negatives, remaining, signs } from 'game/shared/dream/Album';
import { places } from 'game/shared/story/Dream';
import { exposures as copy, wings } from 'game/shared/story/Vigil';

export function signals(body: ScrollingFrame, data: AlbumData) {
  const flags = data.flags;
  signs.forEach((sign, i) => {
    const name = sign === 'Feather' ? wings.feather : wings.petal;
    const goal = sign === 'Feather' ? wings.orchard : wings.garden;
    const rest = remaining(flags, sign);
    const total = negatives[sign].size();
    const way = flags[sign] ? wings.gained : `${goal} ${wings.alternative}`;
    const after = rest.isEmpty()
      ? wings.exposed
      : `${wings.absent} · ${rest.map((id) => places[id]).join(', ')}.`;
    Ui.row(body, {
      grow: true,
      order: 5 + i,
      height: 110,
      title: `${name} · ${wings.film} ${total - rest.size()} de ${total}`,
      description: `${way}\n${after}`,
    });
  });
  if (developed(flags)) {
    Ui.row(body, { grow: true, order: 7, height: 87, title: wings.ninth, description: wings.surprise });
  }
}

export function negativesPage(body: ScrollingFrame, data: AlbumData) {
  let order = 3;
  Ui.row(body, { grow: true, title: wings.film, description: wings.negativeHelp, order, height: 83 });
  for (const sign of signs) {
    for (const id of negatives[sign]) {
      const key: keyof typeof copy = `Print${id}`;
      if (!data.flags[key]) {
        continue;
      }
      Ui.row(body, { grow: true, order: ++order, title: places[id], description: copy[key], height: 84 });
    }
  }
}
