// Escalada noche por noche del modo difícil (docs/modo-dificil.md, sección 8).
// Administra las reglas acumuladas que entran progresivamente cada noche, su activación y
// los anuncios al atardecer en Nights.announcers.
// En N >= 25 sortea una regla extra anterior al azar sin repetir la de la noche previa.
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Run } from 'game/server/run/Run';
import { HardStory } from 'game/shared/story/hard/HardStory';

export type EscalationRuleId =
  | 'fourLegged'
  | 'charge'
  | 'learning'
  | 'conditions'
  | 'fog'
  | 'scent'
  | 'pack'
  | 'boss10'
  | 'falseDawn'
  | 'sellDrop'
  | 'blackout'
  | 'boss15'
  | 'fakeEco'
  | 'fakeDoor'
  | 'scarcity'
  | 'pact'
  | 'boss20'
  | 'variants';

export interface EscalationRuleDef {
  id: EscalationRuleId;
  fromNight: number;
  kind: 'announce' | 'passive';
  name: string;
}

const RULES: EscalationRuleDef[] = [
  { id: 'fourLegged', fromNight: 1, kind: 'passive', name: 'Cuatro patas' },
  { id: 'charge', fromNight: 2, kind: 'passive', name: 'Embestida' },
  { id: 'learning', fromNight: 3, kind: 'passive', name: 'Aprendizaje' },
  { id: 'conditions', fromNight: 4, kind: 'passive', name: 'Condiciones apiladas' },
  { id: 'fog', fromNight: 6, kind: 'passive', name: 'Niebla' },
  { id: 'scent', fromNight: 7, kind: 'announce', name: 'Rastro de olor' },
  { id: 'pack', fromNight: 9, kind: 'announce', name: 'Manada' },
  { id: 'boss10', fromNight: 10, kind: 'passive', name: 'El que no duerme' },
  { id: 'falseDawn', fromNight: 11, kind: 'passive', name: 'Falso amanecer' },
  { id: 'sellDrop', fromNight: 13, kind: 'announce', name: 'Venta reducida' },
  { id: 'blackout', fromNight: 14, kind: 'passive', name: 'Apagón' },
  { id: 'boss15', fromNight: 15, kind: 'passive', name: 'El Imitador' },
  { id: 'fakeEco', fromNight: 16, kind: 'passive', name: 'Eco falso' },
  { id: 'fakeDoor', fromNight: 16, kind: 'passive', name: 'Puerta falsa' },
  { id: 'scarcity', fromNight: 18, kind: 'announce', name: 'Escasez' },
  { id: 'pact', fromNight: 18, kind: 'passive', name: 'Pacto con el visitante' },
  { id: 'boss20', fromNight: 20, kind: 'passive', name: 'El Hijo Mayor' },
  { id: 'variants', fromNight: 21, kind: 'passive', name: 'Variantes de cazador' },
];

const EXTRA_RULE_CANDIDATES: EscalationRuleId[] = [
  'charge',
  'conditions',
  'fog',
  'scent',
  'pack',
  'falseDawn',
  'sellDrop',
  'blackout',
  'scarcity',
];

class EscalationSystem {
  private started = false;
  private readonly rulesById = new Map<EscalationRuleId, EscalationRuleDef>();
  private lastAnnouncedNight = 0;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    for (const rule of RULES) {
      this.rulesById.set(rule.id, rule);
    }
    Nights.announcers.push(() => this.announceTonight());
    Run.restarted.connect(() => {
      this.lastAnnouncedNight = 0;
    });
  }

  // ¿Está activa una regla en la noche dada (o actual)?
  active(ruleId: EscalationRuleId, night?: number): boolean {
    const currentNight = night ?? DayNight.getDay();
    const rule = this.rulesById.get(ruleId);
    if (!rule) {
      return false;
    }
    if (currentNight >= rule.fromNight) {
      return true;
    }
    if (currentNight >= 25 && this.todaysExtraRule(currentNight) === ruleId) {
      return true;
    }
    return false;
  }

  // Desde la Noche 25: regla extra sorteada para esta noche, distinta de la anterior.
  todaysExtraRule(night: number): EscalationRuleId | undefined {
    if (night < 25) {
      return undefined;
    }
    const prevExtra = night > 25 ? this.todaysExtraRule(night - 1) : undefined;
    const pool = EXTRA_RULE_CANDIDATES.filter((id) => id !== prevExtra);
    const rng = Run.rng('esc', night);
    const index = rng.NextInteger(0, pool.size() - 1);
    return pool[index];
  }

  // Anuncio al atardecer: solo anuncia reglas que entran como novedad esa noche.
  private announceTonight(): string | undefined {
    const night = DayNight.getDay();
    if (night <= this.lastAnnouncedNight) {
      return undefined;
    }
    this.lastAnnouncedNight = night;

    if (night >= 25) {
      const extra = this.todaysExtraRule(night);
      if (extra !== undefined) {
        const def = this.rulesById.get(extra);
        const name = def?.name ?? extra;
        return HardStory.escalationExtra(name);
      }
    }

    if (night === 7) {
      return HardStory.scentAnnounce;
    }
    if (night === 13) {
      return HardStory.sellDropAnnounce;
    }

    return undefined;
  }
}

export const Escalation = new EscalationSystem();
