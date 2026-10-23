// Nombres de los otros jugadores sobre la cabeza (los de Roblox están apagados con
// StarterPlayer.NameDisplayDistance = 0): una etiqueta de papel que solo se ve de cerca.
import { Players, Workspace } from '@rbxts/services';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Ui from './ui';

const VISIBLE_DISTANCE = 40;

function addTag(player: Player, character: Model) {
  const head = character.WaitForChild('Head', 10);
  if (!head || !head.IsA('BasePart')) {
    return;
  }
  const billboard = Ui.make('BillboardGui', {
    Name: 'NameTag',
    Size: UDim2.fromOffset(150, 26),
    StudsOffsetWorldSpace: new Vector3(0, head.Size.Y / 2 + 1.4, 0),
    MaxDistance: VISIBLE_DISTANCE,
    LightInfluence: 0,
    ResetOnSpawn: false,
    Adornee: head,
  });
  const tag = Ui.label(
    {
      Text: player.DisplayName,
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 0.1,
      BackgroundColor3: Colors.paper,
      FontFace: Fonts.title,
    },
    billboard,
  );
  Ui.round(tag, 0, 1);
  Ui.outline(tag, Colors.ink, 1.5);
  Ui.padding(tag, 10, 10, 2);
  billboard.Parent = Players.LocalPlayer.FindFirstChildOfClass('PlayerGui');
  character.Destroying.Once(() => {
    return billboard.Destroy();
  });
  head.AncestryChanged.Connect(() => {
    if (!head.IsDescendantOf(Workspace)) {
      billboard.Destroy();
    }
  });
}

function watchPlayer(player: Player) {
  if (player === Players.LocalPlayer) {
    return;
  }
  player.CharacterAdded.Connect((character) => {
    return addTag(player, character);
  });
  if (player.Character) {
    task.spawn(addTag, player, player.Character);
  }
}

export function startNameTags() {
  Players.PlayerAdded.Connect(watchPlayer);
  for (const player of Players.GetPlayers()) {
    watchPlayer(player);
  }
}
