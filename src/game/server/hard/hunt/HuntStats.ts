// Velocidad y vista del hijo del modo difícil (docs/modo-dificil.md, sección 3). Hoja pura: solo
// las fórmulas del documento, sin los modificadores del hijo normal (decisión 10). Lo que cambia
// el documento (niebla en el oído, variantes, Cielo rojo) lo agregan las rebanadas que lo traen.
import * as Config from 'game/shared/Config';

const H = Config.HardMode;

// 15 + 0.4 × N, tope 25 (Noche 10 = 19, Noche 20 = 23).
export function speed(night: number): number {
  return math.min(H.HARD_SON_SPEED_MAX, H.HARD_SON_SPEED_BASE + H.HARD_SON_SPEED_STEP * night);
}

// 50 + 2 × N studs, tope 100; con la lámpara encendida del jugador, el doble.
export function detect(night: number, lampOn: boolean): number {
  const base = math.min(H.HARD_SON_DETECT_MAX, H.HARD_SON_DETECT_BASE + H.HARD_SON_DETECT_STEP * night);
  return lampOn ? base * 2 : base;
}

// Un número al azar dentro de [mínimo, máximo].
export function between(range: [min: number, max: number]): number {
  return range[0] + math.random() * (range[1] - range[0]);
}
