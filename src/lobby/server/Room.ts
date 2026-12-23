// Casa del lobby: un pasillo largo con dos cuartos a cada lado. Cada cuarto tiene tantas
// camas como jugadores caben en su grupo (Config.BEDROOMS). No tiene lógica de juego:
// la cola usa Room.bedrooms para saber quién está en cada cuarto. Los modelos (camas,
// ventanas, la decoración de cada cuarto) están en shared/appearances.
//
// Vista desde arriba (Z hacia abajo):
//   ┌──────┬────┬──────┐ z = -30  (cartel de bienvenida al fondo del pasillo)
//   │  1   │    │  2   │
//   ├──────┤    ├──────┤ z = 0
//   │  4   │    │  6   │
//   └──────┴────┴──────┘ z = 30   (spawn y la falsa salida)
import { Workspace } from '@rbxts/services';
import * as Furniture from 'common/shared/appearances/Furniture';
import * as Themes from 'lobby/shared/appearances/Themes';
import * as Config from 'lobby/shared/Config';
import { Story } from 'lobby/shared/Story';

export interface Bedroom {
  size: number;
  countdown: number;
  zone: BasePart;
}

const WALLPAPER = Color3.fromRGB(226, 210, 140);
const CEILING = Color3.fromRGB(236, 230, 205);
const TRIM = Color3.fromRGB(250, 244, 236);
const LIGHT = Color3.fromRGB(255, 246, 214);
const WOOD = Color3.fromRGB(176, 136, 104);
const DOORWAY = Color3.fromRGB(12, 10, 8);

const DOOR_WIDTH = 6;
const DOOR_HEIGHT = 9;
const WALL = 1; // grosor de las paredes
const FLOOR_Y = 0.1; // altura de la alfombra

type PartProps = Partial<WritableInstanceProperties<Part>>;

// Dónde queda un cuarto y cómo ubicar cosas dentro (ver appearances/Themes.ts): u va hacia la
// pared de las camas, v hacia la ventana, y es la altura sobre la alfombra.
interface BedroomLayout {
  innerX: number; // borde del cuarto junto al pasillo (sin signo)
  centerX: number;
  centerZ: number;
  roomHalf: Vector2; // medio ancho (u) y medio largo (v)
  at: (u: number, y: number, v: number) => Vector3;
  facing: (u: number, y: number, v: number, du: number, dv: number) => CFrame;
}

function bedroomLayout(definition: Config.BedroomDefinition): BedroomLayout {
  const half = Config.HOUSE_SIZE.div(2);
  const sideX = definition.side;
  const sideZ = definition.row;
  const innerX = Config.HALL_WIDTH / 2 + WALL / 2;
  const centerX = (sideX * (innerX + half.X)) / 2;
  const centerZ = (sideZ * (WALL / 2 + half.Z)) / 2;
  const at = (u: number, y: number, v: number) =>
    new Vector3(centerX + sideX * u, FLOOR_Y + y, centerZ + sideZ * v);
  const facing = (u: number, y: number, v: number, du: number, dv: number) =>
    CFrame.lookAt(at(u, y, v), at(u + du, y, v + dv));
  return {
    innerX,
    centerX,
    centerZ,
    roomHalf: new Vector2((half.X - innerX) / 2, (half.Z - WALL / 2) / 2),
    at,
    facing,
  };
}

class LobbyRoom {
  readonly bedrooms: Bedroom[] = []; // se llena en start()
  private folder!: Folder;

  start() {
    const folder = new Instance('Folder');
    folder.Name = 'LobbyHouse';
    folder.Parent = Workspace;
    this.folder = folder;
    this.bedrooms.clear();

    this.buildShell();
    Themes.hall({
      parent: folder,
      halfWidth: Config.HALL_WIDTH / 2,
      halfLength: Config.HOUSE_SIZE.Z / 2,
      wallX: Config.HALL_WIDTH / 2 - WALL / 2,
    });
    this.buildHallEnds();
    this.buildSpawn();
    for (const def of Config.BEDROOMS) {
      this.bedrooms.push(this.buildBedroom(def));
    }
  }

  private part(props: PartProps, parent: Instance = this.folder): Part {
    const p = new Instance('Part');
    p.Anchored = true;
    p.TopSurface = Enum.SurfaceType.Smooth;
    p.BottomSurface = Enum.SurfaceType.Smooth;
    p.Material = Enum.Material.SmoothPlastic;
    for (const [key, value] of pairs(props)) {
      if (key !== 'Parent') {
        (p as unknown as Record<string, unknown>)[key as string] = value;
      }
    }
    p.Parent = props.Parent ?? parent;
    return p;
  }

  // Caja entre dos esquinas opuestas (en cualquier orden).
  private box(
    name: string,
    a: Vector3,
    b: Vector3,
    color: Color3,
    material?: Enum.Material,
    parent?: Instance,
  ): Part {
    return this.part(
      {
        Name: name,
        Size: b.sub(a).Abs(),
        Position: a.add(b).div(2),
        Color: color,
        Material: material ?? Enum.Material.SmoothPlastic,
      },
      parent,
    );
  }

  private ceilingLight(position: Vector3, size: Vector3, color: Color3, range: number) {
    const panel = this.part({
      Name: 'Light',
      Size: size,
      Position: position,
      Color: color,
      Material: Enum.Material.Neon,
    });
    const light = new Instance('SurfaceLight');
    light.Face = Enum.NormalId.Bottom;
    light.Range = range;
    light.Brightness = 1.2;
    light.Color = color;
    light.Parent = panel;
  }

  // Suelo, techo, paredes exteriores y las dos paredes del pasillo (con un hueco por cuarto).
  private buildShell() {
    this.buildFloorAndCeiling();
    this.buildOuterWalls();
    for (const side of [-1, 1]) {
      this.buildHallWall(side);
    }
    // Una luz cada 12 studs a lo largo del pasillo
    const half = Config.HOUSE_SIZE.div(2);
    for (let z = -half.Z + 6; z <= half.Z - 6; z += 12) {
      this.ceilingLight(new Vector3(0, Config.HOUSE_SIZE.Y - 0.1, z), new Vector3(2, 0.2, 6), LIGHT, 18);
    }
  }

  private buildFloorAndCeiling() {
    const half = Config.HOUSE_SIZE.div(2);
    const height = Config.HOUSE_SIZE.Y;
    this.box(
      'Floor',
      new Vector3(-half.X - WALL, -1, -half.Z - WALL),
      new Vector3(half.X + WALL, 0, half.Z + WALL),
      WOOD,
      Enum.Material.WoodPlanks,
    );
    this.box(
      'Ceiling',
      new Vector3(-half.X - WALL, height, -half.Z - WALL),
      new Vector3(half.X + WALL, height + 1, half.Z + WALL),
      CEILING,
    );
  }

  // Las cuatro paredes de la casa y, a cada lado, la que separa los dos cuartos.
  private buildOuterWalls() {
    const half = Config.HOUSE_SIZE.div(2);
    const height = Config.HOUSE_SIZE.Y;
    const hall = Config.HALL_WIDTH / 2;
    for (const sideX of [-1, 1]) {
      this.wallpaperBox(
        'Wall',
        new Vector3(sideX * half.X, 0, -half.Z - WALL),
        new Vector3(sideX * (half.X + WALL), height, half.Z + WALL),
      );
      this.wallpaperBox(
        'Wall',
        new Vector3(sideX * hall, 0, -WALL / 2),
        new Vector3(sideX * half.X, height, WALL / 2),
      );
    }
    for (const sideZ of [-1, 1]) {
      this.wallpaperBox(
        'Wall',
        new Vector3(-half.X, 0, sideZ * half.Z),
        new Vector3(half.X, height, sideZ * (half.Z + WALL)),
      );
    }
  }

  private wallpaperBox(name: string, cornerA: Vector3, cornerB: Vector3) {
    this.box(name, cornerA, cornerB, WALLPAPER, Enum.Material.Fabric);
  }

  // Una pared del pasillo: tres tramos con dos puertas (centradas en z = ±half.Z/2), dinteles,
  // marcos blancos y un cuadro vacío entre las puertas.
  private buildHallWall(sideX: number) {
    const half = Config.HOUSE_SIZE.div(2);
    const height = Config.HOUSE_SIZE.Y;
    const hall = Config.HALL_WIDTH / 2;
    const doorZ = half.Z / 2;
    const halfDoor = DOOR_WIDTH / 2;
    const innerX = sideX * (hall - WALL / 2);
    const outerX = sideX * (hall + WALL / 2);

    const spans: [number, number][] = [
      [-half.Z, -doorZ - halfDoor],
      [-doorZ + halfDoor, doorZ - halfDoor],
      [doorZ + halfDoor, half.Z],
    ];
    for (const [fromZ, toZ] of spans) {
      this.wallpaperBox('HallWall', new Vector3(innerX, 0, fromZ), new Vector3(outerX, height, toZ));
    }

    for (const sideZ of [-1, 1]) {
      const z = sideZ * doorZ;
      this.wallpaperBox(
        'Lintel',
        new Vector3(innerX, DOOR_HEIGHT, z - halfDoor),
        new Vector3(outerX, height, z + halfDoor),
      );
      const frameInner = innerX - sideX * 0.2;
      const frameOuter = outerX + sideX * 0.2;
      for (const edgeZ of [-halfDoor, halfDoor]) {
        this.box(
          'DoorFrame',
          new Vector3(frameInner, 0, z + edgeZ - 0.3),
          new Vector3(frameOuter, DOOR_HEIGHT, z + edgeZ + 0.3),
          TRIM,
          Enum.Material.Wood,
        );
      }
      this.box(
        'DoorFrame',
        new Vector3(frameInner, DOOR_HEIGHT, z - halfDoor - 0.3),
        new Vector3(frameOuter, DOOR_HEIGHT + 0.6, z + halfDoor + 0.3),
        TRIM,
        Enum.Material.Wood,
      );
    }

    // Cuadro vacío entre las puertas: marco sin foto
    this.box(
      'PictureFrame',
      new Vector3(innerX - sideX * 0.15, 4.5, -2.5),
      new Vector3(innerX, 8, 2.5),
      TRIM,
      Enum.Material.Wood,
    );
    this.box(
      'Picture',
      new Vector3(innerX - sideX * 0.2, 5, -2),
      new Vector3(innerX - sideX * 0.15, 7.5, 2),
      Color3.fromRGB(250, 250, 250),
    );
  }

  // Cartel de bienvenida al fondo del pasillo y una "salida" oscura detrás del spawn.
  private buildHallEnds() {
    const half = Config.HOUSE_SIZE.div(2);

    const board = this.part({
      Name: 'Welcome',
      Size: new Vector3(12, 6, 0.3),
      Position: new Vector3(0, 6, -half.Z + 0.2),
      Color: Color3.fromRGB(240, 236, 220),
    });
    Furniture.sign(
      board,
      Enum.NormalId.Back,
      `${Story.welcomeTitle}\n\n${Story.welcomeBody}`,
      22,
      Color3.fromRGB(40, 34, 28),
    );

    const wallZ = half.Z;
    this.part({
      Name: 'Doorway',
      Size: new Vector3(DOOR_WIDTH, DOOR_HEIGHT, 0.4),
      Position: new Vector3(0, DOOR_HEIGHT / 2, wallZ - 0.3),
      Color: DOORWAY,
    });
    for (const dx of [-1, 1]) {
      this.part({
        Name: 'DoorFrame',
        Size: new Vector3(0.8, DOOR_HEIGHT + 0.8, 0.8),
        Position: new Vector3(dx * (DOOR_WIDTH / 2 + 0.4), (DOOR_HEIGHT + 0.8) / 2, wallZ - 0.5),
        Color: TRIM,
        Material: Enum.Material.Wood,
      });
    }
    this.part({
      Name: 'DoorFrame',
      Size: new Vector3(DOOR_WIDTH + 1.6, 0.8, 0.8),
      Position: new Vector3(0, DOOR_HEIGHT + 0.4, wallZ - 0.5),
      Color: TRIM,
      Material: Enum.Material.Wood,
    });
    const exitSign = this.part({
      Name: 'ExitSign',
      Size: new Vector3(5, 1.4, 0.2),
      Position: new Vector3(0, DOOR_HEIGHT + 1.6, wallZ - 0.6),
      Color: Color3.fromRGB(20, 60, 30),
      Material: Enum.Material.Neon,
    });
    Furniture.sign(
      exitSign,
      Enum.NormalId.Front,
      `${Story.hallSign}\n${Story.hallSignSmall}`,
      22,
      Color3.fromRGB(190, 255, 200),
    );
  }

  // Cuarto: alfombra y papel tapiz de su color, camas, ventana, la decoración de su tema,
  // luz, cartel sobre la puerta y la zona invisible que usa la cola.
  private buildBedroom(definition: Config.BedroomDefinition): Bedroom {
    const layout = bedroomLayout(definition);
    const folder = new Instance('Folder');
    folder.Name = `Bedroom${definition.size}`;
    folder.Parent = this.folder;

    this.buildCarpetAndWallpaper(definition, layout, folder);
    const windowPart = Furniture.window(
      layout.facing(0, 6.4, layout.roomHalf.Y - 0.1, 0, -1),
      new Vector2(6, 4),
      definition.color.Lerp(new Color3(1, 1, 1), 0.5),
      folder,
    ); // en la pared del fondo: siempre de día, aunque afuera no hay nada
    const beds = this.buildBeds(definition, layout, folder);

    Themes.ROOM_THEMES[definition.theme]({
      parent: folder,
      color: definition.color,
      half: layout.roomHalf,
      height: Config.HOUSE_SIZE.Y - FLOOR_Y,
      window: windowPart,
      beds,
      at: layout.at,
      facing: layout.facing,
    });

    this.ceilingLight(
      new Vector3(layout.centerX, Config.HOUSE_SIZE.Y - 0.1, layout.centerZ),
      new Vector3(4, 0.2, 4),
      LIGHT.Lerp(definition.color, 0.35),
      22,
    );
    this.buildDoorSign(definition, folder);
    const zone = this.buildQueueZone(layout, folder);
    return { size: definition.size, countdown: definition.countdown, zone };
  }

  private buildCarpetAndWallpaper(
    definition: Config.BedroomDefinition,
    layout: BedroomLayout,
    folder: Folder,
  ) {
    const half = Config.HOUSE_SIZE.div(2);
    const height = Config.HOUSE_SIZE.Y;
    const sideX = definition.side;
    const sideZ = definition.row;
    this.box(
      'Carpet',
      new Vector3(sideX * layout.innerX, 0, (sideZ * WALL) / 2),
      new Vector3(sideX * half.X, FLOOR_Y, sideZ * half.Z),
      definition.color.Lerp(new Color3(0, 0, 0), 0.12),
      Enum.Material.Carpet,
      folder,
    );
    // Papel tapiz de color en las dos paredes exteriores
    this.box(
      'Wallpaper',
      new Vector3(sideX * (half.X - 0.1), 0, (sideZ * WALL) / 2),
      new Vector3(sideX * half.X, height, sideZ * half.Z),
      definition.color,
      Enum.Material.Fabric,
      folder,
    );
    this.box(
      'Wallpaper',
      new Vector3(sideX * layout.innerX, 0, sideZ * (half.Z - 0.1)),
      new Vector3(sideX * half.X, height, sideZ * half.Z),
      definition.color,
      Enum.Material.Fabric,
      folder,
    );
  }

  // Una cama por jugador, en fila a lo largo de la pared exterior.
  private buildBeds(definition: Config.BedroomDefinition, layout: BedroomLayout, folder: Folder): CFrame[] {
    const beds: CFrame[] = [];
    const spacing = math.min(8, 27 / definition.size);
    for (let i = 1; i <= definition.size; i++) {
      const v = (i - (definition.size + 1) / 2) * spacing;
      const bed = layout.facing(layout.roomHalf.X - 0.15, 0, v, -1, 0);
      Furniture.bed(bed, definition.color.Lerp(new Color3(1, 1, 1), 0.2), folder);
      beds.push(bed);
    }
    return beds;
  }

  // Cartel con el tamaño del grupo sobre la puerta, del lado del pasillo.
  private buildDoorSign(definition: Config.BedroomDefinition, folder: Folder) {
    const half = Config.HOUSE_SIZE.div(2);
    const height = Config.HOUSE_SIZE.Y;
    const hall = Config.HALL_WIDTH / 2;
    const sideX = definition.side;
    const sign = this.part(
      {
        Name: 'RoomSign',
        Size: new Vector3(0.2, 2.2, 4.4),
        Position: new Vector3(
          sideX * (hall - WALL / 2 - 0.1),
          (DOOR_HEIGHT + height) / 2 + 0.3,
          (definition.row * half.Z) / 2,
        ),
        Color: definition.color,
      },
      folder,
    );
    Furniture.sign(
      sign,
      sideX > 0 ? Enum.NormalId.Left : Enum.NormalId.Right,
      Story.roomSigns[definition.size] ?? tostring(definition.size),
      30,
      Color3.fromRGB(50, 40, 50),
    );
  }

  // Una caja invisible del tamaño del cuarto: la cola mira quién está dentro.
  private buildQueueZone(layout: BedroomLayout, folder: Folder): Part {
    const half = Config.HOUSE_SIZE.div(2);
    const height = Config.HOUSE_SIZE.Y;
    return this.part(
      {
        Name: 'QueueZone',
        Size: new Vector3(half.X - layout.innerX, height, half.Z - WALL / 2),
        Position: new Vector3(layout.centerX, height / 2, layout.centerZ),
        Transparency: 1,
        CanCollide: false,
        CanQuery: false,
        CanTouch: false,
      },
      folder,
    );
  }

  private buildSpawn() {
    const spawn = new Instance('SpawnLocation');
    spawn.Name = 'Spawn';
    spawn.Anchored = true;
    spawn.Neutral = true;
    spawn.Size = new Vector3(8, 0.2, 8);
    spawn.Position = new Vector3(0, 0.1, Config.HOUSE_SIZE.Z / 2 - 10);
    spawn.Transparency = 1;
    spawn.CanCollide = false;
    spawn.Duration = 0; // sin campo de fuerza
    spawn.Parent = this.folder;
  }
}

export const Room = new LobbyRoom();
