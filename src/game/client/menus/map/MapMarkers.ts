// Banderitas en el mundo (BillboardGui sobre Terrain) para las marcas de todos, con la distancia
// en metros, y la acción de poner o borrar una marca propia en (u, v) del mapa.
import { Workspace } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import * as Ground from 'game/shared/Ground';
import { type MapMarker, Remotes } from 'game/shared/Remotes';
import { aliveRootOf, drawMarkerDot, MAP_SIZE, uvOf } from './MapHelpers';

interface WorldPin {
  attachment: Attachment;
  distanceLabel: TextLabel;
}

export class MapMarkerWorldPins {
  private pins: WorldPin[] = [];

  rebuild(markers: MapMarker[], localUserId: number) {
    for (const pin of this.pins) {
      pin.attachment.Destroy();
    }
    this.pins.clear();

    for (const marker of markers) {
      const attachment = new Instance('Attachment');
      const groundY = Ground.surfaceAt(marker.x, marker.z);
      attachment.WorldPosition = new Vector3(marker.x, groundY + 5, marker.z);
      attachment.Parent = Workspace.Terrain;

      const billboard = Ui.make(
        'BillboardGui',
        {
          Size: UDim2.fromOffset(60, 54),
          AlwaysOnTop: true,
          LightInfluence: 0,
          MaxDistance: 1500,
        },
        attachment,
      );

      const dot = drawMarkerDot(marker, localUserId, 26, billboard, 2);
      dot.Position = new UDim2(0.5, 0, 0, 14);

      const distanceLabel = Ui.label(
        {
          Size: new UDim2(1, 0, 0, 16),
          Position: UDim2.fromOffset(0, 32),
          TextColor3: Colors.paper,
          FontFace: Fonts.bodyBold,
          TextStrokeTransparency: 0.2,
          TextStrokeColor3: Colors.ink,
        },
        billboard,
      );

      this.pins.push({
        attachment,
        distanceLabel,
      });
    }
  }

  updateDistances(localPlayer: Player) {
    const root = aliveRootOf(localPlayer);
    for (const pin of this.pins) {
      if (root) {
        const meters = math.floor(
          pin.attachment.WorldPosition.sub(root.Position).Magnitude,
        );
        pin.distanceLabel.Text = `${meters} m`;
      } else {
        pin.distanceLabel.Text = '';
      }
    }
  }
}

// Marca en (u, v) del mapa, o borra la tuya que esté a menos de 14 px.
export function toggleMarkerAtUv(
  uv: Vector2,
  mapPixelSize: Vector2,
  markers: MapMarker[],
  localUserId: number,
) {
  for (const marker of markers) {
    if (marker.ownerId !== localUserId) {
      continue;
    }
    const deltaPixels = uvOf(marker.x, marker.z).sub(uv).mul(mapPixelSize);
    if (deltaPixels.Magnitude <= 14) {
      Remotes.RemoveMarker.fireServer(marker.index);
      Sfx.play('ui.back', {
        volume: 0.4,
      });
      rumble(0.18, 0.06, false);
      return;
    }
  }

  if (uv.X >= 0 && uv.X <= 1 && uv.Y >= 0 && uv.Y <= 1) {
    const worldX = (uv.X - 0.5) * MAP_SIZE;
    const worldZ = (uv.Y - 0.5) * MAP_SIZE;
    Remotes.AddMarker.fireServer(worldX, worldZ);
    Sfx.play('ui.tick', {
      volume: 0.5,
    });
    rumble(0.25, 0.08, false);
  }
}
