// El mapa (docs/direccion-arte.md, sección 8). Tres partes coordinadas desde aquí:
//   · Minimap (Minimap.ts): arriba a la derecha, gira con la cámara, sin señal con Estática o Noche Ciega.
//   · Tablero (MapCanvas.ts): mapa completo A–H × 1–8 con equipo, leyenda, lugares, destellos y hoyos.
//   · Marcas (MapMarkers.ts): banderitas 3D en el mundo y poner/borrar marcas en el mapa.
// Lo que se dibuja vive en un MapState (MapHelpers.ts); cuando cambia se marca `dirty` y el tablero
// lo redibuja en el siguiente cuadro.
import { CollectionService, ContextActionService, Players, RunService } from '@rbxts/services';
import { InputModeChanged, inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { MapCanvas } from './MapCanvas';
import { createMapState, FLASH_LIFETIME, type MapState, placePosition } from './MapHelpers';
import { MapMarkerWorldPins, toggleMarkerAtUv } from './MapMarkers';
import { Minimap } from './Minimap';

const MAX_RECENT_FLASHES = 40;

class MapUi {
  private readonly state: MapState = createMapState();
  private readonly worldPins = new MapMarkerWorldPins();
  private readonly canvas: MapCanvas;
  private readonly minimap: Minimap;

  constructor() {
    const userId = Players.LocalPlayer.UserId;
    this.canvas = new MapCanvas(Ui.screenGui('MapUi'), (uv) =>
      toggleMarkerAtUv(uv, this.canvas.mapFrame.AbsoluteSize, this.state.markers, userId),
    );

    const miniGui = Ui.screenGui('Minimap');
    miniGui.DisplayOrder = 4;
    this.minimap = new Minimap(miniGui, () => this.open());
  }

  private isOpen(): boolean {
    return this.canvas.panelFrame.Visible;
  }

  private open() {
    this.canvas.panelFrame.Visible = true;
  }

  start() {
    this.listenToServer();
    this.trackTaggedPlaces();
    this.bindToggleKeys();
    this.connectOpenAndClose();
    task.spawn(() => this.refreshEverySecond());

    RunService.RenderStepped.Connect((dt) => {
      if (this.isOpen()) {
        if (Ui.topModal() === this.canvas.panelFrame) this.canvas.stepOpen(dt, this.state);
      } else if (!Ui.isModalOpen()) {
        this.minimap.step(this.state, Players.LocalPlayer);
      }
    });
  }

  // ---------- Lo que llega del servidor ----------

  private listenToServer() {
    const state = this.state;

    Remotes.Markers.onClient((markers) => {
      state.markers = [...markers];
      state.dirty = true;
      this.worldPins.rebuild(state.markers, Players.LocalPlayer.UserId);
      this.minimap.clearMarkerIcons();
    });

    Remotes.MapDug.onClient((holes) => {
      state.dugHoles = [...holes];
      state.dirty = true;
    });

    // Un destello visto (se guardan los últimos 40)
    Remotes.Beacon.onClient((position, style) => {
      state.flashes.push({ position, time: os.clock(), bright: style.bright !== false });
      if (state.flashes.size() > MAX_RECENT_FLASHES) {
        state.flashes.remove(0);
      }
      state.dirty = true;
    });

    // Bultos y otras cosas fijas: con posición se ponen, sin posición se quitan
    Remotes.Marker.onClient((marker) => {
      if (marker.position !== undefined) {
        state.things.set(marker.key, { position: marker.position, label: marker.label ?? '' });
      } else {
        state.things.delete(marker.key);
      }
      state.dirty = true;
    });

    // La zona del noticiero abre el mapa para que la veas
    Remotes.MapZone.onClient((position, radius, seconds) => {
      state.zone = { position, radius, untilTime: os.clock() + seconds };
      state.dirty = true;
      this.open();
    });

    Remotes.OpenMap.onClient(() => this.open());
  }

  // Lugares que el servidor etiqueta con MapIcons.add(parte, clave).
  private trackTaggedPlaces() {
    const track = (place: Instance) => {
      this.state.places.set(place, placePosition(place));
      this.state.dirty = true;
    };
    for (const place of CollectionService.GetTagged(MapIcons.TAG)) {
      track(place);
    }
    CollectionService.GetInstanceAddedSignal(MapIcons.TAG).Connect(track);
    CollectionService.GetInstanceRemovedSignal(MapIcons.TAG).Connect((place) => {
      this.state.places.delete(place);
      this.minimap.forgetPlace(place);
      this.state.dirty = true;
    });
  }

  // ---------- Abrir y cerrar: M · ↓ en la cruceta ----------

  private bindToggleKeys() {
    ContextActionService.BindAction(
      'ToggleMap',
      (_action, inputState, input) => {
        if (inputState !== Enum.UserInputState.Begin) {
          return Enum.ContextActionResult.Pass;
        }
        // Dentro de otro panel, la cruceta navega por ese panel
        if (
          input.KeyCode === Enum.KeyCode.DPadDown &&
          Ui.isModalOpen() &&
          Ui.topModal() !== this.canvas.panelFrame
        ) {
          return Enum.ContextActionResult.Pass;
        }
        this.canvas.panelFrame.Visible = !this.isOpen();
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.KeyCode.M,
      Enum.KeyCode.DPadDown,
    );
  }

  // Con el tablero abierto se esconde el minimapa (y viceversa).
  private connectOpenAndClose() {
    const sync = () => {
      this.minimap.frame.Visible = !Ui.isModalOpen() && !this.isOpen();
      this.canvas.bindGamepadControls(Ui.topModal() === this.canvas.panelFrame && inputMode() === 'gamepad');
    };
    Ui.ModalChanged.connect(sync);
    this.canvas.panelFrame.GetPropertyChangedSignal('Visible').Connect(() => {
      const isOpen = this.isOpen();
      if (isOpen) {
        this.canvas.onOpened();
      }
      sync();
    });

    InputModeChanged.connect(() => {
      if (this.isOpen()) this.canvas.updateHint();
      sync();
    });
    sync();
  }

  // ---------- Cada segundo ----------

  // Lugares que se mueven, destellos que se apagan, la zona que termina y las distancias.
  private refreshEverySecond() {
    const state = this.state;
    for (;;) {
      task.wait(1);
      const now = os.clock();

      for (const [place, previous] of state.places) {
        const position = placePosition(place);
        if (position === previous) continue;
        state.places.set(place, position);
        state.dirty = true;
      }

      for (let i = state.flashes.size() - 1; i >= 0; i--) {
        if (now - state.flashes[i].time > FLASH_LIFETIME) {
          state.flashes.remove(i);
          state.dirty = true;
        }
      }

      if (state.zone && now > state.zone.untilTime) {
        state.zone = undefined;
        state.dirty = true;
      }

      if (this.isOpen()) {
        if (state.flashes.size() > 0) state.dirty = true; // los destellos se van desvaneciendo
        this.canvas.drawTeamList();
      }

      this.worldPins.updateDistances(Players.LocalPlayer);
    }
  }
}

export function startMapUi() {
  new MapUi().start();
}
