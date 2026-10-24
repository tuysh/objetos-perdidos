// Ciclo día/noche (docs/diseno-loop.md, sección 4): anima Lighting y publica la fase.
//   Las duraciones salen de Run.rules() (game/shared/Rules): en el modo normal el día 1 es de
//   DAY1_LENGTH, los demás de DAY_LENGTH y los últimos DUSK_WARNING s son el atardecer; la noche N
//   es de Config.nightLength(N) (× 1.5 con el modificador Noches largas). El modo difícil trae las suyas.
//   Reloj: el día va de 7:00 a 21:00 y la noche de 21:00 a 6:00. callTime se dispara a las 3:17.
// Los eventos pueden: acelerar el tiempo (setTimeScale), adelantar la noche (shortenDay) o
// quitarla (endlessDay: el día dura más y cuenta como noche sobrevivida).
//
// Publica en workspace: Phase · DayNumber · PhaseEnds (hora del servidor) · Dusk. El reloj se lee
// de Lighting.ClockTime.
import { Lighting, RunService, TweenService, Workspace } from '@rbxts/services';
import { Signal } from 'common/shared/Signal';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { type DayPhase, writeWorld } from 'game/shared/WorldState';

type Look = DayPhase | 'Dusk';
type TweenProps<T extends Instance> = Partial<ExtractMembers<T, Tweenable>>;

// Día dreamcore: pastel, sobresaturado, brillante pero legible (nunca quemado). Atardecer: rosa y naranja. Noche: azul casi negro.
const LIGHTING: Record<Look, TweenProps<Lighting>> = {
  Day: {
    Brightness: 1.5,
    Ambient: Color3.fromRGB(95, 85, 95),
    OutdoorAmbient: Color3.fromRGB(130, 120, 135),
    ColorShift_Top: Color3.fromRGB(255, 225, 235),
    EnvironmentDiffuseScale: 0.3,
    EnvironmentSpecularScale: 0,
  },
  Dusk: {
    Brightness: 1,
    Ambient: Color3.fromRGB(85, 65, 80),
    OutdoorAmbient: Color3.fromRGB(130, 90, 105),
    ColorShift_Top: Color3.fromRGB(255, 160, 140),
    EnvironmentDiffuseScale: 0.2,
    EnvironmentSpecularScale: 0,
  },
  Night: {
    Brightness: 0,
    Ambient: Color3.fromRGB(4, 6, 18),
    OutdoorAmbient: Color3.fromRGB(8, 12, 34),
    ColorShift_Top: Color3.fromRGB(0, 0, 0),
    EnvironmentDiffuseScale: 0.1,
    EnvironmentSpecularScale: 0,
  },
};
const ATMOSPHERE: Record<Look, TweenProps<Atmosphere>> = {
  Day: {
    Density: 0.32,
    Haze: 1.6,
    Glare: 0.1,
    Color: Color3.fromRGB(255, 220, 235),
    Decay: Color3.fromRGB(190, 220, 255),
  },
  Dusk: {
    Density: 0.38,
    Haze: 2.4,
    Glare: 0.3,
    Color: Color3.fromRGB(255, 170, 160),
    Decay: Color3.fromRGB(150, 110, 170),
  },
  Night: {
    Density: 0.42,
    Haze: 2.2,
    Glare: 0,
    Color: Color3.fromRGB(14, 20, 48),
    Decay: Color3.fromRGB(4, 6, 20),
  },
};
const GRADE: Record<Look, TweenProps<ColorCorrectionEffect>> = {
  Day: {
    Saturation: 0.3,
    Contrast: 0.05,
    Brightness: 0,
    TintColor: Color3.fromRGB(255, 245, 250),
  },
  Dusk: {
    Saturation: 0.15,
    Contrast: 0.1,
    Brightness: 0,
    TintColor: Color3.fromRGB(255, 215, 205),
  },
  Night: {
    Saturation: -0.35,
    Contrast: 0.12,
    Brightness: -0.02,
    TintColor: Color3.fromRGB(190, 205, 255),
  },
};
// Sueño: lo lejano se desenfoca (más de noche) y el sol de día echa rayos suaves
const FOCUS: Record<Look, TweenProps<DepthOfFieldEffect>> = {
  Day: {
    FarIntensity: 0.14,
    FocusDistance: 55,
    InFocusRadius: 60,
    NearIntensity: 0,
  },
  Dusk: {
    FarIntensity: 0.2,
    FocusDistance: 45,
    InFocusRadius: 50,
    NearIntensity: 0,
  },
  Night: {
    FarIntensity: 0.32,
    FocusDistance: 30,
    InFocusRadius: 35,
    NearIntensity: 0,
  },
};
const RAYS: Record<Look, TweenProps<SunRaysEffect>> = {
  Day: { Intensity: 0.04, Spread: 0.7 },
  Dusk: { Intensity: 0.07, Spread: 0.9 },
  Night: { Intensity: 0, Spread: 0.5 },
};

function setProps<T extends Instance>(instance: T, props: TweenProps<T>) {
  for (const [key, value] of pairs(props)) {
    (instance as unknown as Record<string, unknown>)[key as string] = value;
  }
}

function addToLighting<T extends PostEffect>(effect: T, name: string, props: TweenProps<T>): T {
  effect.Name = name;
  setProps(effect, props);
  effect.Parent = Lighting;
  return effect;
}

class DayNightCycle {
  readonly dayStarted = new Signal();
  readonly nightStarted = new Signal();
  readonly duskStarted = new Signal(); // aviso de atardecer (las condiciones se anuncian aquí)
  readonly callTime = new Signal(); // las 3:17 de la noche
  readonly endlessDayEnded = new Signal(); // el día que no termina acabó: cuenta como noche sobrevivida
  readonly falseDawnStarted = new Signal();
  readonly falseDawnEnded = new Signal();

  private phase: DayPhase = 'Day';
  private day = 0; // 1 = primer día; la noche N sigue al día N
  private readonly timeScales = new Map<string, number>(); // [clave] = multiplicador del tiempo
  private length = 0; // segundos de juego que dura la fase
  private elapsed = 0;
  private duskAt = math.huge;
  private dusk = false;
  private endless = false; // el día de hoy no tiene noche
  private isFalseDawn = false;
  private savedLatitude = Lighting.GeographicLatitude;
  private falseDawnThread?: thread;
  private restartRequested = false;
  private jump?: { day: number; phase: DayPhase }; // solo Studio: ver debugJump

  private atmosphere!: Atmosphere;
  private grade!: ColorCorrectionEffect;
  private focus!: DepthOfFieldEffect;
  private sunRays!: SunRaysEffect;

  start() {
    // Cielo: muchas estrellas; la luna nativa se oculta y la dibuja el cliente (Moon) en Config.MOON_DIRECTION.
    const sky = Lighting.FindFirstChildOfClass('Sky') ?? new Instance('Sky');
    sky.StarCount = 5000;
    sky.MoonTextureId = '';
    sky.MoonAngularSize = 0;
    sky.SunAngularSize = 30; // sol enorme y blando
    sky.CelestialBodiesShown = true;
    sky.Parent = Lighting;
    this.atmosphere = Lighting.FindFirstChildOfClass('Atmosphere') ?? new Instance('Atmosphere');
    this.atmosphere.Offset = 0.15;
    setProps(this.atmosphere, ATMOSPHERE.Day);
    this.atmosphere.Parent = Lighting;
    this.grade = addToLighting(new Instance('ColorCorrectionEffect'), 'DreamGrade', GRADE.Day);
    addToLighting(new Instance('BloomEffect'), 'DreamBloom', {
      Intensity: 0.25,
      Size: 24,
      Threshold: 2.2,
    });
    this.focus = addToLighting(new Instance('DepthOfFieldEffect'), 'DreamFocus', FOCUS.Day);
    this.sunRays = addToLighting(new Instance('SunRaysEffect'), 'DreamRays', RAYS.Day);
    setProps(Lighting, LIGHTING.Day);

    writeWorld('Phase', 'Day');
    writeWorld('Dusk', false);
    writeWorld('PhaseEnds', Workspace.GetServerTimeNow() + Run.rules().dayLength(1));
    Lighting.ClockTime = Config.DAY_CLOCK[0];
    if (RunService.IsStudio()) {
      (
        _G as unknown as {
          jumpTo?: (day: number, phase: DayPhase) => void;
        }
      ).jumpTo = (day, phase) => this.debugJump(day, phase);
    }
    // Diferido: el primer dayStarted debe llegar después de que los demás sistemas se conecten
    task.defer(() => {
      task.wait();
      this.runForever();
    });
  }

  getPhase(): DayPhase {
    return this.phase;
  }

  // Número de día (1 = primer día). La noche N sigue al día N. También en workspace "DayNumber".
  getDay(): number {
    return this.day;
  }

  isDusk(): boolean {
    return this.dusk;
  }

  isEndlessDay(): boolean {
    return this.endless;
  }

  // Segundos (reales) que le quedan a la fase.
  timeLeft(): number {
    return math.max(0, (this.length - this.elapsed) / this.timeScale());
  }

  // Fracción recorrida de la fase (0..1).
  progress(): number {
    return this.length > 0 ? math.clamp(this.elapsed / this.length, 0, 1) : 0;
  }

  // El tiempo corre `k` veces más rápido mientras la clave esté puesta (undefined = quitar).
  setTimeScale(key: string, k?: number) {
    if (k === undefined) {
      this.timeScales.delete(key);
    } else {
      this.timeScales.set(key, k);
    }
    this.publishEnds();
  }

  // El hijo madruga: la noche empieza `seconds` antes y el atardecer dura solo `duskLength`.
  shortenDay(seconds: number, duskLength: number) {
    if (this.phase !== 'Day') {
      return;
    }
    this.length = math.max(this.elapsed + duskLength + 5, this.length - seconds);
    this.duskAt = this.length - duskLength;
    this.publishEnds();
  }

  // La noche larga (modo difícil): la noche dura `seconds` más.
  extendNight(seconds: number) {
    if (this.phase !== 'Night') {
      return;
    }
    this.length += seconds;
    this.publishEnds();
  }

  // El día que no termina: el día dura `multiplier` veces más y no hay noche.
  endlessDay(multiplier: number) {
    if (this.phase !== 'Day') {
      return;
    }
    this.endless = true;
    this.length *= multiplier;
    this.duskAt = math.huge;
    this.publishEnds();
  }

  getIsFalseDawn(): boolean {
    return this.isFalseDawn;
  }

  // Falso amanecer (modo difícil): el cielo aclara del lado equivocado pero la noche sigue.
  falseDawn(seconds: number) {
    if (this.isFalseDawn || this.phase !== 'Night') {
      return;
    }
    this.isFalseDawn = true;
    this.savedLatitude = Lighting.GeographicLatitude;
    Lighting.GeographicLatitude = -this.savedLatitude;
    Lighting.ClockTime = 6;
    this.look('Day', 3);
    this.falseDawnStarted.fire();

    this.falseDawnThread = task.delay(seconds, () => {
      this.endFalseDawn();
    });
  }

  endFalseDawn() {
    if (!this.isFalseDawn) {
      return;
    }
    this.isFalseDawn = false;
    if (this.falseDawnThread !== undefined) {
      task.cancel(this.falseDawnThread);
      this.falseDawnThread = undefined;
    }
    Lighting.GeographicLatitude = this.savedLatitude;
    this.look('Night', 4);
    this.falseDawnEnded.fire();
  }

  // Salta de inmediato al amanecer si es de noche (usado cuando ya no queda ningún jugador vivo).
  skipToDawn() {
    if (this.phase !== 'Night') {
      return;
    }
    if (this.isFalseDawn) {
      this.endFalseDawn();
    }
    this.elapsed = this.length;
  }

  // Partida nueva: vuelve al Día 1 al terminar la fase actual (que termina ya).
  restart() {
    if (this.isFalseDawn) {
      this.endFalseDawn();
    }
    this.restartRequested = true;
    this.elapsed = this.length;
  }

  // Solo para pruebas en Studio (_G.jumpTo(6, 'Night')): termina la fase actual y salta al día o a la
  // noche `day`. Para llegar a una noche pasa por un día de 1 s (dispara el atardecer y sus condiciones).
  debugJump(day: number, phase: DayPhase) {
    this.jump = { day, phase };
    this.elapsed = this.length;
  }

  private timeScale(): number {
    let scale = 1;
    for (const [, k] of this.timeScales) {
      scale *= k;
    }
    return scale;
  }

  private publishEnds() {
    writeWorld('PhaseEnds', Workspace.GetServerTimeNow() + this.timeLeft());
  }

  private look(name: Look, seconds: number) {
    const info = new TweenInfo(seconds);
    TweenService.Create(Lighting, info, LIGHTING[name]).Play();
    TweenService.Create(this.atmosphere, info, ATMOSPHERE[name]).Play();
    TweenService.Create(this.grade, info, GRADE[name]).Play();
    TweenService.Create(this.focus, info, FOCUS[name]).Play();
    TweenService.Create(this.sunRays, info, RAYS[name]).Play();
  }

  private runForever() {
    while (true) {
      if (this.restartRequested) {
        this.restartRequested = false;
        this.endless = false;
        this.day = 0;
      }
      const jump = this.jump;
      this.jump = undefined;
      if (jump !== undefined) {
        this.endless = false; // un día sin fin pendiente se comería la noche del salto
        this.day = jump.day - 1;
      }
      // this.day aún no cuenta el día que empieza (lo suma runPhase): el día que viene es day + 1
      const dayLength = jump?.phase === 'Night' ? 1 : Run.rules().dayLength(this.day + 1);
      this.runPhase('Day', dayLength);
      if (this.restartRequested || this.jump !== undefined) {
        continue;
      }
      if (this.endless) {
        this.endless = false;
        this.endlessDayEnded.fire();
        continue; // no hay noche: el siguiente día empieza ya
      }
      const nightLength = Run.rules().nightLength(this.day) * (Run.hasMod('NochesLargas') ? 1.5 : 1);
      this.runPhase('Night', nightLength);
    }
  }

  // Corre una fase entera (cede cada 0.1 s hasta que termina).
  private runPhase(name: DayPhase, phaseLength: number) {
    this.phase = name;
    this.length = phaseLength;
    this.elapsed = 0;
    this.dusk = false;
    if (name === 'Day') {
      this.day += 1;
      writeWorld('DayNumber', this.day);
      this.duskAt = phaseLength - Run.rules().duskWarning;
    } else {
      this.duskAt = math.huge;
    }
    writeWorld('Phase', name);
    writeWorld('Dusk', false);
    this.publishEnds();
    this.look(name, 4);
    if (name === 'Day' && Run.isTruth()) {
      // Con Verdad alta el cielo amanece más blanco (señal indirecta: nunca un número)
      this.grade.TintColor = new Color3(1, 1, 1);
      this.grade.Saturation = -0.15;
      TweenService.Create(this.grade, new TweenInfo(20), GRADE.Day).Play();
    }
    if (name === 'Day') {
      this.dayStarted.fire();
    } else {
      this.nightStarted.fire();
    }

    const [clockFrom, clockTo] = name === 'Day' ? Config.DAY_CLOCK : Config.NIGHT_CLOCK;
    let called = false;
    // Algunas noches (desde la 3) el tiempo tartamudea: el reloj salta hacia atrás una vez.
    let stutterAt =
      name === 'Night' && this.day >= 3 && math.random() < 0.5
        ? phaseLength * (0.3 + math.random() * 0.4)
        : undefined;
    let clockOffset = 0;
    let last = os.clock();
    let lastEndsPublish = 0;
    while (this.elapsed < this.length) {
      task.wait(0.1);
      const now = os.clock();
      this.elapsed += (now - last) * this.timeScale();
      last = now;
      if (!this.dusk && this.elapsed >= this.duskAt) {
        this.dusk = true;
        writeWorld('Dusk', true);
        this.look('Dusk', 6);
        this.duskStarted.fire();
      }
      if (stutterAt !== undefined && this.elapsed >= stutterAt) {
        stutterAt = undefined;
        clockOffset = -1.5;
        Remotes.Notify.fireAll(SystemLines.clockStutter);
      }
      const t = math.clamp(this.elapsed / this.length, 0, 1);
      const clock = clockFrom + (clockTo - clockFrom) * t + clockOffset;
      if (this.isFalseDawn) {
        Lighting.ClockTime = 6;
      } else {
        Lighting.ClockTime = clock % 24;
      }
      if (name === 'Night' && !called && clock >= Config.CALL_TIME + 24) {
        called = true;
        this.callTime.fire();
      }
      if (now - lastEndsPublish > 1) {
        lastEndsPublish = now;
        this.publishEnds();
      }
    }
  }
}

export const DayNight = new DayNightCycle();
