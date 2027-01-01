// El tiempo pertenece al viajero. Un compañero que llegue después ve la toma entera.
import { ROAD } from 'game/shared/Config';
import { smooth } from 'game/shared/road/Ascent';
import { hill } from 'game/shared/road/Hills';
import { mouth, origin } from 'game/shared/appearances/road/Basin';
import { pathOfVigilia } from 'game/shared/appearances/road/Palms';

// El mismo corte cambia la profundidad de la bruma en la calle.
export const rooftops = 8.1;
export const panorama = 13.35;
// Corrección de encuadre hasta los teléfonos de proporción 2:5 (no está en el anexo).
export function portrait(ratio: number) {
  return math.clamp((1.42 - ratio) / 0.87, 0, 1.18);
}
const porch = hill(0, 254, 3);
const turn = (t: number, from: number, to: number) => smooth((t - from) / (to - from));
const hold = (t: number, a: number, b: number, c: number, d: number) => turn(t, a, b) - turn(t, c, d);

// Primero se fija en el porche. La mirada vuelve al poste más cercano, comprueba
// el otro lado y regresa a la casa. El brazo tarda en seguir a la cabeza.
export function gesture(t: number, edge: boolean) {
  const breathe = math.sin(t * 3.8);
  if (!edge) {
    const right = hold(t, 1.13, 1.81, 2.26, 2.95);
    const left = hold(t, 2.36, 3.02, 3.35, 4.12);
    const hand = hold(t, 1.55, 2.46, 3.58, 4.67);
    const focus = hold(t, 0.02, 0.98, 1.32, 1.85);
    const lean = hold(t, 1.36, 1.89, 2.68, 3.44);
    return {
      turn: 0.92 * (left - right),
      nod: 0.12 * focus - 0.32 * right - 0.14 * left + 0.1 * hand,
      tilt: -0.21 * right + 0.16 * left - 0.12 * hold(t, 3.56, 3.92, 4.15, 4.88),
      bend: -0.14 + 0.15 * lean + 0.09 * turn(t, 3.58, 4.86) + 0.032 * breathe,
      lift: hand * (1.11 + 0.1 * breathe),
      spread: 0.28 * lean,
      flinch: 0,
    };
  }
  const recoil = hold(t, 1.25, 1.66, 2, 3.18) + 0.52 * hold(t, 4.32, 4.62, 4.94, 5.6);
  const follow = hold(t, 1.72, 2.85, 12.5, 16.63);
  return {
    turn: follow * (0.78 - 0.22 * turn(t, 4, 13)),
    nod: -0.23 - 0.26 * turn(t, 0, 1.38) + 0.16 * recoil + 0.08 * follow,
    tilt: -0.11 * follow + 0.06 * recoil,
    bend: -0.04 - 0.19 * turn(t, 0.22, 1.17) + 0.27 * recoil + 0.09 * follow + 0.018 * breathe,
    lift: 0.21 * recoil,
    spread: 0.11 + 0.25 * recoil,
    flinch: recoil,
  };
}

export type Gesture = ReturnType<typeof gesture>;

function shot(at: Vector3, target: Vector3, fov: number, full: boolean, roll = 0) {
  return { cf: CFrame.lookAt(at, target).mul(CFrame.Angles(0, 0, roll)), target, fov, full };
}

// Dos cortes en el eje. La cámara nunca atraviesa el pelo al pasar a primera persona.
export function fenceShot(p: Vector3, t: number, narrow: number, still: boolean, free: number) {
  const eye = p.add(Vector3.yAxis.mul(1.6));
  const pose = gesture(t, false);
  if (t < 1.27) {
    const stare = still ? 1 : turn(t, 0.04, 0.99);
    return shot(
      eye,
      eye.add(new Vector3(0, -0.06, -1)).Lerp(eye.add(porch.sub(eye).Unit), stare),
      free + (16 + narrow * 9 - free) * stare,
      false,
    );
  }
  if (t < 4.66) {
    const u = still ? 0.58 : turn(t, 1.27, 4.86);
    const at = p.add(new Vector3(2.34 + u * 1.63, 2.2 + u * 1.27, 5.6 + u * 4.5));
    const look = p.add(new Vector3(0.2, 1.01, -3.6));
    return shot(at, look, 49 + 6 * u + narrow * 42, true);
  }
  const pitch = still ? 0 : -0.058 * (1 - turn(t, 4.66, ROAD.doubt));
  return shot(eye, eye.add(new Vector3(0, pitch, -1)), free, false, still ? 0 : pose.tilt * 0.17);
}

// Ajustes de óptica y posiciones en studs del montaje final (no está en el anexo).
export function finalShot(p: Vector3, t: number, narrow: number, still: boolean) {
  // Contraplano al detenerse. La ladera queda a espaldas del personaje.
  if (t < 3.2) {
    const u = still ? 0.45 : turn(t, -0.8, 4.2);
    const at = p.add(new Vector3(6.1 - 1.3 * u, 0.71 + 0.18 * u, 3.1 + 1.34 * u));
    return shot(at, p.add(new Vector3(0.62, 0.81, -0.39)), 32 + 4 * u + narrow * 27, true);
  }
  if (t < rooftops) {
    const u = still ? 0.57 : turn(t, 2.67, 8.92);
    const at = p.add(new Vector3(-4.9 - 1.1 * u, 5.6 + 2.6 * u, -2.8 - 1.3 * u + (1.16 + 0.56 * u) * narrow));
    const target = mouth.add(new Vector3(-140 - 76 * u, 20 - 34 * u, -30 - 68 * u - (60 - 44 * u) * narrow));
    return shot(at, target, 59 + 4 * u + narrow * 45, true);
  }
  // La primera mano derecha pasa de z = -20 a +5 y se planta a los diez
  // segundos. Seguir la caída sin arrastrar la cámara después del apoyo.
  if (t < 10.63) {
    const u = still ? 0.57 : turn(t, 7.42, 11.54);
    const at = origin.add(
      still ? new Vector3(34, -284, -31) : new Vector3(49 + 14 * u, -292 - 3 * u, -19 - 8 * u),
    );
    const step = still ? 0.58 : turn(t, 8.24, 10.05);
    const target = origin.add(new Vector3(90 + 6 * step, -286 - 18 * step, -17 + 25 * step));
    const impact = still ? 0 : hold(t, 9.96, 10.06, 10.1, 10.66);
    return shot(at, target, 39 + narrow * 42, false, 0.009 * impact * math.sin(t * 32));
  }
  // Desde la calle de en medio se revela la hilera irregular de dientes.
  if (t < panorama) {
    const body = pathOfVigilia(still ? 11.9 : t).Position;
    const u = still ? 0.54 : turn(t, 10.1, 13.96);
    const at = body.add(new Vector3(-52 + 39 * u, 25 + 25 * u, 32 - 18 * u));
    return shot(at, body.add(new Vector3(0, 136, 0)), 54 - 10 * u + narrow * 43, false);
  }
  // Abrir el plano hasta reunir la silueta completa, la marcha y el pozo.
  const u = still ? 0.73 : turn(t, 13.23, ROAD.overlook);
  const at = p.add(new Vector3(-2.45 - 0.23 * u, 16.6 - 0.5 * u, -3 - 0.9 * u + 0.64 * narrow));
  const target = origin.add(new Vector3(207 + 7 * u, -290 + 2 * u, -69 + 23 * u - 19 * narrow));
  return shot(at, target, 75 + 2 * u + narrow * 35, true);
}
