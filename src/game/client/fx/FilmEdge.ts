import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';

// Dos franjas perpendiculares forman una viñeta sin oscurecer el centro.
export function filmEdge(gui: ScreenGui, degrees: number) {
  const frame = Ui.make(
    'Frame',
    {
      Name: 'PaperEdge',
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: Colors.night,
      BorderSizePixel: 0,
      Active: false,
      Interactable: false,
    },
    gui,
  );
  Ui.make(
    'UIGradient',
    {
      Rotation: degrees,
      Transparency: new NumberSequence([
        new NumberSequenceKeypoint(0, 0),
        new NumberSequenceKeypoint(0.11, 0.76),
        new NumberSequenceKeypoint(0.29, 1),
        new NumberSequenceKeypoint(0.71, 1),
        new NumberSequenceKeypoint(0.89, 0.76),
        new NumberSequenceKeypoint(1, 0),
      ]),
    },
    frame,
  );
  return frame;
}
