// Acción de excavar: clic con la pala en la mano, tecla E, RT con mando o el botón redondo en
// táctil (los dos últimos activan la herramienta desde client/hud/Hotbar).
import { ContextActionService, Players } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Remotes } from 'game/shared/Remotes';

const DIG_THROTTLE_SECONDS = 0.2;

export function startDigInput() {
  let lastDigTime = 0;

  const tryDig = () => {
    if (Ui.isModalOpen()) {
      return;
    }
    const now = os.clock();
    if (now - lastDigTime >= DIG_THROTTLE_SECONDS) {
      lastDigTime = now;
      Remotes.Dig.fireServer();
    }
  };

  const hookShovel = (child: Instance) => {
    if (
      child.IsA('Tool') &&
      child.Name === 'Pala' &&
      child.GetAttribute('Hooked') !== true
    ) {
      child.SetAttribute('Hooked', true);
      child.Activated.Connect(tryDig);
    }
  };

  const watchCharacter = (character: Model) => {
    character.ChildAdded.Connect(hookShovel);
    for (const child of character.GetChildren()) {
      hookShovel(child);
    }
  };

  ContextActionService.BindAction(
    'Dig',
    (_, state) => {
      if (state === Enum.UserInputState.Begin) {
        tryDig();
      }
      return Enum.ContextActionResult.Pass; // deja pasar E a los ProximityPrompt del refugio
    },
    false,
    Enum.KeyCode.E,
  );

  const player = Players.LocalPlayer;
  if (player.Character) {
    watchCharacter(player.Character);
  }
  player.CharacterAdded.Connect(watchCharacter);
}
