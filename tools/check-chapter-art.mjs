// Cada escena se carga en un proceso nuevo, sin preferencias del artista ni scripts incrustados.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const blender = process.env.BLENDER || 'blender';
const tracks = ['road', 'awakening', 'driver', 'stop', 'chase', 'ascent', 'hills', 'vigilia'];
const checks = [['blender-capitulo', '--pasos'], ...tracks.map((name) => [`export-${name}`, '--check'])];

for (const [script, mode] of checks) {
  console.log(`\nCapítulo 1 · ${script}`);
  const args = [
    '-b',
    '--factory-startup',
    '--disable-autoexec',
    '--python-exit-code',
    '1',
    '-P',
    `tools/${script}.py`,
    '--',
    mode,
  ];
  const result = spawnSync(blender, args, { cwd: root, stdio: 'inherit' });
  if (result.error) {
    console.error(`No se pudo iniciar Blender. Revisa la variable BLENDER. ${result.error.message}`);
  }
  if (result.status !== 0) {
    console.error(`Falló ${script}. Consulta mapas/capitulo-1/README.md para preparar las fuentes.`);
    process.exit(result.status ?? 1);
  }
}
console.log(`\nCapítulo 1 · recorrido y ${tracks.length} exportaciones comprobados.`);
