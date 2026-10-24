// La nota de Sol de cada amanecer, desde la Noche 3 (docs/modo-dificil.md, sección 10).
// Elige el hábito con más calor relativo y una línea que no haya salido en NOTE_REPEAT_NIGHTS.
// La mesa la muestra con SolTable.setNoteProvider: este módulo no lo importa.
import { Lighting, Players, RunService } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { DayNight } from 'game/server/cycle/DayNight';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { LEARN_TEXTS } from 'game/shared/story/hard/LearnTexts';
import { fillHabit, HABIT_LINES, SOL_HABIT_NOTES } from 'game/shared/story/hard/SolHabitNotes';
import { zoneName } from 'game/shared/story/hard/ZoneNames';
import { HeatMap, type HeatCell } from '../heat/HeatMap';
import { Learning } from '../heat/Learning';
import { Hideouts } from '../shelter/Hideouts';

const H = Config.HardMode;
const GENERAL_SCORE = 0.02; // por debajo de cualquier hábito con datos

interface ScoredLine {
  line: number;
  score: number;
}

class HabitNotesSystem {
  private started = false;
  private text = '';
  private pickedNight = 0;
  private readonly usedOn = new Map<number, number>(); // línea (1..20) → noche en que salió

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Run.restarted.connect(() => this.reset());
    if (RunService.IsStudio()) {
      const globals = _G as unknown as { hardNotes?: () => void };
      globals.hardNotes = () => {
        this.pick(math.max(H.HEAT_MIN_NIGHT, DayNight.getDay() - 1));
        print(`[HabitNotes] ${this.text}`);
      };
    }
  }

  // La nota de hoy, o undefined si todavía no es la Noche 3.
  todaysNote(): string | undefined {
    return this.text === '' ? undefined : this.text;
  }

  // La llama el amanecer (Nights.dawnExtras), con la noche que acaba de terminar.
  onDawn(night: number) {
    if (night < H.HEAT_MIN_NIGHT || night === this.pickedNight) {
      return;
    }
    this.pick(night);
  }

  // Lo que el hijo tiene aprendido ahora, sin repetir el mismo texto.
  learnedLines(): string[] {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const item of Learning.active()) {
      const text = LEARN_TEXTS[item.id];
      if (!seen.has(text)) {
        seen.add(text);
        lines.push(text);
      }
    }
    return lines;
  }

  private pick(night: number) {
    this.pickedNight = night;
    const ranked = this.ranked();
    const line = this.choose(ranked, night);
    this.usedOn.set(line, night);
    this.text = fillHabit(SOL_HABIT_NOTES[line - 1], this.fields(night));
  }

  private ranked(): ScoredLine[] {
    const dig = HeatMap.top5('dig')[0];
    const route = HeatMap.top5('route')[0];
    const hide = this.hottestHide();
    const lines: ScoredLine[] = [];
    this.push(lines, HABIT_LINES.dig, (dig?.value ?? 0) / 255);
    this.push(lines, HABIT_LINES.route, (route?.value ?? 0) / 255);
    this.push(lines, HABIT_LINES.hide, hide.uses / H.HEAT_HIDE_BREAK);
    this.push(lines, HABIT_LINES.return, this.returnHour(DayNight.getDay() - 1) !== undefined ? 0.6 : 0);
    this.push(lines, HABIT_LINES.high, this.reinforcements('high') / H.HEAT_HIGH_REPEAT);
    this.push(lines, HABIT_LINES.decoy, this.reinforcements('decoy') / H.HEAT_DECOY_REPEAT);
    this.push(lines, HABIT_LINES.general, GENERAL_SCORE);
    if (this.candleCount() > 0) {
      lines.push({ line: 16, score: 0.15 });
    }
    if (this.bagCount() > 0) {
      lines.push({ line: 11, score: 0.1 });
    }
    lines.sort((a, b) => a.score > b.score);
    return lines;
  }

  private push(lines: ScoredLine[], ids: readonly number[], score: number) {
    if (score <= 0) {
      return;
    }
    for (const line of ids) {
      lines.push({ line, score: score - line * 0.0001 });
    }
  }

  private choose(ranked: ScoredLine[], night: number): number {
    for (const item of ranked) {
      const last = this.usedOn.get(item.line);
      if (last === undefined || night - last >= H.NOTE_REPEAT_NIGHTS) {
        return item.line;
      }
    }
    return night % 2 === 0 ? 18 : 9;
  }

  private fields(night: number): Record<string, string> {
    const dig = HeatMap.top5('dig')[0];
    const route = HeatMap.top5('route')[0];
    const hot = (dig?.value ?? 0) >= (route?.value ?? 0) ? dig : route;
    const hide = this.hottestHide();
    const hour = this.returnHour(night) ?? Lighting.ClockTime;
    const high = Learning.get('high');
    let record = night;
    for (const player of Players.GetPlayers()) {
      record = math.max(record, Collection.records(player, 'hard').best);
    }
    return {
      zona: this.zoneOf(hot, 'el claro'),
      zona_fria: this.zoneOf(HeatMap.quietest('route'), 'el borde'),
      escondite: hide.name,
      lugar_alto: high?.data === 'tower' ? HardStory.highTower : HardStory.highPlace,
      hora: this.clockText(hour),
      veces: tostring(math.max(dig?.value ?? 0, hide.uses)),
      segundos: tostring(this.hideSeconds()),
      noche: tostring(night),
      record: tostring(record),
      velas: tostring(this.candleCount()),
    };
  }

  private zoneOf(cell: HeatCell | undefined, fallback: string): string {
    if (!cell) {
      return fallback;
    }
    return zoneName(HeatMap.cellToWorld(cell.cx, cell.cz));
  }

  private hottestHide(): { name: string; uses: number } {
    let name = HardStory.hideKind.closet;
    let uses = 0;
    for (const hideout of Hideouts.all()) {
      const count = HeatMap.hideUses(hideout.id);
      if (count > uses) {
        uses = count;
        name = HardStory.hideKind[hideout.kind] ?? hideout.kind;
      }
    }
    return { name, uses };
  }

  private returnHour(night: number): number | undefined {
    for (const player of Players.GetPlayers()) {
      const hour = HeatMap.getReturn(player.UserId, night);
      const previous = HeatMap.getReturn(player.UserId, night - 1);
      if (
        hour !== undefined &&
        previous !== undefined &&
        Config.clockGap(hour, previous) <= H.HEAT_RETURN_WINDOW_H
      ) {
        return hour;
      }
    }
    const learned = Learning.get('return');
    if (typeIs(learned?.data, 'number')) {
      return learned.data;
    }
    return undefined;
  }

  private reinforcements(id: 'high' | 'decoy'): number {
    return Learning.get(id)?.reinforcements ?? 0;
  }

  private candleCount(): number {
    let total = 0;
    for (const player of Players.GetPlayers()) {
      total += PlayerData.get(player)?.consumables.Vela ?? 0;
    }
    return total;
  }

  private bagCount(): number {
    let total = 0;
    for (const player of Players.GetPlayers()) {
      total += PlayerData.get(player)?.bag.size() ?? 0;
    }
    return total;
  }

  private hideSeconds(): number {
    let best = 0;
    for (const hideout of Hideouts.all()) {
      if (hideout.enteredAt !== undefined) {
        best = math.max(best, os.clock() - hideout.enteredAt);
      }
    }
    return math.floor(best);
  }

  private clockText(hour: number): string {
    const whole = math.floor(hour) % 24;
    const minutes = math.floor((hour % 1) * 60);
    return string.format('%d:%02d', whole, minutes);
  }

  private reset() {
    this.text = '';
    this.pickedNight = 0;
    this.usedOn.clear();
  }
}

export const HabitNotes = new HabitNotesSystem();
