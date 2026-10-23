// Sol (una cosa) se desespera y se comunica por mensajes falsos de chat o susurros en pantalla.
import { HttpService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { SolAmbient } from 'game/shared/story/SolAmbient';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

const ACCENT_UPPER: [
  lower: string,
  upper: string,
][] = [
  [
    'á',
    'Á',
  ],
  [
    'é',
    'É',
  ],
  [
    'í',
    'Í',
  ],
  [
    'ó',
    'Ó',
  ],
  [
    'ú',
    'Ú',
  ],
  [
    'ñ',
    'Ñ',
  ],
];

// Pasa un texto a mayúsculas conservando las tildes y la eñe en español.
function toSpanishUpper(text: string): string {
  let result = text.upper();
  for (const [lower, upper] of ACCENT_UPPER) {
    result = string.gsub(result, lower, upper)[0];
  }
  return result;
}

// Devuelve los nombres de los objetos perdidos que aún no se han entregado a Sol.
function getMissingItemNames(): string[] {
  const deliveredSet = new Set<string>();
  const raw = readWorld('DeliveredIds') ?? '[]';
  const [ok, decoded] = pcall(() => {
    return HttpService.JSONDecode(raw);
  });
  if (ok && typeIs(decoded, 'table')) {
    for (const [key, value] of pairs(decoded as Record<string, unknown>)) {
      deliveredSet.add(typeIs(value, 'string') ? value : tostring(key));
    }
  }
  const missing: string[] = [];
  for (const item of Config.LOST_ITEMS) {
    if (!deliveredSet.has(item.id)) {
      missing.push(item.name);
    }
  }
  return missing;
}

function pickRandom<T>(rng: Random, list: readonly T[]): T {
  return list[rng.NextInteger(0, list.size() - 1)];
}

// Elige y arma una línea de Sol según el día y cuántos objetos faltan.
function composeSolLine(rng: Random): string {
  const missing = getMissingItemNames();
  if (missing.size() === 0) {
    return SolAmbient.silence;
  }
  const day = readWorld('DayNumber') ?? 1;
  const found = readWorld('Delivered') ?? 0;
  const desperation = (day - 1) * 0.25 + (missing.size() / 8) * 0.4;
  const itemName =
    missing.size() > 0 ? pickRandom(rng, missing) : SolAmbient.fallbackItem;
  let tier = SolAmbient.early;
  if (desperation > 1.1) {
    tier = SolAmbient.late;
  } else if (desperation > 0.5 || found > 0) {
    tier = SolAmbient.mid;
  }
  const template = pickRandom(rng, tier);
  if (tier === SolAmbient.late) {
    return string.gsub(template, '%%s', toSpanishUpper(itemName))[0];
  }
  return string.gsub(template, '%%s', itemName)[0];
}

export function startSolMessages() {
  const rng = new Random();

  task.spawn(() => {
    const gui = Ui.screenGui('SolMessages', true);
    gui.DisplayOrder = 40;

    const chat = Ui.label(
      {
        TextColor3: new Color3(1, 1, 1),
        Size: new UDim2(0.5, 0, 0, 24),
        Position: UDim2.fromOffset(12, 56),
        TextXAlignment: Enum.TextXAlignment.Left,
        RichText: true,
        TextScaled: false,
        TextSize: 18,
        FontFace: Fonts.bodyBold,
        TextStrokeTransparency: 0.5,
        TextTransparency: 1,
        TextStrokeColor3: new Color3(0, 0, 0),
      },
      gui,
    );
    const whisper = Ui.label(
      {
        Size: new UDim2(0.8, 0, 0, 36),
        Position: UDim2.fromScale(0.5, 0.3),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.hand,
        TextColor3: Color3.fromRGB(255, 220, 200),
        TextScaled: false,
        TextSize: 28,
        TextTransparency: 1,
        TextStrokeTransparency: 1,
      },
      gui,
    );

    const showChatLine = (text: string) => {
      chat.Text = `<font color="#ffd24a">[Sol]:</font> ${text}`;
      chat.TextTransparency = 0;
      chat.TextStrokeTransparency = 0.5;
      task.delay(6, () => {
        TweenService.Create(chat, new TweenInfo(1.5), {
          TextTransparency: 1,
          TextStrokeTransparency: 1,
        }).Play();
      });
    };

    const showAmbient = (text: string, desperate: boolean) => {
      if (rng.NextNumber() < 0.5) {
        showChatLine(text);
      } else {
        whisper.Text = string.gsub(text, '<.->', '')[0];
        whisper.TextTransparency = 0.55;
        whisper.TextColor3 = desperate
          ? Color3.fromRGB(255, 120, 100)
          : Color3.fromRGB(255, 220, 200);
        task.delay(4, () => {
          TweenService.Create(whisper, new TweenInfo(2), {
            TextTransparency: 1,
          }).Play();
        });
      }
    };

    let lastDelivered = readWorld('Delivered') ?? 0;
    onWorldChanged('Delivered', (value) => {
      const delivered = value ?? 0;
      if (delivered > lastDelivered) {
        task.delay(2, () => {
          showChatLine(pickRandom(rng, SolAmbient.onFound));
        });
      }
      lastDelivered = delivered;
    });

    task.wait(rng.NextNumber(50, 90));
    for (;;) {
      const day = readWorld('DayNumber') ?? 1;
      const text = composeSolLine(rng);
      showAmbient(text, text === text.upper());
      // Más a menudo según pasan los días
      const scale = math.max(0.5, 1 - (day - 1) * 0.1);
      task.wait(rng.NextNumber(70, 140) * scale);
    }
  });
}
