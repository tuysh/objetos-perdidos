// RemoteEvents con tipos. Cada place declara los suyos en su Remotes.ts (y la colección en
// CollectionRemotes.ts) con estas dos clases:
//   ServerToClient<[args]>  el servidor avisa a un cliente o a todos
//   ClientToServer<[args]>  un cliente pide algo al servidor
// El servidor crea el RemoteEvent al cargar el módulo; el cliente lo espera la primera vez que lo
// usa. Lo que llega del cliente nunca es de fiar: el servidor lo recibe como `unknown` y lo revisa.
// Para datos opcionales usa un objeto ({ key, position? }), no argumentos sueltos con huecos.
import { ReplicatedStorage, RunService } from '@rbxts/services';

function remoteOnServer(folderName: string, name: string): RemoteEvent {
  let folder = ReplicatedStorage.FindFirstChild(folderName);
  if (!folder) {
    folder = new Instance('Folder');
    folder.Name = folderName;
    folder.Parent = ReplicatedStorage;
  }
  const existing = folder.FindFirstChild(name);
  if (existing && existing.IsA('RemoteEvent')) {
    return existing;
  }
  const remote = new Instance('RemoteEvent');
  remote.Name = name;
  remote.Parent = folder;
  return remote;
}

function remoteOnClient(folderName: string, name: string): RemoteEvent {
  return ReplicatedStorage.WaitForChild(folderName).WaitForChild(
    name,
  ) as RemoteEvent;
}

abstract class Remote {
  private remote?: RemoteEvent;

  constructor(
    private readonly folderName: string,
    private readonly name: string,
  ) {
    if (RunService.IsServer()) {
      this.remote = remoteOnServer(folderName, name);
    }
  }

  protected instance(): RemoteEvent {
    if (!this.remote) {
      this.remote = remoteOnClient(this.folderName, this.name);
    }
    return this.remote;
  }
}

export class ServerToClient<Args extends unknown[] = []> extends Remote {
  fireClient(player: Player, ...args: Args): void {
    this.instance().FireClient(player, ...args);
  }

  fireAll(...args: Args): void {
    this.instance().FireAllClients(...args);
  }

  onClient(listener: (...args: Args) => void): RBXScriptConnection {
    return this.instance().OnClientEvent.Connect(
      listener as (...args: unknown[]) => void,
    );
  }
}

export class ClientToServer<Args extends unknown[] = []> extends Remote {
  fireServer(...args: Args): void {
    this.instance().FireServer(...args);
  }

  onServer(
    listener: (player: Player, ...args: unknown[]) => void,
  ): RBXScriptConnection {
    return this.instance().OnServerEvent.Connect(listener);
  }
}
