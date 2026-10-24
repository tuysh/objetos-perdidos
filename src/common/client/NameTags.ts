// Nombres de los otros jugadores sobre la cabeza (los de Roblox están apagados con
// StarterPlayer.NameDisplayDistance = 0): una etiqueta de papel que solo se ve de cerca.
// Si el jugador tiene un título del modo difícil (common/shared/PlayerTitle), va en una línea
// pequeña bajo la etiqueta (la etiqueta del modo normal no cambia de tamaño ni de lugar).
import { Players, Workspace } from '@rbxts/services';
import { onTitleChanged, readTitle } from 'common/shared/PlayerTitle';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Ui from './ui';

const VISIBLE_DISTANCE = 40;
const NAME_HEIGHT = 26;
const TITLE_HEIGHT = 16;

// La línea del título bajo el nombre: se muestra cuando hay título y sigue sus cambios.
function addTitleLine(player: Player, billboard: BillboardGui) {
  const line = Ui.label(
    {
      Name: 'Title',
      Size: new UDim2(1, 0, 0, TITLE_HEIGHT),
      Position: UDim2.fromOffset(0, NAME_HEIGHT), // bajo la etiqueta, fuera del billboard: no hace falta agrandarlo
      FontFace: Fonts.hand,
      TextColor3: Colors.butter,
      TextStrokeColor3: Colors.ink,
      TextStrokeTransparency: 0.3,
    },
    billboard,
  );
  const show = (title: string | undefined) => {
    line.Text = title ?? '';
    line.Visible = title !== undefined;
  };
  show(readTitle(player));
  const connection = onTitleChanged(player, show);
  billboard.Destroying.Once(() => connection.Disconnect());
}

function addTag(player: Player, character: Model) {
  const head = character.WaitForChild('Head', 10);
  if (!head?.IsA('BasePart')) {
    return;
  }
  const billboard = Ui.make('BillboardGui', {
    Name: 'NameTag',
    Size: UDim2.fromOffset(150, NAME_HEIGHT),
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
  addTitleLine(player, billboard);
  billboard.Parent = Players.LocalPlayer.FindFirstChildOfClass('PlayerGui');
  character.Destroying.Once(() => billboard.Destroy());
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
  player.CharacterAdded.Connect((character) => addTag(player, character));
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
