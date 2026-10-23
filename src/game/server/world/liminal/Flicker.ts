// El parpadeo de lo liminal: de vez en cuando uno de los paneles fluorescentes (del campo, de la
// Habitación amarilla o del Pasillo) titila un rato, y las teles del campo muestran estática y a
// veces un "¿ME VES?". Un solo bucle para todo. Registran sus luces ./FieldProps, ./YellowRoom y
// ./Hallway; lo arranca world/Liminal.
import { WorldCopy } from 'game/shared/story/WorldCopy';

const TICK_SECONDS = 0.08;
const TV_FLASH_CHANCE = 0.004; // por tick y por tele
const BLACK = new Color3(0, 0, 0);

interface Lamp {
  light: SurfaceLight;
  panel: BasePart;
}

interface Television {
  screen: Frame;
  text: TextLabel;
  light: SurfaceLight;
}

class LiminalFlicker {
  private readonly lamps: Lamp[] = [];
  private readonly televisions: Television[] = [];

  addLamp(light: SurfaceLight, panel: BasePart) {
    this.lamps.push({
      light,
      panel,
    });
  }

  addTelevision(screen: Frame, text: TextLabel, light: SurfaceLight) {
    this.televisions.push({
      screen,
      text,
      light,
    });
  }

  start() {
    task.spawn(() => {
      let flickering: Lamp | undefined;
      let nextFlickerAt = 0;
      while (true) {
        task.wait(TICK_SECONDS);
        for (const television of this.televisions) {
          showStatic(television);
        }
        if (flickering) {
          setLampOn(flickering, math.random() < 0.5);
          if (math.random() < 0.25) {
            setLampOn(flickering, true);
            flickering = undefined;
          }
        } else if (os.clock() > nextFlickerAt && this.lamps.size() > 0) {
          flickering = this.lamps[math.random(0, this.lamps.size() - 1)];
          nextFlickerAt = os.clock() + math.random(2, 6);
        }
      }
    });
  }
}

function setLampOn(lamp: Lamp, on: boolean) {
  lamp.light.Enabled = on;
  lamp.panel.Material = on ? Enum.Material.Neon : Enum.Material.SmoothPlastic;
}

// Un cuadro de estática; si estaba el mensaje, se borra, y a veces vuelve a salir.
function showStatic(television: Television) {
  television.screen.BackgroundColor3 = Color3.fromHSV(
    math.random(),
    0.1,
    0.4 + math.random() * 0.6,
  );
  if (television.text.Text !== '') {
    television.text.Text = '';
    television.screen.BackgroundColor3 = BLACK;
  } else if (math.random() < TV_FLASH_CHANCE) {
    television.text.Text = WorldCopy.tvFlash;
    television.screen.BackgroundColor3 = BLACK;
  }
  television.light.Color = television.screen.BackgroundColor3;
}

export const Flicker = new LiminalFlicker();
