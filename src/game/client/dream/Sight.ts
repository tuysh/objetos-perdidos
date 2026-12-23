// La niebla deja ver las siluetas lejanas, especialmente las luces y los carteles.
// Conservamos la física y los raycasts del destino durante la carga y cambiamos la
// visibilidad solo cuando el servidor confirma la llegada.
import type { SceneId } from 'game/shared/dream/Map';

type Surface = BasePart | Decal;
type Display = Light | LayerCollector | Beam | Trail | ParticleEmitter;

function isDisplay(p: Instance): p is Display {
  return (
    p.IsA('Light') || p.IsA('LayerCollector') || p.IsA('Beam') || p.IsA('Trail') || p.IsA('ParticleEmitter')
  );
}

export class Sight {
  private readonly surfaces = new Map<Surface, number>();
  private readonly displays = new Map<Display, boolean>();
  private current: SceneId = 'Field';
  private folder?: Instance;

  bind(folder: Instance) {
    this.folder = folder;
    // También cubre elementos de un modelo Atomic que vuelve a cargarse,
    // las pistas que entrega el servidor y la maqueta persistente del cuarto.
    folder.DescendantAdded.Connect((p) => {
      let top = p;
      while (top.Parent && top.Parent !== folder) {
        top = top.Parent;
      }
      if (top.Parent === folder && top.Name !== this.current) {
        this.hide(p);
      }
    });
    folder.DescendantRemoving.Connect((p) => this.restore(p));
    for (const room of folder.GetChildren()) {
      if (room.Name !== this.current) {
        for (const p of room.GetDescendants()) {
          this.hide(p);
        }
      }
    }
  }

  enter(id: SceneId) {
    if (id === this.current) {
      return;
    }
    const old = this.folder?.FindFirstChild(this.current);
    this.current = id;
    for (const p of old?.GetDescendants() ?? []) {
      this.hide(p);
    }
    for (const p of this.folder?.FindFirstChild(id)?.GetDescendants() ?? []) {
      this.restore(p);
    }
  }

  private hide(p: Instance) {
    if (p.IsA('BasePart') || p.IsA('Decal')) {
      if (!this.surfaces.has(p)) {
        this.surfaces.set(p, p.LocalTransparencyModifier);
        p.LocalTransparencyModifier = 1;
      }
    } else if (isDisplay(p) && !this.displays.has(p)) {
      this.displays.set(p, p.Enabled);
      p.Enabled = false;
    }
  }

  private restore(p: Instance) {
    if (p.IsA('BasePart') || p.IsA('Decal')) {
      const value = this.surfaces.get(p);
      if (value !== undefined) {
        p.LocalTransparencyModifier = value;
        this.surfaces.delete(p);
      }
    } else if (isDisplay(p)) {
      const value = this.displays.get(p);
      if (value !== undefined) {
        p.Enabled = value;
        this.displays.delete(p);
      }
    }
  }
}
