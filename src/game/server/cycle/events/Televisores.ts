// Televisores con noticias (docs/diseno-loop.md, 6.2): televisores encendidos en el campo con el
// noticiero de la desaparición. Verlo completo (EVENT.Televisores.watch s quieto cerca de uno)
// marca en el mapa una zona borrosa alrededor del objeto perdido durante zoneTime s. Una vez por
// jugador. Fragmento "noticiero"; verlo completo = Verdad +5.
import { Players, Workspace } from '@rbxts/services';
import { Digging } from 'game/server/economy/Digging';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as EventProps from 'game/shared/appearances/EventProps';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { flatDistance } from './CardKit';
import type { DeckEvent, EventContext } from './DeckEvent';

const WATCH_RANGE = 14;
const STILL_TOLERANCE = 1.5; // alejarse más que esto de donde empezó a mirar reinicia el noticiero
const HEADLINE_SECONDS = 4; // cada cuánto cambia la cinta
const FIELD_MARGIN = 40; // studs desde el borde del mapa
const REFUGE_CLEARANCE = 70; // una tele más cerca del centro se pasa al otro lado
const CLEARANCE_SHIFT = 80;
const ZONE_JITTER = 0.4; // la zona no se centra justo en el objeto (× zoneRadius)
const TRUTH_WATCHED = 5;

interface NewsTv {
  position: Vector3;
  ticker: TextLabel;
}

// Alguien mirando una tele.
interface Viewing {
  tv: NewsTv;
  seconds: number;
  startPosition: Vector3;
}

class NewsTvsCard implements DeckEvent {
  private folder?: Folder;
  private tvs: NewsTv[] = [];
  private readonly viewers = new Map<Player, Viewing>();
  private readonly watchedAll = new Set<Player>(); // ya lo vieron completo hoy
  private loop?: thread;

  start(context: EventContext) {
    const folder = new Instance('Folder');
    folder.Name = 'Noticias';
    folder.Parent = Workspace;
    this.folder = folder;
    this.tvs = [];
    this.viewers.clear();
    this.watchedAll.clear();
    const half = Config.MAP_SIZE / 2 - FIELD_MARGIN;
    for (let i = 0; i < Config.EVENT.Televisores.count; i++) {
      let x = context.rng.NextInteger(-half, half);
      let z = context.rng.NextInteger(-half, half);
      if (new Vector2(x, z).Magnitude < REFUGE_CLEARANCE) {
        x = -x - CLEARANCE_SHIFT;
        z = -z - CLEARANCE_SHIFT;
      }
      const position = new Vector3(x, TerrainGen.groundAt(x, z), z);
      // Miran hacia el refugio
      const { screen, ticker } = EventProps.newsTv(
        CFrame.lookAt(position, new Vector3(0, position.Y, 0)),
        folder,
      );
      MapIcons.add(screen, 'tv');
      this.tvs.push({
        position,
        ticker,
      });
    }
    this.loop = task.spawn(() => {
      let seconds = 1;
      while (true) {
        task.wait(1);
        seconds += 1;
        this.showHeadline(seconds);
        for (const player of Players.GetPlayers()) {
          this.watchTick(player);
        }
      }
    });
  }

  stop() {
    if (this.loop) {
      task.cancel(this.loop);
    }
    this.loop = undefined;
    this.folder?.Destroy();
    this.folder = undefined;
  }

  private showHeadline(seconds: number) {
    const headlines = EventCopy.tvNews;
    const text =
      headlines[math.floor(seconds / HEADLINE_SECONDS) % headlines.size()];
    for (const tv of this.tvs) {
      tv.ticker.Text = text;
    }
  }

  // Cada segundo: quien sigue quieto frente a la misma tele suma un segundo.
  private watchTick(player: Player) {
    const root = player.Character?.FindFirstChild('HumanoidRootPart') as
      | BasePart
      | undefined;
    if (!root || this.watchedAll.has(player)) {
      return;
    }
    const tv = this.tvs.find((candidate) => {
      return flatDistance(candidate.position, root.Position) <= WATCH_RANGE;
    });
    if (!tv) {
      this.viewers.delete(player);
      return;
    }
    const viewing = this.viewers.get(player);
    if (
      !viewing ||
      viewing.tv !== tv ||
      root.Position.sub(viewing.startPosition).Magnitude > STILL_TOLERANCE
    ) {
      if (viewing?.tv !== tv) {
        Remotes.Notify.fireClient(player, EventCopy.lines.tvWatch);
      }
      this.viewers.set(player, {
        tv,
        seconds: 0,
        startPosition: root.Position,
      });
      return;
    }
    viewing.seconds += 1;
    if (viewing.seconds >= Config.EVENT.Televisores.watch) {
      this.finishWatching(player);
    }
  }

  private finishWatching(player: Player) {
    this.watchedAll.add(player);
    this.viewers.delete(player);
    const card = Config.EVENT.Televisores;
    const spot = Digging.lostSpot();
    if (spot) {
      const jitter = new Vector3(math.random(-1, 1), 0, math.random(-1, 1)).mul(
        card.zoneRadius * ZONE_JITTER,
      );
      Remotes.MapZone.fireClient(
        player,
        spot.add(jitter),
        card.zoneRadius,
        card.zoneTime,
      );
    }
    Remotes.Notify.fireClient(player, EventCopy.lines.tvMap);
    Run.fragment('noticiero');
    Run.addMeter(TRUTH_WATCHED);
  }
}

export const TelevisoresEvent = new NewsTvsCard();
