// Interfaz de la partida (docs/direccion-arte.md, sección 8), en tarjetas de papel:
//   arriba al centro   DÍA/NOCHE N, el reloj y el tiempo que queda; abajo, la carta del día y
//                      las condiciones de la noche
//   arriba izquierda   dinero, mochila, las 8 cosas de Sol (las entregadas, llenas), lo que cargas
//                      (objetos perdidos, una parte del refugio, el bulto de alguien) y el bote
//   arriba derecha     vida (la barra de Roblox está apagada), grietas y racha
//   abajo              avisos (sobre la barra de herramientas) y el detector (de color según la
//                      rareza desde el nivel 2)
// Encima de todo: grietas dibujadas en la pantalla y el aviso de quemadura del día que no termina.
import {
  HttpService,
  Lighting,
  Players,
  TweenService,
  Workspace,
} from '@rbxts/services';
import { isTenFoot, rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts, TextSizes } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { type DigResult, Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { SystemLines } from 'game/shared/story/SystemLines';
import {
  onPlayerChanged,
  onWorldChanged,
  readPlayer,
  readWorld,
} from 'game/shared/WorldState';

const HUD_LINES = SystemLines.hud;

const TIER_COLOR: Record<string, Color3> = {
  loose: Color3.fromRGB(110, 200, 140),
  common: Color3.fromRGB(110, 200, 140),
  uncommon: Color3.fromRGB(110, 160, 240),
  rare: Color3.fromRGB(190, 120, 240),
  lost: Color3.fromRGB(240, 190, 70),
};

const CRACK_CORNERS: [
  x: number,
  y: number,
  rotation: number,
][] = [
  [
    0,
    0,
    35,
  ],
  [
    1,
    0,
    145,
  ],
  [
    0,
    1,
    -35,
  ],
  [
    1,
    1,
    -145,
  ],
  [
    0.5,
    0,
    90,
  ],
];

interface HudElements {
  phase: Frame;
  sun: Frame;
  moon: Frame;
  title: TextLabel;
  clock: TextLabel;
  infoCard: Frame;
  info: TextLabel;
  money: TextLabel;
  bag: TextLabel;
  solDots: Frame[];
  extra: TextLabel;
  heart: Frame;
  hpFill: Frame;
  cracks: Frame;
  cracksKey: string;
  streak: TextLabel;
  detector: Frame;
  detectorFill: Frame;
  toasts: Frame;
  screenCracks: Frame;
  burn: Frame;
}

// Formatea la hora actual de Lighting (ej. "21:05").
function formatClockTime(): string {
  const time = Lighting.ClockTime;
  const hours = math.floor(time);
  const minutes = math.floor((time % 1) * 60);
  return string.format('%d:%02d', hours, minutes);
}

// Línea de la tarjeta de arriba a la izquierda: un símbolo "$" o un icono de Ui.icon ("bag") y su texto.
function createStatLine(
  parent: Instance,
  order: number,
  iconKind: '$' | Ui.IconKind,
  iconColor: Color3,
): TextLabel {
  const row = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, 0, 0, 22),
      BackgroundTransparency: 1,
      LayoutOrder: order,
    },
    parent,
  );
  if (iconKind === '$') {
    Ui.label(
      {
        Text: '$',
        Size: UDim2.fromOffset(20, 22),
        TextColor3: iconColor,
        FontFace: Fonts.bodyBold,
      },
      row,
    );
  } else {
    const icon = Ui.icon(iconKind, 17, iconColor, row);
    icon.Position = UDim2.fromOffset(10, 11);
  }
  return Ui.label(
    {
      Size: new UDim2(1, -26, 1, 0),
      Position: UDim2.fromOffset(26, 0),
      TextXAlignment: Enum.TextXAlignment.Left,
      TextScaled: false,
      TextSize: TextSizes.body,
      FontFace: Fonts.bodyBold,
    },
    row,
  );
}

// Grietas en la pantalla: una línea quebrada por grieta, saliendo desde las esquinas.
function drawScreenCracks(container: Frame, count: number) {
  container.ClearAllChildren();
  const total = math.min(count, CRACK_CORNERS.size());
  for (let i = 0; i < total; i++) {
    const [x, y, rotation] = CRACK_CORNERS[i];
    for (let step = 0; step <= 3; step++) {
      const dirX = x === 1 ? -1 : 1;
      const dirY = y === 1 ? -1 : 1;
      const segment = Ui.make(
        'Frame',
        {
          AnchorPoint: new Vector2(0, 0.5),
          Position: new UDim2(x, dirX * step * 38, y, dirY * step * 30),
          Size: UDim2.fromOffset(60 - step * 8, 2),
          Rotation: rotation + (step % 2 === 0 ? 14 : -18),
          BackgroundColor3: Color3.fromRGB(255, 255, 255),
          BackgroundTransparency: 0.35,
          BorderSizePixel: 0,
          Active: false,
        },
        container,
      );
      Ui.make(
        'UIStroke',
        {
          Color: Color3.fromRGB(40, 0, 20),
          Thickness: 1,
          Transparency: 0.4,
        },
        segment,
      );
    }
  }
}

// Decodifica la lista JSON de ids de objetos perdidos que carga el jugador.
function readCarriedIds(player: Player): string[] {
  const raw = readPlayer(player, 'Carried') ?? '[]';
  const [ok, decoded] = pcall(() => {
    return HttpService.JSONDecode(raw);
  });
  if (!ok || !typeIs(decoded, 'table')) {
    return [];
  }
  const ids: string[] = [];
  for (const [, value] of pairs(decoded as Record<number, unknown>)) {
    if (typeIs(value, 'string')) {
      ids.push(value);
    }
  }
  return ids;
}

// Construye todas las tarjetas del HUD y la capa de superposición.
function buildHud(gui: ScreenGui, overlay: ScreenGui): HudElements {
  const tenFoot = isTenFoot();

  // Tarjeta central: fase, día/noche y reloj
  const phase = Ui.card(
    {
      Size: UDim2.fromOffset(330, 58),
      Position: new UDim2(0.5, 0, 0, tenFoot ? 14 : 8),
      AnchorPoint: new Vector2(0.5, 0),
    },
    gui,
  );
  Ui.fitToScreen(phase);

  const sun = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(30, 30),
      Position: new UDim2(0, 14, 0.5, 0),
      AnchorPoint: new Vector2(0, 0.5),
      BackgroundColor3: Colors.butter,
    },
    phase,
  );
  Ui.round(sun, 0, 0.5);
  Ui.outline(sun, Colors.ink, 2);

  const moon = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(30, 30),
      Position: new UDim2(0, 14, 0.5, 0),
      AnchorPoint: new Vector2(0, 0.5),
      BackgroundColor3: Colors.moon,
      Visible: false,
    },
    phase,
  );
  Ui.round(moon, 0, 0.5);
  const bite = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(24, 24),
      Position: UDim2.fromOffset(11, -3),
      BackgroundColor3: Colors.night,
    },
    moon,
  );
  Ui.round(bite, 0, 0.5);

  const title = Ui.label(
    {
      Size: new UDim2(1, -66, 0, 28),
      Position: UDim2.fromOffset(56, 6),
      FontFace: Fonts.title,
      TextXAlignment: Enum.TextXAlignment.Left,
    },
    phase,
  );
  const clock = Ui.label(
    {
      Size: new UDim2(1, -66, 0, 16),
      Position: UDim2.fromOffset(56, 35),
      FontFace: Fonts.bodyBold,
      TextXAlignment: Enum.TextXAlignment.Left,
      TextColor3: Colors.inkSoft,
    },
    phase,
  );
  const infoCard = Ui.card(
    {
      Size: new UDim2(1, 20, 0, 26),
      Position: new UDim2(0.5, 0, 1, 8),
      AnchorPoint: new Vector2(0.5, 0),
      BackgroundColor3: Colors.pink,
      Visible: false,
    },
    phase,
  );
  const info = Ui.label(
    {
      Size: new UDim2(1, -16, 1, -6),
      Position: UDim2.fromOffset(8, 3),
      FontFace: Fonts.bodyBold,
    },
    infoCard,
  );

  // Tarjeta izquierda: dinero, mochila, objetos de Sol y lo que cargas
  const stats = Ui.card(
    {
      Size: UDim2.fromOffset(250, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
      Position: tenFoot ? UDim2.fromOffset(24, 16) : UDim2.fromOffset(10, 10),
    },
    gui,
  );
  Ui.fitToScreen(stats);
  Ui.padding(stats, 10, 10, 8, 8);
  Ui.listLayout(stats, 4);

  const money = createStatLine(stats, 1, '$', Colors.warn);
  const bag = createStatLine(stats, 2, 'bag', Colors.inkSoft);

  const solRow = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, 0, 0, 22),
      BackgroundTransparency: 1,
      LayoutOrder: 3,
    },
    stats,
  );
  Ui.label(
    {
      Text: HUD_LINES.solShort,
      Size: UDim2.fromOffset(36, 22),
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.title,
      TextColor3: Colors.warn,
    },
    solRow,
  );
  const solDots: Frame[] = [];
  for (let i = 0; i < Config.LOST_ITEMS.size(); i++) {
    const dot = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(16, 16),
        Position: UDim2.fromOffset(40 + i * 22, 3),
        BackgroundColor3: Colors.paperDim,
      },
      solRow,
    );
    Ui.round(dot, 0, 0.5);
    Ui.outline(dot, Colors.ink, 1.5);
    solDots.push(dot);
  }

  const extra = Ui.label(
    {
      Size: new UDim2(1, 0, 0, 0),
      AutomaticSize: Enum.AutomaticSize.Y,
      LayoutOrder: 4,
      TextScaled: false,
      TextSize: TextSizes.small,
      TextWrapped: true,
      TextXAlignment: Enum.TextXAlignment.Left,
      TextColor3: Colors.inkSoft,
      Visible: false,
    },
    stats,
  );

  // Tarjeta derecha: vida, grietas y racha
  const vitals = Ui.card(
    {
      Size: UDim2.fromOffset(210, 62),
      Position: tenFoot ? new UDim2(1, -24, 0, 16) : new UDim2(1, -10, 0, 10),
      AnchorPoint: new Vector2(1, 0),
    },
    gui,
  );
  Ui.fitToScreen(vitals);

  const heart = Ui.icon('heart', 22, Colors.rose, vitals);
  heart.Position = UDim2.fromOffset(21, 18);

  const bar = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, -52, 0, 14),
      Position: UDim2.fromOffset(40, 11),
      BackgroundColor3: Colors.paperDim,
    },
    vitals,
  );
  Ui.round(bar, 0, 1);
  Ui.outline(bar, Colors.ink, 1.5);

  const hpFill = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: Colors.rose,
      BorderSizePixel: 0,
    },
    bar,
  );
  Ui.round(hpFill, 0, 1);

  const cracks = Ui.make(
    'Frame',
    {
      Size: new UDim2(0.5, -8, 0, 22),
      Position: UDim2.fromOffset(10, 34),
      BackgroundTransparency: 1,
    },
    vitals,
  );
  Ui.make(
    'UIListLayout',
    {
      FillDirection: Enum.FillDirection.Horizontal,
      Padding: new UDim(0, 3),
      VerticalAlignment: Enum.VerticalAlignment.Center,
      SortOrder: Enum.SortOrder.LayoutOrder,
    },
    cracks,
  );

  const streak = Ui.label(
    {
      Size: new UDim2(0.5, -8, 0, 18),
      Position: new UDim2(0.5, 0, 0, 36),
      TextXAlignment: Enum.TextXAlignment.Right,
      TextColor3: Colors.inkSoft,
      FontFace: Fonts.bodyBold,
    },
    vitals,
  );

  // Avisos y detector, sobre la barra de herramientas
  const toasts = Ui.make(
    'Frame',
    {
      Size: UDim2.fromOffset(420, 220),
      Position: new UDim2(0.5, 0, 1, tenFoot ? -160 : -128),
      AnchorPoint: new Vector2(0.5, 1),
      BackgroundTransparency: 1,
      Interactable: false,
    },
    gui,
  );
  Ui.fitToScreen(toasts);
  Ui.make(
    'UIListLayout',
    {
      VerticalAlignment: Enum.VerticalAlignment.Bottom,
      SortOrder: Enum.SortOrder.LayoutOrder,
      Padding: new UDim(0, 6),
    },
    toasts,
  );

  const detector = Ui.card(
    {
      Size: UDim2.fromOffset(240, 30),
      Position: new UDim2(0.5, 0, 1, tenFoot ? -114 : -96),
      AnchorPoint: new Vector2(0.5, 1),
      Visible: false,
    },
    gui,
  );
  Ui.fitToScreen(detector);
  Ui.label(
    {
      Text: HUD_LINES.detector,
      Size: UDim2.fromOffset(80, 30),
      Position: UDim2.fromOffset(10, 0),
      TextXAlignment: Enum.TextXAlignment.Left,
      FontFace: Fonts.bodyBold,
    },
    detector,
  );
  const track = Ui.make(
    'Frame',
    {
      Size: new UDim2(1, -104, 0, 12),
      Position: new UDim2(0, 92, 0.5, 0),
      AnchorPoint: new Vector2(0, 0.5),
      BackgroundColor3: Colors.paperDim,
    },
    detector,
  );
  Ui.round(track, 0, 1);
  const detectorFill = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(0, 1),
      BackgroundColor3: TIER_COLOR.common,
      BorderSizePixel: 0,
    },
    track,
  );
  Ui.round(detectorFill, 0, 1);

  // Capa de superposición: grietas en la pantalla y quemadura solar
  const screenCracks = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundTransparency: 1,
      Active: false,
      Interactable: false,
    },
    overlay,
  );
  const burn = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: Color3.fromRGB(255, 150, 60),
      BackgroundTransparency: 0.82,
      BorderSizePixel: 0,
      Active: false,
      Interactable: false,
      Visible: false,
    },
    overlay,
  );
  Ui.label(
    {
      Text: HUD_LINES.burning,
      Size: new UDim2(1, 0, 0, 30),
      Position: new UDim2(0, 0, 0.2, 0),
      TextColor3: Colors.paper,
      FontFace: Fonts.title,
      TextStrokeTransparency: 0.3,
      TextStrokeColor3: Colors.ink,
    },
    burn,
  );

  return {
    phase,
    sun,
    moon,
    title,
    clock,
    infoCard,
    info,
    money,
    bag,
    solDots,
    extra,
    heart,
    hpFill,
    cracks,
    cracksKey: '',
    streak,
    detector,
    detectorFill,
    toasts,
    screenCracks,
    burn,
  };
}

export function startHud() {
  const player = Players.LocalPlayer;
  const gui = Ui.screenGui('Hud');
  const overlay = Ui.screenGui('HudOverlay', true);
  overlay.DisplayOrder = -1;

  const ui = buildHud(gui, overlay);

  let detectorIntensity = 0;
  let detectorTier: string | undefined;
  let toastCount = 0;

  // Aviso breve sobre la barra de herramientas. `accent` pinta la tira de la izquierda.
  const showToast = (text: string, accent?: Color3) => {
    Ui.waitForFonts();
    toastCount += 1;
    const card = Ui.card(
      {
        Size: new UDim2(1, 0, 0, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        LayoutOrder: toastCount,
      },
      ui.toasts,
    );
    Ui.make(
      'Frame',
      {
        Size: new UDim2(0, 6, 1, 0),
        BackgroundColor3: accent ?? Colors.lavender,
        BorderSizePixel: 0,
      },
      card,
    );
    const label = Ui.label(
      {
        Text: text,
        Size: new UDim2(1, -24, 0, 0),
        AutomaticSize: Enum.AutomaticSize.Y,
        Position: UDim2.fromOffset(16, 0),
        TextScaled: false,
        TextSize: TextSizes.body,
        TextWrapped: true,
        TextXAlignment: Enum.TextXAlignment.Left,
      },
      card,
    );
    Ui.padding(label, 0, 0, 7, 7);

    const scale = Ui.make(
      'UIScale',
      {
        Scale: 0.85,
      },
      card,
    );
    TweenService.Create(scale, new TweenInfo(0.2, Enum.EasingStyle.Back), {
      Scale: 1,
    }).Play();
    task.delay(4.5, () => {
      const out = TweenService.Create(scale, new TweenInfo(0.15), {
        Scale: 0,
      });
      out.Completed.Connect(() => {
        return card.Destroy();
      });
      out.Play();
    });

    const frames: Frame[] = [];
    for (const child of ui.toasts.GetChildren()) {
      if (child.IsA('Frame')) {
        frames.push(child);
      }
    }
    if (frames.size() > 4) {
      frames[0].Destroy();
    }
  };

  const onDigResult = (result: DigResult) => {
    if (result.kind === 'progress') {
      rumble(0.22, 0.06, false);
      showToast(HUD_LINES.digging(result.hits, result.need), Colors.sky);
    } else if (result.kind === 'empty') {
      rumble(0.14, 0.05, false);
      showToast(HUD_LINES.empty, Colors.paperDim);
    } else if (result.kind === 'dug') {
      rumble(0.14, 0.05, false);
      showToast(HUD_LINES.dug, Colors.paperDim);
    } else if (result.kind === 'common') {
      const isRare = result.tier === 'rare';
      rumble(isRare ? 0.42 : 0.3, 0.11, isRare);
      showToast(
        HUD_LINES.found(result.name, Ui.money(result.value)),
        TIER_COLOR[result.tier] ?? TIER_COLOR.common,
      );
    } else if (result.kind === 'lost') {
      Sfx.play('ui.lost', {
        volume: 0.7,
      });
      rumble(0.65, 0.25, true);
      showToast(HUD_LINES.lost(result.name), TIER_COLOR.lost);
      if (result.desc !== '') {
        showToast(result.desc, Colors.butter);
      }
    } else if (result.kind === 'bagfull') {
      Sfx.play('bag.full', {
        volume: 0.6,
      });
      rumble(0.45, 0.14, true);
      showToast(HUD_LINES.bagfull, Colors.danger);
    }
  };

  const refresh = () => {
    const phase = readWorld('Phase');
    const day = readWorld('DayNumber') ?? 1;
    const ends = readWorld('PhaseEnds');
    const leftSeconds =
      ends !== undefined
        ? math.max(0, math.floor(ends - Workspace.GetServerTimeNow()))
        : 0;
    const isNight = phase === 'Night';
    const isDusk = readWorld('Dusk') === true;

    // Fase: el papel se oscurece de noche y se entibia al atardecer
    let phaseBg = Colors.paper;
    if (isNight) {
      phaseBg = Colors.night;
    } else if (isDusk) {
      phaseBg = Colors.peach;
    }
    ui.phase.BackgroundColor3 = phaseBg;
    ui.title.TextColor3 = isNight ? Colors.moon : Colors.ink;
    const phaseTitle = isNight ? HUD_LINES.night(day) : HUD_LINES.day(day);
    ui.title.Text = isDusk ? `${phaseTitle}  ·  ${HUD_LINES.dusk}` : phaseTitle;
    ui.clock.TextColor3 = isNight ? Colors.lavender : Colors.inkSoft;
    ui.clock.Text = string.format(
      '%s   ·   %d:%02d',
      formatClockTime(),
      math.floor(leftSeconds / 60),
      leftSeconds % 60,
    );
    ui.sun.Visible = !isNight;
    ui.moon.Visible = isNight;
    ui.sun.BackgroundColor3 = isDusk
      ? Color3.fromRGB(255, 150, 120)
      : Colors.butter;

    const dayEvent = readWorld('DayEvent');
    const eventCard =
      dayEvent !== undefined ? EventCopy.cards[dayEvent] : undefined;
    const nightMods = readWorld('NightModText');
    const infoParts: string[] = [];
    if (eventCard) {
      infoParts.push(eventCard.name);
    }
    if (nightMods !== undefined && nightMods !== '') {
      infoParts.push(nightMods);
    }
    ui.info.Text = infoParts.join('   ·   ');
    ui.infoCard.Visible = infoParts.size() > 0;

    // Lo tuyo: dinero, mochila, objetos de Sol y lo que cargas
    ui.money.Text = Ui.money(readPlayer(player, 'Money') ?? 0);
    const bagCount = readPlayer(player, 'BagCount') ?? 0;
    const bagCap = readPlayer(player, 'BagCap') ?? 0;
    const bagValue = readPlayer(player, 'BagValue') ?? 0;
    ui.bag.Text = HUD_LINES.bagShort(bagCount, bagCap, Ui.money(bagValue));

    const delivered = readWorld('Delivered') ?? 0;
    ui.solDots.forEach((dot, index) => {
      dot.BackgroundColor3 =
        index < delivered ? Colors.butter : Colors.paperDim;
    });

    const extraLines: string[] = [];
    const carriedIds = readCarriedIds(player);
    if (carriedIds.size() > 0) {
      const names = carriedIds.map((id) => {
        return Config.getLostItem(id)?.name ?? id;
      });
      extraLines.push(HUD_LINES.carrying(names.join(', ')));
    }
    const carryPart = readPlayer(player, 'CarryPart');
    if (carryPart !== undefined && carryPart in Config.REFUGE_PARTS) {
      const partDef = Config.REFUGE_PARTS[carryPart as Config.RefugePartId];
      extraLines.push(HUD_LINES.carryPart(partDef.name));
    }
    if (readPlayer(player, 'CarryBundle') !== undefined) {
      extraLines.push(HUD_LINES.carryBundle);
    }
    const pot = readWorld('Pot') ?? 0;
    if (pot > 0) {
      extraLines.push(HUD_LINES.pot(Ui.money(pot)));
    }
    ui.extra.Text = extraLines.join('\n');
    ui.extra.Visible = extraLines.size() > 0;

    // Vida, grietas y racha
    const humanoid = player.Character?.FindFirstChildOfClass('Humanoid');
    const hp =
      humanoid && humanoid.MaxHealth > 0
        ? math.clamp(humanoid.Health / humanoid.MaxHealth, 0, 1)
        : 0;
    ui.hpFill.Size = UDim2.fromScale(hp, 1);
    ui.hpFill.BackgroundColor3 = hp < 0.3 ? Colors.danger : Colors.rose;
    Ui.tintIcon(
      ui.heart,
      hp < 0.3 && os.clock() % 0.6 < 0.3 ? Colors.danger : Colors.rose,
    );

    const grietas = readPlayer(player, 'Grietas') ?? 0;
    const grietasMax = math.max(1, readPlayer(player, 'GrietasMax') ?? 0);
    const cracksKey = `${grietas}/${grietasMax}`;
    if (ui.cracksKey !== cracksKey) {
      ui.cracksKey = cracksKey;
      for (const child of ui.cracks.GetChildren()) {
        if (child.IsA('GuiObject')) {
          child.Destroy();
        }
      }
      for (let i = 1; i <= grietasMax; i++) {
        const diamond = Ui.icon('diamond', 14, Colors.rose, ui.cracks);
        diamond.LayoutOrder = i;
        if (i > grietas) {
          Ui.tintIcon(diamond, Colors.inkSoft, 0.65);
        }
      }
    }
    ui.streak.Text = HUD_LINES.streak(readPlayer(player, 'Streak') ?? 0);

    // Detector y quemadura solar
    ui.detector.Visible = detectorIntensity > 0;
    ui.detectorFill.Size = UDim2.fromScale(detectorIntensity, 1);
    ui.detectorFill.BackgroundColor3 =
      (detectorTier !== undefined ? TIER_COLOR[detectorTier] : undefined) ??
      TIER_COLOR.common;
    ui.burn.Visible = readPlayer(player, 'Burning') === true;
  };

  Remotes.Notify.onClient((text) => {
    showToast(text);
    Sfx.play('ui.toast', {
      volume: 0.12,
      vary: 0.05,
    });
  });
  Remotes.DigResult.onClient(onDigResult);
  Remotes.Detector.onClient((reading) => {
    const value = reading.intensity;
    // biome-ignore lint/suspicious/noSelfCompare: check for NaN
    detectorIntensity = value === value ? math.clamp(value, 0, 1) : 0;
    detectorTier =
      reading.tier !== undefined && reading.tier in TIER_COLOR
        ? reading.tier
        : undefined;
  });

  let previousGrietas = readPlayer(player, 'Grietas') ?? 0;
  onPlayerChanged(player, 'Grietas', (value) => {
    const grietas = value ?? 0;
    if (grietas > previousGrietas) {
      rumble(0.6, 0.22, true);
    }
    previousGrietas = grietas;
    drawScreenCracks(ui.screenCracks, grietas);
  });
  drawScreenCracks(ui.screenCracks, previousGrietas);

  // Pitido del detector: más rápido y agudo cuanto más cerca (más grave con algo de Sol cerca)
  task.spawn(() => {
    for (;;) {
      if (detectorIntensity > 0) {
        const baseSpeed = detectorTier === 'lost' ? 0.75 : 0.95;
        Sfx.play('detector', {
          volume: 0.35,
          speed: baseSpeed + detectorIntensity * 0.6,
        });
        if (detectorIntensity >= 0.35) {
          rumble(detectorIntensity * 0.22, 0.04, detectorTier === 'lost');
        }
        task.wait(1.2 - detectorIntensity);
      } else {
        task.wait(0.2);
      }
    }
  });

  // Sonidos del ciclo: campanada al atardecer, golpe grave al anochecer
  onWorldChanged('Dusk', (dusk) => {
    if (dusk === true) {
      Sfx.play('ui.dusk', {
        volume: 0.5,
      });
    }
  });
  onWorldChanged('Phase', (phase) => {
    if (phase === 'Night') {
      Sfx.play('ui.night', {
        volume: 0.6,
      });
    }
  });

  task.spawn(() => {
    for (;;) {
      refresh();
      task.wait(0.2);
    }
  });
}
