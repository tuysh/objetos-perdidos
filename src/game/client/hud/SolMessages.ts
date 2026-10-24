// Sol (una cosa) se desespera y se comunica por mensajes falsos de chat o susurros en pantalla.
// Cada 70-140 s (más seguido según pasan los días) dice una línea de SolAmbient: más desesperada
// cuantos más días pasan y más cosas faltan. Al entregarle algo, dice una de SolAmbient.onFound.
import { HttpService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { SolAmbient } from 'game/shared/story/SolAmbient';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

const WHISPER_COLOR = Color3.fromRGB(255, 220, 200);
const DESPERATE_WHISPER_COLOR = Color3.fromRGB(255, 120, 100);
const CHAT_NAME_COLOR = '#ffd24a';
const CHAT_SECONDS = 6;
const WHISPER_SECONDS = 4;
const SPANISH_UPPERCASE: [lower: string, upper: string][] = [
  ['á', 'Á'],
  ['é', 'É'],
  ['í', 'Í'],
  ['ó', 'Ó'],
  ['ú', 'Ú'],
  ['ñ', 'Ñ'],
];

// string.upper no sabe de tildes ni de eñes.
function toSpanishUppercase(text: string): string {
  let result = text.upper();
  for (const [lower, upper] of SPANISH_UPPERCASE) {
    result = string.gsub(result, lower, upper)[0];
  }
  return result;
}

// El atributo DeliveredIds es una lista JSON con los ids que ya se entregaron.
function missingLostItemNames(): string[] {
  const delivered = new Set<string>();
  const [ok, decoded] = pcall(() => HttpService.JSONDecode(readWorld('DeliveredIds') ?? '[]'));
  if (ok && typeIs(decoded, 'table')) {
    for (const [key, value] of pairs(decoded as Record<string, unknown>)) {
      delivered.add(typeIs(value, 'string') ? value : tostring(key));
    }
  }
  return Config.LOST_ITEMS.filter((item) => !delivered.has(item.id)).map((item) => item.name);
}

// Modo difícil: con el 8.º objeto entregado Sol murió y ya no dice nada (silencio de la Fase 2).
function solIsDead(): boolean {
  return readWorld('HardPhase') !== undefined && (readWorld('Delivered') ?? 0) >= Config.LOST_ITEMS.size();
}

function pickRandom<T>(random: Random, list: readonly T[]): T {
  return list[random.NextInteger(0, list.size() - 1)];
}

// Elige una línea según qué tan desesperada está Sol y le pone el nombre de algo que falta
// (en mayúsculas si ya está muy desesperada).
function solLine(random: Random): { text: string; isDesperate: boolean } {
  const missing = missingLostItemNames();
  if (missing.size() === 0) {
    return { text: SolAmbient.silence, isDesperate: false };
  }
  const day = readWorld('DayNumber') ?? 1;
  const deliveredCount = readWorld('Delivered') ?? 0;
  const desperation = (day - 1) * 0.25 + (missing.size() / 8) * 0.4;
  const itemName = pickRandom(random, missing);

  if (desperation > 1.1) {
    const template = pickRandom(random, SolAmbient.late);
    return { text: string.gsub(template, '%%s', toSpanishUppercase(itemName))[0], isDesperate: true };
  }
  const lines = desperation > 0.5 || deliveredCount > 0 ? SolAmbient.mid : SolAmbient.early;
  return { text: string.gsub(pickRandom(random, lines), '%%s', itemName)[0], isDesperate: false };
}

class SolMessages {
  private readonly random = new Random();
  private readonly chat: TextLabel;
  private readonly whisper: TextLabel;

  constructor() {
    const gui = Ui.screenGui('SolMessages', true);
    gui.DisplayOrder = 40;

    // Arriba a la izquierda, como el chat de Roblox
    this.chat = Ui.label(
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
    // Letra a mano, tenue, en el centro de arriba
    this.whisper = Ui.label(
      {
        Size: new UDim2(0.8, 0, 0, 36),
        Position: UDim2.fromScale(0.5, 0.3),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.hand,
        TextColor3: WHISPER_COLOR,
        TextScaled: false,
        TextSize: 28,
        TextTransparency: 1,
        TextStrokeTransparency: 1,
      },
      gui,
    );
  }

  start() {
    let previousDelivered = readWorld('Delivered') ?? 0;
    onWorldChanged('Delivered', (value) => {
      const delivered = value ?? 0;
      if (delivered > previousDelivered) {
        task.delay(2, () => this.showChat(pickRandom(this.random, SolAmbient.onFound)));
      }
      previousDelivered = delivered;
    });

    task.spawn(() => this.speakForever());
  }

  private speakForever() {
    task.wait(this.random.NextNumber(50, 90));
    for (;;) {
      const line = solLine(this.random);
      if (this.random.NextNumber() < 0.5) {
        this.showChat(line.text);
      } else {
        this.showWhisper(line.text, line.isDesperate);
      }
      // Más a menudo según pasan los días
      const day = readWorld('DayNumber') ?? 1;
      const pace = math.max(0.5, 1 - (day - 1) * 0.1);
      task.wait(this.random.NextNumber(70, 140) * pace);
    }
  }

  private showChat(text: string) {
    if (solIsDead()) {
      return;
    }
    this.chat.Text = `<font color="${CHAT_NAME_COLOR}">[Sol]:</font> ${text}`;
    this.chat.TextTransparency = 0;
    this.chat.TextStrokeTransparency = 0.5;
    task.delay(CHAT_SECONDS, () => {
      TweenService.Create(this.chat, new TweenInfo(1.5), {
        TextTransparency: 1,
        TextStrokeTransparency: 1,
      }).Play();
    });
  }

  // El susurro no admite etiquetas de texto enriquecido: se quitan.
  private showWhisper(text: string, isDesperate: boolean) {
    if (solIsDead()) {
      return;
    }
    this.whisper.Text = string.gsub(text, '<.->', '')[0];
    this.whisper.TextTransparency = 0.55;
    this.whisper.TextColor3 = isDesperate ? DESPERATE_WHISPER_COLOR : WHISPER_COLOR;
    task.delay(WHISPER_SECONDS, () => {
      TweenService.Create(this.whisper, new TweenInfo(2), { TextTransparency: 1 }).Play();
    });
  }
}

export function startSolMessages() {
  new SolMessages().start();
}
