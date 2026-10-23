// Quita los restos de la plantilla "Baseplate" de Studio (el suelo gris y su SpawnLocation). Rojo
// no borra lo que no está en el proyecto, así que si el place se creó desde esa plantilla siguen
// ahí: el suelo se encima con el nuestro y los jugadores pueden aparecer en el sitio equivocado.
// Solo toca hijos DIRECTOS de workspace con esos nombres; lo nuestro vive dentro de carpetas.
import { Workspace } from '@rbxts/services';

export function removeTemplateLeftovers() {
  for (const child of Workspace.GetChildren()) {
    if (
      (child.Name === 'Baseplate' && child.IsA('BasePart')) ||
      (child.Name === 'SpawnLocation' && child.IsA('SpawnLocation'))
    ) {
      child.Destroy();
    }
  }
}
