// El modo de la partida, visto desde el cliente. Lo publica el servidor en workspace como el
// atributo "Mode"; hasta que llega vale 'normal'. No cambia mientras el servidor vive.
import { HttpService } from '@rbxts/services';
import { type GameMode, parseMode } from 'common/shared/GameMode';
import { type RuleSet, rulesFor } from 'game/shared/Rules';
import { readWorld } from 'game/shared/WorldState';

export function currentMode(): GameMode {
  return parseMode(readWorld('Mode'));
}

export function isHardMode(): boolean {
  return currentMode() === 'hard';
}

export function rules(): RuleSet {
  return rulesFor(currentMode());
}

export function hasMod(mod: string): boolean {
  const json = readWorld('HardMods');
  if (json === undefined || json === '') {
    return false;
  }
  const [ok, parsed] = pcall(() => HttpService.JSONDecode(json));
  if (!ok || !typeIs(parsed, 'table')) {
    return false;
  }
  return (parsed as string[]).includes(mod);
}
