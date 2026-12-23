import { ContentProvider } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';

// Preparar un atlas una sola vez. Una descarga fallida nunca impide cruzar.
export class AudioCache {
  private readonly requested = new Set<string>();

  prepare(name?: string) {
    if (!name || this.requested.has(name)) {
      return;
    }
    this.requested.add(name);
    const sound = Sfx.make(name, undefined, { volume: 0 });
    const id = sound.SoundId;
    if (id === '') {
      warn('[Dream/Audio]', name, 'sin ID de audio');
      sound.Destroy();
      return;
    }
    if (this.requested.has(id)) {
      sound.Destroy();
      return;
    }
    this.requested.add(id);
    task.spawn(() => {
      const [ok, err] = pcall(() => {
        ContentProvider.PreloadAsync([sound], (_, status) => {
          if (status !== Enum.AssetFetchStatus.Success) {
            warn('[Dream/Audio]', name, id, status.Name);
          }
        });
      });
      if (!ok) {
        warn('[Dream/Audio]', name, id, err);
      }
      sound.Destroy();
    });
  }
}
