// La mesa de Sol abre el álbum de fragmentos (el panel vive en common/client/CollectionUi).
import { collectionUi } from 'common/client/CollectionUi';
import { Remotes } from 'game/shared/Remotes';

export function startAlbum() {
  Remotes.OpenAlbum.onClient(() => {
    collectionUi.open('fragments');
  });
}
