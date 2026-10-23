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
import * as Furniture from 'lobby/shared/appearances/Furniture';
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

  private ceilingLight(
    position: Vector3,
    size: Vector3,
    color: Color3,
    range: number,
  ) {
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
    const half = Config.HOUSE_SIZE.div(2);
    const h = Config.HOUSE_SIZE.Y;
    const hall = Config.HALL_WIDTH / 2;

    this.box(
      'Floor',
      new Vector3(-half.X - WALL, -1, -half.Z - WALL),
      new Vector3(half.X + WALL, 0, half.Z + WALL),
      WOOD,
      Enum.Material.WoodPlanks,
    );
    this.box(
      'Ceiling',
      new Vector3(-half.X - WALL, h, -half.Z - WALL),
      new Vector3(half.X + WALL, h + 1, half.Z + WALL),
      CEILING,
    );

    for (const sx of [
      -1,
      1,
    ]) {
      this.box(
        'Wall',
        new Vector3(sx * half.X, 0, -half.Z - WALL),
        new Vector3(sx * (half.X + WALL), h, half.Z + WALL),
        WALLPAPER,
        Enum.Material.Fabric,
      );
      // Entre los dos cuartos de este lado
      this.box(
        'Wall',
        new Vector3(sx * hall, 0, -WALL / 2),
        new Vector3(sx * half.X, h, WALL / 2),
        WALLPAPER,
        Enum.Material.Fabric,
      );
    }
    for (const sz of [
      -1,
      1,
    ]) {
      this.box(
        'Wall',
        new Vector3(-half.X, 0, sz * half.Z),
        new Vector3(half.X, h, sz * (half.Z + WALL)),
        WALLPAPER,
        Enum.Material.Fabric,
      );
    }

    // Paredes del pasillo: tramos entre las puertas (centradas en z = ±half.Z/2) y dinteles encima.
    const doorZ = half.Z / 2;
    const d = DOOR_WIDTH / 2;
    const spans: Array<
      [
        number,
        number,
      ]
    > = [
      [
        -half.Z,
        -doorZ - d,
      ],
      [
        -doorZ + d,
        doorZ - d,
      ],
      [
        doorZ + d,
        half.Z,
      ],
    ];
    for (const sx of [
      -1,
      1,
    ]) {
      const x0 = sx * (hall - WALL / 2);
      const x1 = sx * (hall + WALL / 2);
      for (const [z0, z1] of spans) {
        this.box(
          'HallWall',
          new Vector3(x0, 0, z0),
          new Vector3(x1, h, z1),
          WALLPAPER,
          Enum.Material.Fabric,
        );
      }
      for (const sz of [
        -1,
        1,
      ]) {
        const z = sz * doorZ;
        this.box(
          'Lintel',
          new Vector3(x0, DOOR_HEIGHT, z - d),
          new Vector3(x1, h, z + d),
          WALLPAPER,
          Enum.Material.Fabric,
        );
        // Marco blanco de la puerta
        for (const dz of [
          -d,
          d,
        ]) {
          this.box(
            'DoorFrame',
            new Vector3(x0 - sx * 0.2, 0, z + dz - 0.3),
            new Vector3(x1 + sx * 0.2, DOOR_HEIGHT, z + dz + 0.3),
            TRIM,
            Enum.Material.Wood,
          );
        }
        this.box(
          'DoorFrame',
          new Vector3(x0 - sx * 0.2, DOOR_HEIGHT, z - d - 0.3),
          new Vector3(x1 + sx * 0.2, DOOR_HEIGHT + 0.6, z + d + 0.3),
          TRIM,
          Enum.Material.Wood,
        );
      }
      // Cuadros vacíos entre las puertas: marcos sin foto
      this.box(
        'PictureFrame',
        new Vector3(x0 - sx * 0.15, 4.5, -2.5),
        new Vector3(x0, 8, 2.5),
        TRIM,
        Enum.Material.Wood,
      );
      this.box(
        'Picture',
        new Vector3(x0 - sx * 0.2, 5, -2),
        new Vector3(x0 - sx * 0.15, 7.5, 2),
        Color3.fromRGB(250, 250, 250),
      );
    }

    for (let z = -half.Z + 6; z <= half.Z - 6; z += 12) {
      this.ceilingLight(
        new Vector3(0, h - 0.1, z),
        new Vector3(2, 0.2, 6),
        LIGHT,
        18,
      );
    }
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
    for (const dx of [
      -1,
      1,
    ]) {
      this.part({
        Name: 'DoorFrame',
        Size: new Vector3(0.8, DOOR_HEIGHT + 0.8, 0.8),
        Position: new Vector3(
          dx * (DOOR_WIDTH / 2 + 0.4),
          (DOOR_HEIGHT + 0.8) / 2,
          wallZ - 0.5,
        ),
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
  // cartel sobre la puerta y la zona invisible que usa la cola.
  private buildBedroom(def: Config.BedroomDefinition): Bedroom {
    const half = Config.HOUSE_SIZE.div(2);
    const h = Config.HOUSE_SIZE.Y;
    const hall = Config.HALL_WIDTH / 2;
    const sx = def.side;
    const sz = def.row;
    const inner = hall + WALL / 2; // borde del cuarto junto al pasillo
    const centerX = (sx * (inner + half.X)) / 2;
    const centerZ = (sz * (WALL / 2 + half.Z)) / 2;
    const roomFolder = new Instance('Folder');
    roomFolder.Name = `Bedroom${def.size}`;
    roomFolder.Parent = this.folder;

    this.box(
      'Carpet',
      new Vector3(sx * inner, 0, (sz * WALL) / 2),
      new Vector3(sx * half.X, FLOOR_Y, sz * half.Z),
      def.color.Lerp(new Color3(0, 0, 0), 0.12),
      Enum.Material.Carpet,
      roomFolder,
    );
    // Papel tapiz de color en las dos paredes exteriores
    this.box(
      'Wallpaper',
      new Vector3(sx * (half.X - 0.1), 0, (sz * WALL) / 2),
      new Vector3(sx * half.X, h, sz * half.Z),
      def.color,
      Enum.Material.Fabric,
      roomFolder,
    );
    this.box(
      'Wallpaper',
      new Vector3(sx * inner, 0, sz * (half.Z - 0.1)),
      new Vector3(sx * half.X, h, sz * half.Z),
      def.color,
      Enum.Material.Fabric,
      roomFolder,
    );

    // Coordenadas del cuarto para los modelos (ver appearances/Themes.ts):
    // u hacia la pared de las camas, v hacia la ventana, y sobre la alfombra.
    const at = (u: number, y: number, v: number): Vector3 => {
      return new Vector3(centerX + sx * u, FLOOR_Y + y, centerZ + sz * v);
    };
    const facing = (
      u: number,
      y: number,
      v: number,
      du: number,
      dv: number,
    ): CFrame => {
      return CFrame.lookAt(at(u, y, v), at(u + du, y, v + dv));
    };
    const roomHalf = new Vector2((half.X - inner) / 2, (half.Z - WALL / 2) / 2);

    // Ventana en la pared del fondo: siempre de día, aunque afuera no hay nada
    const windowPart = Furniture.window(
      facing(0, 6.4, roomHalf.Y - 0.1, 0, -1),
      new Vector2(6, 4),
      def.color.Lerp(new Color3(1, 1, 1), 0.5),
      roomFolder,
    );

    // Camas en fila a lo largo de la pared exterior: una por jugador
    const beds: CFrame[] = [];
    const spacing = math.min(8, 27 / def.size);
    for (let i = 1; i <= def.size; i++) {
      const v = (i - (def.size + 1) / 2) * spacing;
      const cf = facing(roomHalf.X - 0.15, 0, v, -1, 0);
      Furniture.bed(cf, def.color.Lerp(new Color3(1, 1, 1), 0.2), roomFolder);
      beds.push(cf);
    }

    const ctx: Themes.RoomContext = {
      parent: roomFolder,
      color: def.color,
      half: roomHalf,
      height: h - FLOOR_Y,
      window: windowPart,
      beds,
      at,
      facing,
    };
    Themes.ROOM_THEMES[def.theme](ctx);

    this.ceilingLight(
      new Vector3(centerX, h - 0.1, centerZ),
      new Vector3(4, 0.2, 4),
      LIGHT.Lerp(def.color, 0.35),
      22,
    );

    // Cartel sobre la puerta, del lado del pasillo
    const doorSign = this.part(
      {
        Name: 'RoomSign',
        Size: new Vector3(0.2, 2.2, 4.4),
        Position: new Vector3(
          sx * (hall - WALL / 2 - 0.1),
          (DOOR_HEIGHT + h) / 2 + 0.3,
          (sz * half.Z) / 2,
        ),
        Color: def.color,
      },
      roomFolder,
    );
    Furniture.sign(
      doorSign,
      sx > 0 ? Enum.NormalId.Left : Enum.NormalId.Right,
      Story.roomSigns[def.size] ?? tostring(def.size),
      30,
      Color3.fromRGB(50, 40, 50),
    );

    const zone = this.part(
      {
        Name: 'QueueZone',
        Size: new Vector3(half.X - inner, h, half.Z - WALL / 2),
        Position: new Vector3(centerX, h / 2, centerZ),
        Transparency: 1,
        CanCollide: false,
        CanQuery: false,
        CanTouch: false,
      },
      roomFolder,
    );

    return {
      size: def.size,
      countdown: def.countdown,
      zone,
    };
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
