// Constantes del lobby. Los textos están en Story.ts.

export type RoomThemeId = 'dreamcore' | 'aero' | 'vaporwave' | 'kidcore';

export interface BedroomDefinition {
  size: number;
  countdown: number;
  side: -1 | 1; // -1 = izquierda (X < 0), 1 = derecha
  row: -1 | 1; // -1 = fondo (Z < 0), 1 = frente
  theme: RoomThemeId;
  color: Color3;
}

// Casa del lobby (centrada en el origen, suelo en Y = 0): un pasillo a lo largo de Z
// y dos cuartos a cada lado. Ver server/Room.ts.
export const HOUSE_SIZE = new Vector3(56, 12, 60);
export const HALL_WIDTH = 16;

// Cuartos con camas: quien entra en un cuarto se une a su grupo. Cada uno lleva
// `size` jugadores a un servidor reservado del juego.
//   countdown: segundos desde que entra el primero hasta que se viaja (aunque falte gente)
//   theme: decoración del cuarto (appearances/Themes.ts)
export const BEDROOMS: BedroomDefinition[] = [
  {
    size: 1,
    countdown: 2,
    side: -1,
    row: -1,
    theme: 'dreamcore',
    color: Color3.fromRGB(255, 196, 214),
  }, // rosa
  {
    size: 2,
    countdown: 10,
    side: 1,
    row: -1,
    theme: 'aero',
    color: Color3.fromRGB(190, 232, 210),
  }, // menta
  {
    size: 4,
    countdown: 15,
    side: -1,
    row: 1,
    theme: 'vaporwave',
    color: Color3.fromRGB(206, 196, 240),
  }, // lavanda
  {
    size: 6,
    countdown: 20,
    side: 1,
    row: 1,
    theme: 'kidcore',
    color: Color3.fromRGB(190, 214, 245),
  }, // celeste
];

export const FULL_COUNTDOWN = 3; // si el cuarto se llena, se viaja en a lo sumo estos segundos
export const QUEUE_TICK = 0.25; // cada cuánto se revisa quién está en cada cuarto
