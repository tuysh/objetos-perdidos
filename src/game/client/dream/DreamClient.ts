import { Players, RunService, Workspace } from '@rbxts/services';
import { setStepPlayer } from 'common/client/animation/RigAnimation';
import { screenGui } from 'common/client/ui';
import { DREAM } from 'game/shared/Config';
import { type AlbumData, developed } from 'game/shared/dream/Album';
import type { SceneId } from 'game/shared/dream/Map';
import { type DreamUpdate, Remotes } from 'game/shared/Remotes';
import { places, welcome } from 'game/shared/story/Dream';
import { Album } from './Album';
import { Ambience } from './Ambience';
import { Captions } from './Captions';
import { Director } from './Director';
import { Film } from './Film';
import { finale } from './Finale';
import { playStep } from './Footsteps';
import { Mix } from './Mix';
import { Motion } from './Motion';
import { Presence } from './Presence';
import { PrintGate } from './PrintGate';
import { Score } from './Score';
import { Sight } from './Sight';
import { SoundHints } from './SoundHints';
import { Thread } from './Thread';
import { Trials } from './Trials';

class DreamClient {
  private readonly sight = new Sight();
  private readonly presence = new Presence();
  private readonly film = new Film();
  private readonly gate = new PrintGate();
  private readonly thread = new Thread();
  private readonly mix = new Mix();
  private readonly score = new Score(this.mix);
  private readonly trials = new Trials(this.score);
  private readonly hints = new SoundHints();
  private readonly motion = new Motion(this.score, this.hints);
  private readonly ambience = new Ambience(this.score, this.hints);
  private readonly captions = new Captions(this.score, this.hints);
  private readonly album: Album;
  private readonly director: Director;
  private data?: AlbumData;
  private room?: SceneId;
  private model?: Model;
  private home?: Vector3;
  private last = 0;
  private waking = true;

  constructor() {
    const gui = screenGui('DreamAlbum');
    gui.DisplayOrder = 12;
    this.album = new Album(gui, this.mix, this.hints, this.film, () => this.captions.clear());
    this.director = new Director(this.album);
  }

  start() {
    this.score.start();
    Players.LocalPlayer.CharacterRemoving.Connect(() => this.thread.clear());
    task.spawn(() => this.sight.bind(Workspace.WaitForChild('Dream')));
    setStepPlayer(playStep);
    Remotes.DreamUpdate.onClient((event) => this.handle(event));
    RunService.Heartbeat.Connect(() => this.tick());
    // El servidor publica el modo después de montar las salas. Pedir también lo que ocurrió antes de entrar.
    Remotes.DreamIntent.fireServer('Sync');
  }

  private enter({ room, pose, stitch }: Extract<DreamUpdate, { kind: 'Here' }>) {
    const previous = this.room;
    this.gate.clear();
    this.sight.enter(room);
    this.room = room;
    this.model = undefined;
    this.home = undefined;
    this.captions.clear();
    this.thread.clear();
    const firstPass = this.album.setRoom(room, stitch?.from);
    this.director.release(pose);
    this.ambience.enter(room, pose);
    this.film.enter(room);
    this.motion.clear();
    this.presence.clear();
    this.trials.clear();
    if (firstPass && stitch) {
      const avatar = Players.LocalPlayer.Character;
      if (avatar) {
        this.thread.cast(avatar, stitch.at);
      }
      this.captions.line('Stitch', true);
    } else if (previous !== room && (!this.waking || room !== 'Field')) {
      this.captions.show(places[room], true);
    }
  }

  private handle(event: DreamUpdate) {
    switch (event.kind) {
      case 'Company':
        this.album.setCompany(event.data);
        break;
      case 'Album':
        if (event.cue) {
          this.motion.show(event.cue);
        }
        this.data = event.data;
        this.album.setData(event.data);
        break;
      case 'Here':
        this.enter(event);
        break;
      case 'Fade':
        this.thread.clear();
        this.captions.clear();
        this.score.prepare(event.room);
        this.director.cross(event.room, event.ticket, event.position);
        break;
      case 'Stay':
        this.director.release();
        this.captions.line('Stay');
        break;
      case 'Lane':
        this.trials.crossing = event.active;
        break;
      case 'Song':
        this.trials.listen(event.notes, event.start);
        break;
      case 'Key':
        this.trials.key(event.id, event.index);
        break;
      case 'Line':
        if (event.id === 'Wrong') {
          this.trials.stop();
        }
        if (
          !this.album.isOpen() &&
          (this.director.mode !== 'end' || event.id === 'Failed' || event.id === 'Studio')
        ) {
          this.captions.line(event.id, false, this.model);
        }
        break;
      case 'View':
        if (event.id === 'Ninth' && this.room === 'Bedroom' && this.data && developed(this.data.flags)) {
          this.album.rememberNinth();
        }
        this.motion.show(event.id);
        this.director.view(event.id, event.pose, event.focus);
        break;
      case 'Finale':
        this.captions.clear();
        this.score.quiet(true);
        finale(this.director, event.threshold, this.mix, this.album.chosen(), this.album.sawNinth(), () =>
          this.film.pause(),
        );
        break;
    }
  }

  private tick() {
    const now = os.clock();
    if (!this.room || !this.data || now - this.last < 1 / 30) {
      return;
    }
    this.last = now;
    // El primer Here puede llegar antes del álbum al arrancar el servidor.
    // Presentar el sueño una vez, con el progreso y las visitas de la partida.
    if (this.waking) {
      this.waking = false;
      if (this.room === 'Field' && !this.album.isOpen() && !this.director.mode) {
        this.captions.show(welcome(this.data, this.album.inBedroom()));
      }
    }
    this.thread.update(now);
    this.score.update();
    const root = Players.LocalPlayer.Character?.FindFirstChild('HumanoidRootPart');
    if (this.director.mode === 'end' || !root?.IsA('BasePart')) {
      this.captions.bearing();
      return;
    }
    if (!this.model?.Parent) {
      const model = Workspace.FindFirstChild('Dream')?.FindFirstChild(this.room);
      if (!model?.IsA('Model')) {
        return;
      }
      this.model = model;
      const home = model.GetAttribute('WayBack');
      this.home = typeIs(home, 'Vector3') ? home : undefined;
      this.motion.enter(model);
      this.presence.enter(model);
      this.trials.enter(model);
    }
    if (this.room === 'Field') {
      this.gate.show(this.model, this.album.chosen(), this.album.waiting());
    }
    const pos = root.Position;
    if (
      this.room === 'Field' &&
      pos.Y < 4 &&
      math.max(pos.X, pos.Z) > 83 &&
      pos.Magnitude < DREAM.spacing / 2
    ) {
      this.director.fall();
    }
    const note = this.trials.update(
      pos,
      this.data.flags,
      this.director.mode !== undefined || this.album.isOpen(),
    );
    // Al mirar por un visor las apariciones miran al objetivo de la cámara,
    // aunque el avatar se haya quedado al otro lado de la sala.
    const face = pos.add(new Vector3(0, 1.42, 0));
    const view = Workspace.CurrentCamera?.CFrame.Position ?? face;
    const target = this.director.mode === 'view' ? view : face;
    this.presence.update(target, this.data.flags, note, this.trials.active());
    this.motion.update(now, pos, this.data.flags, this.data.count, view, target);
    if (!this.director.mode && !this.album.isOpen()) {
      this.ambience.approach(pos, this.motion.doors, this.data.count === DREAM.total);
    }
    const compass =
      this.data.found.Brujula && !this.director.mode && !this.album.isOpen() && !this.trials.showing();
    this.captions.bearing(pos, compass ? this.home : undefined);
  }
}

export function startDream() {
  new DreamClient().start();
}
