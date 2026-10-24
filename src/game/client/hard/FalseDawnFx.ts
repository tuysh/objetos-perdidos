// Efecto de audio del falso amanecer en el cliente (docs/modo-dificil.md, sección 13).
// Suena el amanecer normal ('ui.dawn') cuando el cielo aclara engañosamente de noche.
import * as Sfx from 'common/shared/Sfx';
import { Remotes } from 'game/shared/Remotes';

export function startFalseDawnFx() {
  Remotes.FalseDawn.onClient((active) => {
    if (active) {
      Sfx.play('ui.dawn', { volume: 0.7 });
    }
  });
}
