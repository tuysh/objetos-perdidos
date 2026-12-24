// El recuento de las dos señales es independiente de las ocho notas de Sol.
import * as Ui from 'common/client/ui';
import { type AlbumData, developed, negatives, remaining, signs } from 'game/shared/dream/Album';
import { places, signed } from 'game/shared/story/Dream';
import { exposures as copy, wings } from 'game/shared/story/Vigil';

export function signals(body: ScrollingFrame, data: AlbumData) {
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
      title: signed(`${name} · ${total - rest.size()} de ${total}`, data.credits[sign]),
      description: after.join('\n'),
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
      Ui.row(body, {
        grow: true,
        order: ++order,
        title: signed(places[id], data.credits[key]),
        description: copy[key],
        height: 84,
      });
    }
  }
}
