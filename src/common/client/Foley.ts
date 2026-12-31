// El atlas nuevo es opcional. La carga nunca retrasa el control del personaje.
import { ContentProvider } from '@rbxts/services';
import type { FoleyName } from 'common/shared/PaisajeAtlas';
import * as Sfx from 'common/shared/Sfx';

let requested = false;
let loaded = false;

export function prepare() {
  if (requested) return;
  requested = true;
  const probe = Sfx.make('foley.knock');
  if (probe.SoundId === '') {
    probe.Destroy();
    return;
  }
  task.spawn(() => {
    let success = false;
    const [ok] = pcall(() => {
      ContentProvider.PreloadAsync([probe], (_, status) => {
        success = status === Enum.AssetFetchStatus.Success;
      });
    });
    loaded = ok && success;
    if (!loaded) warn('[Audio] No se pudo cargar paisaje.ogg. Se mantienen los efectos anteriores.');
    probe.Destroy();
  });
}

export function ready() {
  return loaded;
}

export function sound(name: FoleyName, fallback: string) {
  return loaded ? name : fallback;
}
