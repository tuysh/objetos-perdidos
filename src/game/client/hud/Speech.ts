// Lo que dice Eco en su globo (server/Companion cambia el texto y lo muestra): aquí se
// escribe letra por letra con su vocecita de juguete. El Eco hueco susurra.
import { Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';

const LETTER_DELAY_SECONDS = 0.035;
const VOICE_EVERY_LETTERS = 2;
const SPACE_CODEPOINT = 32;

function watchSpeechBillboard(gui: BillboardGui) {
  const label = gui.WaitForChild('Text', 5);
  if (!label || !label.IsA('TextLabel')) {
    return;
  }

  const head = gui.Parent;
  const model = gui.FindFirstAncestorOfClass('Model');
  let token = 0;

  const playTypewriter = () => {
    token += 1;
    const currentToken = token;
    if (!gui.Enabled || !head) {
      return;
    }

    const soundParent =
      head.IsA('BasePart') || head.IsA('Attachment') ? head : undefined;
    const isHollow =
      model !== undefined &&
      model.FindFirstChildOfClass('Humanoid') === undefined;
    const text = label.ContentText;
    const [utf8Count] = utf8.len(text);
    const totalLetters = utf8Count !== false ? utf8Count : text.size();

    label.MaxVisibleGraphemes = 0;
    task.spawn(() => {
      let index = 0;
      for (const [, code] of utf8.codes(text)) {
        if (token !== currentToken) {
          return;
        }
        index += 1;
        label.MaxVisibleGraphemes = index;
        if (
          soundParent &&
          index % VOICE_EVERY_LETTERS === 1 &&
          code !== SPACE_CODEPOINT
        ) {
          Sfx.at(soundParent, isHollow ? 'voice.otro' : 'voice.eco', {
            volume: isHollow ? 0.35 : 0.45,
            vary: 0.08,
            minDistance: 4,
            maxDistance: 40,
          });
        }
        task.wait(LETTER_DELAY_SECONDS);
      }
      if (token === currentToken && index >= totalLetters) {
        label.MaxVisibleGraphemes = -1;
      }
    });
  };

  label.GetPropertyChangedSignal('Text').Connect(playTypewriter);
  gui.GetPropertyChangedSignal('Enabled').Connect(playTypewriter);
}

export function startSpeech() {
  Workspace.DescendantAdded.Connect((descendant) => {
    if (descendant.IsA('BillboardGui') && descendant.Name === 'Speech') {
      task.spawn(watchSpeechBillboard, descendant);
    }
  });
  for (const descendant of Workspace.GetDescendants()) {
    if (descendant.IsA('BillboardGui') && descendant.Name === 'Speech') {
      task.spawn(watchSpeechBillboard, descendant);
    }
  }
}
