// Lo que se siente a Roblox, fuera (docs/direccion-arte.md, sección 9), en los dos places: apaga
// la tabla de jugadores, la mochila, la barra de vida y los emotes; quita "Reiniciar" del menú (la
// muerte la decide el juego); pone el marco de selección del mando propio y viste el chat y sus
// burbujas con el tema. Los nombres sobre las cabezas los dibuja NameTags.
import { Players, StarterGui, TextChatService } from '@rbxts/services';
import { Colors, Fonts } from 'common/shared/Theme';
import { SELECTION_FRAME } from './ui';

// SetCore falla mientras los scripts de Roblox no terminan de cargar: se reintenta.
function setCoreWhenReady(name: 'ResetButtonCallback', value: boolean) {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (
      pcall(() => {
        return StarterGui.SetCore(name, value);
      })[0]
    ) {
      return;
    }
    task.wait(0.5);
  }
}

function styleChat() {
  const window = TextChatService.WaitForChild('ChatWindowConfiguration', 10) as
    | ChatWindowConfiguration
    | undefined;
  if (window) {
    window.BackgroundColor3 = Colors.plum;
    window.BackgroundTransparency = 0.35;
    window.TextColor3 = Colors.paper;
    window.TextStrokeTransparency = 1;
    window.FontFace = Fonts.body;
    window.TextSize = 16;
  }
  const inputBar = TextChatService.WaitForChild(
    'ChatInputBarConfiguration',
    10,
  ) as ChatInputBarConfiguration | undefined;
  if (inputBar) {
    inputBar.BackgroundColor3 = Colors.plum;
    inputBar.BackgroundTransparency = 0.2;
    inputBar.TextColor3 = Colors.paper;
    inputBar.PlaceholderColor3 = Colors.pink;
    inputBar.FontFace = Fonts.body;
    inputBar.TextSize = 16;
  }
  const bubbles = TextChatService.WaitForChild('BubbleChatConfiguration', 10) as
    | BubbleChatConfiguration
    | undefined;
  if (bubbles) {
    bubbles.BackgroundColor3 = Colors.paper;
    bubbles.BackgroundTransparency = 0.05;
    bubbles.TextColor3 = Colors.ink;
    bubbles.FontFace = Fonts.hand;
    bubbles.TextSize = 18;
    bubbles.TailVisible = true;
  }
}

export function startShell() {
  for (const coreGui of [
    Enum.CoreGuiType.PlayerList,
    Enum.CoreGuiType.Backpack,
    Enum.CoreGuiType.Health,
    Enum.CoreGuiType.EmotesMenu,
  ]) {
    StarterGui.SetCoreGuiEnabled(coreGui, false);
  }
  task.spawn(setCoreWhenReady, 'ResetButtonCallback', false);
  (
    Players.LocalPlayer.WaitForChild('PlayerGui') as PlayerGui
  ).SelectionImageObject = SELECTION_FRAME;
  task.spawn(styleChat);
}
