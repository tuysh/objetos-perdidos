// Los pivotes y la pose son iguales para las dos versiones. La composición inicial
// también se usa si el dispositivo no permite mallas editables o agota su presupuesto.

import { gardener } from './Gardener';
import type { GlassEye } from './GlassEye';
import { sentinel } from './Sentinel';
import { Stage } from './Stage';
import { flecks, lid } from './sculpt/Lids';
import { corolla, flight } from './sculpt/Plumage';
import type { Surface } from './sculpt/Surface';
import { skirt, torso } from './sculpt/Wardrobe';

export interface Pattern {
  pivot: Stage;
  shapes: Array<() => Surface>;
}

export function gazePatterns(gaze: GlassEye, isAngel: boolean) {
  const patterns: Pattern[] = [];
  patterns.push({ pivot: gaze.iris, shapes: [() => flecks(gaze.r, isAngel)] });
  gaze.lids.forEach((pivot, i) => {
    patterns.push({ pivot, shapes: [() => lid(i === 0 ? -1 : 1, gaze.r, isAngel)] });
  });
  return patterns;
}

export function portrait(isAngel: boolean, cf: CFrame) {
  const base = new Stage(isAngel ? 'Field' : 'Park', cf, {}, 0, 0);
  base.model.Name = isAngel ? 'Sentinel' : 'Gardener';
  const figure = isAngel ? sentinel(base) : gardener(base);
  const { body, head, lens, gaze } = figure;
  const wings = figure.wings;
  const patterns: Pattern[] = [{ pivot: body, shapes: [() => torso(!isAngel), () => skirt(!isAngel)] }];
  if (isAngel) {
    wings.forEach((pivot, i) => {
      patterns.push({ pivot, shapes: [() => flight(i === 0 ? -1 : 1)] });
    });
  } else {
    patterns.push({ pivot: head, shapes: [corolla] });
  }
  for (const pattern of gazePatterns(gaze, isAngel)) {
    patterns.push(pattern);
  }
  return { base, body, head, lens, gaze, wings, patterns, isAngel };
}

export type Portrait = ReturnType<typeof portrait>;
