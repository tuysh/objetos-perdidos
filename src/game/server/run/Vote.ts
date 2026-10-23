// Decisiones de historia por voto (docs/diseno-loop.md, sección 12): VOTE_TIME s, gana la
// mayoría; con empate decide quien esté más cerca de `where`; si nadie vota, `defaultOption`.
// Solo, la decisión es tuya (mismo panel). Lo usan: el visitante que toca la puerta, la
// Llamada de las 3:17, poner la Carta y el Ojo en la mesa (Final 2) y "El bucle sigue".
import { HttpService, Players } from '@rbxts/services';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';

export interface VoteOption {
  id: string;
  label: string;
}

const QUEUE_CHECK_INTERVAL = 0.5;

// Una votación abierta.
class OpenVote {
  readonly id = HttpService.GenerateGUID(false);
  readonly votes = new Map<Player, string>(); // lo que eligió cada quien
  finished = false;
  private readonly optionIds: Set<string>;

  constructor(
    options: VoteOption[],
    private readonly where: Vector3 | undefined,
    private readonly defaultOption: string,
    readonly onDone: (choice: string) => void,
  ) {
    this.optionIds = new Set(
      options.map((option) => {
        return option.id;
      }),
    );
  }

  isOption(choice: string): boolean {
    return this.optionIds.has(choice);
  }

  everyoneVoted(): boolean {
    return Players.GetPlayers().every((player) => {
      return this.votes.has(player);
    });
  }

  // La opción ganadora: la más votada; si empatan, la de quien esté más cerca de `where`.
  winner(): string {
    const tally = new Map<string, number>();
    for (const [, choice] of this.votes) {
      tally.set(choice, (tally.get(choice) ?? 0) + 1);
    }
    let top: string | undefined;
    let topCount = 0;
    let tie = false;
    for (const [choice, count] of tally) {
      if (count > topCount) {
        top = choice;
        topCount = count;
        tie = false;
      } else if (count === topCount) {
        tie = true;
      }
    }
    if (tie) {
      top = this.closestTiedChoice(tally, topCount) ?? top;
    }
    return top ?? this.defaultOption;
  }

  private closestTiedChoice(
    tally: Map<string, number>,
    topCount: number,
  ): string | undefined {
    if (!this.where) {
      return undefined;
    }
    let best: string | undefined;
    let bestDistance = math.huge;
    for (const [player, choice] of this.votes) {
      if (tally.get(choice) !== topCount) {
        continue;
      }
      const root = player.Character?.FindFirstChild('HumanoidRootPart') as
        | BasePart
        | undefined;
      if (!root) {
        continue;
      }
      const distance = root.Position.sub(this.where).Magnitude;
      if (distance < bestDistance) {
        best = choice;
        bestDistance = distance;
      }
    }
    return best;
  }
}

class GroupVote {
  private current?: OpenVote;

  // Si ya hay una votación, espera (bloquea a quien llama) a que termine y luego abre esta.
  ask(
    question: string,
    options: VoteOption[],
    where: Vector3 | undefined,
    defaultOption: string,
    onDone: (choice: string) => void,
  ) {
    while (this.current) {
      task.wait(QUEUE_CHECK_INTERVAL);
    }
    const vote = new OpenVote(options, where, defaultOption, onDone);
    this.current = vote;
    Remotes.Vote.fireAll({
      id: vote.id,
      question,
      options,
      seconds: Config.VOTE_TIME,
    });
    task.delay(Config.VOTE_TIME, () => {
      return this.finish(vote);
    });
  }

  start() {
    Remotes.VoteCast.onServer((player, voteId, choice) => {
      const vote = this.current;
      if (!vote || !typeIs(voteId, 'string') || voteId !== vote.id) {
        return;
      }
      if (!typeIs(choice, 'string') || !vote.isOption(choice)) {
        return;
      }
      vote.votes.set(player, choice);
      if (vote.everyoneVoted()) {
        this.finish(vote); // no hace falta esperar
      }
    });
  }

  private finish(vote: OpenVote) {
    if (vote.finished) {
      return;
    }
    vote.finished = true;
    if (this.current === vote) {
      this.current = undefined;
    }
    Remotes.Vote.fireAll(undefined);
    const choice = vote.winner();
    task.spawn(vote.onDone, choice);
  }
}

export const Vote = new GroupVote();
