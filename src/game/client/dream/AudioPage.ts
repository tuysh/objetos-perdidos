import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { album as text } from 'game/shared/story/Dream';
import type { Film } from './Film';
import { CHANNELS, type Channel, type Mix } from './Mix';
import type { SoundHints } from './SoundHints';

function volume(body: ScrollingFrame, mix: Mix, key: Channel, order: number) {
  const row = Ui.card(
    {
      Name: `Volume_${key}`,
      LayoutOrder: order,
      Size: new UDim2(1, 0, 0, 88),
      BackgroundColor3: Colors.paper,
    },
    body,
  );
  const label = Ui.label(
    {
      Name: 'Level',
      Size: new UDim2(1, -20, 0, 23),
      Position: UDim2.fromOffset(10, 6),
      FontFace: Fonts.bodyBold,
    },
    row,
  );
  const bars = Ui.make(
    'Frame',
    {
      Size: new UDim2(0.46, 0, 0, 15),
      Position: new UDim2(0.27, 0, 0, 48),
      BackgroundTransparency: 1,
    },
    row,
  );
  const steps: Frame[] = [];
  for (let i = 0; i < 4; i++) {
    const section = Ui.make(
      'Frame',
      {
        Position: UDim2.fromScale(i / 4 + 0.013, 0),
        Size: UDim2.fromScale(0.224, 1),
        BorderSizePixel: 0,
      },
      bars,
    );
    Ui.round(section, 4);
    steps.push(section);
  }
  function adjust(amount: number) {
    mix.adjust(key, amount);
    refresh();
  }
  const lower = Ui.button(
    text.lower,
    {
      Name: `${key}_down`,
      Position: UDim2.fromOffset(9, 34),
      Size: new UDim2(0.25, -8, 0, 44),
      BackgroundColor3: Colors.sky,
    },
    row,
    () => adjust(-25),
  );
  const raise = Ui.button(
    text.raise,
    {
      Name: `${key}_up`,
      Position: new UDim2(0.75, -1, 0, 34),
      Size: new UDim2(0.25, -8, 0, 44),
      BackgroundColor3: Colors.mint,
    },
    row,
    () => adjust(25),
  );
  lower.NextSelectionRight = raise;
  raise.NextSelectionLeft = lower;
  function refresh() {
    const level = mix.level(key);
    label.Text = `${text[key]}   ${level} %`;
    steps.forEach((step, i) => {
      step.BackgroundColor3 = 25 * (i + 1) <= level ? Colors.rose : Colors.paperDim;
    });
    lower.BackgroundColor3 = level === 0 ? Colors.paperDim : Colors.sky;
    raise.BackgroundColor3 = level === 100 ? Colors.paperDim : Colors.mint;
  }
  refresh();
  return refresh;
}

// Los controles se renuevan sin reconstruir la página ni perder el foco del mando.
export function audio(body: ScrollingFrame, mix: Mix, hints: SoundHints, film: Film) {
  const refresh = CHANNELS.map((key, i) => volume(body, mix, key, i + 1));
  const toggle = Ui.row(body, {
    grow: true,
    title: text.visual,
    description: text.direction,
    height: 96,
    order: 4,
    action: {
      name: 'ToggleHints',
      text: hints.enabled ? text.disable : text.enable,
      color: Colors.sky,
      onClick: () => {
        hints.enabled = !hints.enabled;
        hints.clear();
        const button = toggle.FindFirstChild('ToggleHints');
        if (button?.IsA('TextButton')) {
          button.Text = hints.enabled ? text.disable : text.enable;
        }
      },
    },
  });
  const filter = Ui.row(body, {
    grow: true,
    title: text.film,
    description: text.filmHelp,
    height: 94,
    order: 5,
    action: {
      name: 'Film',
      text: film.label(),
      color: Colors.lavender,
      onClick: () => {
        const button = filter.FindFirstChild('Film');
        if (button?.IsA('TextButton')) {
          button.Text = film.cycle();
        }
      },
    },
  });
  Ui.row(body, {
    grow: true,
    title: text.mix,
    description: text.personal,
    height: 80,
    order: 6,
    action: {
      name: 'ResetSound',
      text: text.reset,
      color: Colors.butter,
      onClick: () => {
        mix.reset();
        for (const draw of refresh) {
          draw();
        }
      },
    },
  });
}
