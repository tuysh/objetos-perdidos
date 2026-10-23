// El mapa (docs/direccion-arte.md, sección 8). Tres partes coordinadas desde aquí:
//   · Minimap (Minimap.ts): arriba a la derecha, gira con la cámara, sin señal con Estática o Noche Ciega.
//   · Tablero (MapCanvas.ts): mapa completo A–H × 1–8 con equipo, leyenda, lugares, destellos y hoyos.
//   · Marcas (MapMarkers.ts): banderitas 3D en el mundo y poner/borrar marcas en el mapa.
import {
  CollectionService,
  ContextActionService,
  Players,
  RunService,
} from '@rbxts/services';
import { InputModeChanged, inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as MapIcons from 'game/shared/MapIcons';
import { Remotes } from 'game/shared/Remotes';
import { MapCanvas } from './MapCanvas';
import { createMapState, FLASH_LIFETIME, placePosition } from './MapHelpers';
import { MapMarkerWorldPins, toggleMarkerAtUv } from './MapMarkers';
import { Minimap } from './Minimap';

const MAX_RECENT_FLASHES = 40;

export function startMapUi() {
  const player = Players.LocalPlayer;
  const state = createMapState();
  const worldPins = new MapMarkerWorldPins();

  const mapGui = Ui.screenGui('MapUi');
  const canvas = new MapCanvas(mapGui, player, (uv) => {
    toggleMarkerAtUv(
      uv,
      canvas.mapFrame.AbsoluteSize,
      state.markers,
      player.UserId,
    );
  });

  const miniGui = Ui.screenGui('Minimap');
  miniGui.DisplayOrder = 4;
  const minimap = new Minimap(miniGui, () => {
    canvas.panelFrame.Visible = true;
  });

  // --- Lo que llega del servidor ---

  Remotes.Markers.onClient((list) => {
    state.markers = [
      ...list,
    ];
    state.dirty = true;
    worldPins.rebuild(state.markers, player.UserId);
    minimap.clearMarkerIcons();
  });

  Remotes.MapDug.onClient((holes) => {
    state.dugHoles = [
      ...holes,
    ];
    state.dirty = true;
  });

  Remotes.Beacon.onClient((position, style) => {
    state.flashes.push({
      position,
      time: os.clock(),
      bright: style.bright !== false,
    });
    if (state.flashes.size() > MAX_RECENT_FLASHES) {
      state.flashes.remove(0);
    }
    state.dirty = true;
  });

  Remotes.Marker.onClient((marker) => {
    if (marker.position !== undefined) {
      state.things.set(marker.key, {
        position: marker.position,
        label: marker.label ?? '',
      });
    } else {
      state.things.delete(marker.key);
    }
    state.dirty = true;
  });

  Remotes.MapZone.onClient((position, radius, seconds) => {
    state.zone = {
      position,
      radius,
      untilTime: os.clock() + seconds,
    };
    state.dirty = true;
    canvas.panelFrame.Visible = true;
  });

  Remotes.OpenMap.onClient(() => {
    canvas.panelFrame.Visible = true;
  });

  // --- Lugares etiquetados con MapIcons ---

  const trackPlace = (place: Instance) => {
    state.places.set(place, placePosition(place));
    state.dirty = true;
  };

  CollectionService.GetInstanceAddedSignal(MapIcons.TAG).Connect(trackPlace);
  CollectionService.GetInstanceRemovedSignal(MapIcons.TAG).Connect((place) => {
    state.places.delete(place);
    minimap.forgetPlace(place);
    state.dirty = true;
  });
  for (const place of CollectionService.GetTagged(MapIcons.TAG)) {
    trackPlace(place);
  }

  // --- Abrir y cerrar: M · ↓ en la cruceta (dentro de otro panel la cruceta navega) ---

  ContextActionService.BindAction(
    'ToggleMap',
    (_action, inputState, input) => {
      if (inputState !== Enum.UserInputState.Begin) {
        return Enum.ContextActionResult.Pass;
      }
      if (
        input.KeyCode === Enum.KeyCode.DPadDown &&
        Ui.isModalOpen() &&
        !canvas.panelFrame.Visible
      ) {
        return Enum.ContextActionResult.Pass;
      }
      canvas.panelFrame.Visible = !canvas.panelFrame.Visible;
      return Enum.ContextActionResult.Sink;
    },
    false,
    Enum.KeyCode.M,
    Enum.KeyCode.DPadDown,
  );

  canvas.panelFrame.GetPropertyChangedSignal('Visible').Connect(() => {
    const isOpen = canvas.panelFrame.Visible;
    if (isOpen) {
      canvas.onOpened();
    }
    minimap.frame.Visible = !isOpen;
    canvas.bindGamepadControls(isOpen && inputMode() === 'gamepad');
  });

  InputModeChanged.connect((mode) => {
    if (canvas.panelFrame.Visible) {
      canvas.updateHint();
      canvas.bindGamepadControls(mode === 'gamepad');
    }
  });

  // --- Cada segundo: lugares que se mueven, destellos que se apagan y distancias ---

  task.spawn(() => {
    while (true) {
      task.wait(1);
      for (const [place] of state.places) {
        state.places.set(place, placePosition(place));
      }

      const now = os.clock();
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

      if (canvas.panelFrame.Visible) {
        state.dirty = true; // los destellos se van desvaneciendo
        canvas.drawTeamList();
      }

      worldPins.updateDistances(player);
    }
  });

  RunService.RenderStepped.Connect((dt) => {
    if (!canvas.panelFrame.Visible) {
      minimap.step(state, player);
      return;
    }
    canvas.stepOpen(dt, state);
  });
}
