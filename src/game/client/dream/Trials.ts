// Aviso visual y sonoro para los dos encuentros. La secuencia pertenece a quien
// tocó el atril y sus notas se encienden en las setas, incluso con el volumen a cero.
import { Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { VIGIL } from 'game/shared/Config';
import type { Marks } from 'game/shared/dream/Album';
import { lane, phase } from 'game/shared/dream/Vigil';
import { vigil } from 'game/shared/story/Vigil';
import type { Score } from './Score';

const speeds = [0.75, 0.995, 1.264];
type Song = { notes: number[]; start: number; played: number; index: number; key?: number; expires: number };

export class Trials {
  private readonly label: TextLabel;
  private readonly panel: Frame;
  private readonly lamps: BasePart[] = [];
  private readonly eyes = new Map<number, BasePart>();
  private lastPhase?: string;
  private room?: Model;
  private song?: Song;
  private lit?: number;

  constructor(private readonly score: Score) {
    const gui = Ui.screenGui('DreamTrials');
    gui.DisplayOrder = 9;
    this.panel = Ui.card(
      {
        Name: 'Signal',
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.742),
        Size: new UDim2(0.62, 0, 0, 44),
        BackgroundColor3: Colors.night,
        BackgroundTransparency: 0.14,
        Visible: false,
      },
      gui,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(470, 52) }, this.panel);
    this.label = Ui.label(
      {
        Name: 'Cue',
        TextWrapped: true,
        FontFace: Fonts.bodyBold,
        TextColor3: Colors.paper,
        Size: new UDim2(1, -24, 1, -10),
        Position: UDim2.fromOffset(12, 5),
      },
      this.panel,
    );
    Ui.make('UITextSizeConstraint', { MaxTextSize: 19 }, this.label);
  }

  enter(model: Model) {
    this.room = model;
    if (model.Name !== 'Field' && model.Name !== 'Park') {
      return;
    }
    const area = model.FindFirstChild(model.Name === 'Field' ? 'Orchard' : 'Glasshouse');
    for (const part of area?.GetDescendants() ?? []) {
      if (part.IsA('BasePart')) {
        const id = part.GetAttribute('Petal');
        if (typeIs(id, 'number')) {
          this.eyes.set(id, part);
        } else if (part.GetAttribute('GazeSignal') === true) {
          this.lamps.push(part);
        }
      }
    }
  }

  clear() {
    this.stop();
    for (const lamp of this.lamps) {
      lamp.Color = Colors.butter;
    }
    this.room = undefined;
    this.eyes.clear();
    this.lamps.clear();
    this.lastPhase = undefined;
  }

  stop() {
    this.panel.Visible = false;
    this.song = undefined;
    this.light();
  }

  listen(notes: number[], start: number) {
    this.song = { notes, start, played: -1, index: 0, expires: 0 };
    this.score.focus(notes.size() * VIGIL.stepTime);
  }

  key(id: number, index: number) {
    const song = this.song;
    if (song) {
      song.index = index;
      song.key = id;
      song.expires = Workspace.GetServerTimeNow() + 0.53;
    }
    this.chime(id);
  }

  private light(id?: number) {
    if (this.lit === id) {
      return;
    }
    this.lit = id;
    for (const [k, part] of this.eyes) {
      part.Color = k === id ? Colors.paper : Colors.warn;
      part.Transparency = k === id ? 0 : 0.64;
      const point = part.FindFirstChildOfClass('PointLight');
      if (point) {
        point.Brightness = k === id ? 4.7 : 0;
      }
    }
  }

  private chime(id: number) {
    this.light(id);
    const eye = this.eyes.get(id);
    if (eye) {
      Sfx.at(eye, 'shop.bell', { speed: speeds[id - 1], volume: 0.32, minDistance: 25, maxDistance: 72 });
    }
  }

  private watch(pos: Vector3, now: number, hidden: boolean) {
    const p = lane.PointToObjectSpace(pos);
    const near = math.abs(p.X) < VIGIL.halfWidth + 0.65 && p.Z < 10 && p.Z > -VIGIL.distance - 2;
    const stage = phase(now);
    if (stage !== this.lastPhase) {
      if (near) {
        Sfx.play(stage === 'Walk' ? 'ui.page' : 'beacon', {
          speed: stage === 'Warning' ? 1.21 : 0.59,
          volume: 0.169,
        });
      }
      this.lastPhase = stage;
      const alert = stage === 'Warning' ? Colors.butter : Colors.blood;
      for (const lamp of this.lamps) {
        lamp.Color = stage === 'Walk' ? Colors.mint : alert;
      }
    }
    if (near && !hidden) {
      const warning = stage === 'Watch' ? vigil.watch : vigil.warning;
      this.panel.Visible = true;
      this.label.Text = stage === 'Walk' ? vigil.walk : warning;
      this.label.TextColor3 = stage === 'Walk' ? Colors.mint : Colors.butter;
    }
  }

  private echo(song: Song, now: number, hidden: boolean) {
    const elapsed = (now - song.start) / VIGIL.stepTime;
    const i = math.floor(elapsed);
    const id = song.notes[i];
    const count = song.notes.size();
    this.panel.Visible = !hidden;
    this.label.TextColor3 = Colors.paper;
    if (now < song.start) {
      this.label.Text = vigil.sing;
    } else if (i < count) {
      this.label.Text = `${vigil.note} ${i + 1} · ${vigil.eye} ${id}`;
      if (i !== song.played) {
        song.played = i;
        this.chime(id);
      }
      if (elapsed - i > 0.77) {
        this.light();
      }
      return this.eyes.get(id)?.Position;
    } else {
      this.label.Text = `${vigil.answer}  ${song.index} / ${count}`;
      this.light(now < song.expires ? song.key : undefined);
      if (song.key && now < song.expires) {
        return this.eyes.get(song.key)?.Position;
      }
    }
    return undefined;
  }

  update(pos: Vector3, flags: Marks, hidden: boolean) {
    this.panel.Visible = false;
    const now = Workspace.GetServerTimeNow();
    if (this.room?.Name === 'Field' && !flags.Feather) {
      this.watch(pos, now, hidden);
    }
    if (this.room?.Name === 'Park' && this.song && !flags.Petal) {
      return this.echo(this.song, now, hidden);
    }
    if (flags.Petal && this.song) {
      this.stop();
    }
    return undefined;
  }
}
