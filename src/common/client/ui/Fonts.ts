// Las fuentes del tema se precargan al arrancar. Un texto con AutomaticSize que se mide antes de
// que llegue su fuente se queda con el tamaño de la de respaldo y se sale de su tarjeta (le pasaba
// a la primera carta del día). Lo que aparece de golpe con AutomaticSize llama antes a waitForFonts().
import { ContentProvider } from '@rbxts/services';
import { Fonts } from 'common/shared/Theme';

// Una fuente sin respuesta no debe bloquear el billete ni un aviso urgente (no está en el anexo).
const FONT_WAIT_LIMIT = 3;
const deadline = os.clock() + FONT_WAIT_LIMIT;
let loaded = false;

task.spawn(() => {
  const samples: TextLabel[] = [];
  for (const [, face] of pairs(Fonts)) {
    const sample = new Instance('TextLabel');
    sample.FontFace = face;
    sample.Text = 'Aa';
    samples.push(sample);
  }
  pcall(() => ContentProvider.PreloadAsync(samples));
  loaded = true;
  for (const sample of samples) sample.Destroy();
});

// Espera (solo la primera vez) a que las fuentes del tema estén cargadas.
export function waitForFonts() {
  while (!loaded && os.clock() < deadline) {
    task.wait(0.05);
  }
}
