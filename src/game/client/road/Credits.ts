// El título queda impreso sobre negro. El aviso de regreso se muestra debajo, en el
// espacio que ocupa el botón, aunque Roblox tarde en iniciar el viaje.
import { TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { lines } from 'game/shared/story/Road';

export function showCredits(gui: ScreenGui) {
  const card = Ui.make(
    'CanvasGroup',
    {
      Name: 'Creditos',
      AnchorPoint: new Vector2(0.5, 0.5),
      Position: UDim2.fromScale(0.5, 0.41),
      Size: UDim2.fromScale(0.88, 0.33),
      BackgroundTransparency: 1,
      GroupTransparency: 1,
      Interactable: false,
      ZIndex: 6,
    },
    gui,
  );
  Ui.make('UISizeConstraint', { MaxSize: new Vector2(660, 198) }, card);
  const caption = Ui.label(
    {
      Name: 'Capitulo',
      Text: lines.credits,
      FontFace: Fonts.title,
      TextColor3: Colors.lavender,
      Position: UDim2.fromScale(0.04, 0.06),
      Size: UDim2.fromScale(0.92, 0.18),
    },
    card,
  );
  Ui.make('UITextSizeConstraint', { MaxTextSize: 18 }, caption);
  const title = Ui.label(
    {
      Name: 'Titulo',
      Text: lines.title,
      FontFace: Fonts.typewriter,
      TextColor3: Colors.paper,
      Position: UDim2.fromScale(0, 0.32),
      Size: UDim2.fromScale(1, 0.42),
    },
    card,
  );
  Ui.make('UITextSizeConstraint', { MaxTextSize: 56 }, title);
  // La luz del llavero entre dos trazos finos.
  for (const side of [-1, 1]) {
    Ui.make(
      'Frame',
      {
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5 + 0.105 * side, 0.88),
        Size: new UDim2(0.14, 0, 0, 1),
        BackgroundColor3: Colors.paperDim,
        BackgroundTransparency: 0.56,
        BorderSizePixel: 0,
      },
      card,
    );
  }
  const sun = Ui.make(
    'Frame',
    {
      AnchorPoint: new Vector2(0.5, 0.5),
      Position: UDim2.fromScale(0.5, 0.88),
      Size: UDim2.fromOffset(8, 8),
      BackgroundColor3: Colors.butter,
      BorderSizePixel: 0,
    },
    card,
  );
  Ui.round(sun, 0, 0.5);
  TweenService.Create(card, new TweenInfo(1.25, Enum.EasingStyle.Sine), { GroupTransparency: 0 }).Play();
}
