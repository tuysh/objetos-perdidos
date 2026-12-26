// La skill dirige la implementación y la revisión. Este lector solo consulta el plan y la bitácora.
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const docs = resolve(__dirname, '../../../../docs');
const { plan } = JSON.parse(readFileSync(resolve(docs, 'modo-dificil-plan.json'), 'utf8'));
const progress = readFileSync(resolve(docs, 'modo-dificil-progreso.md'), 'utf8');
const checked = new Map(
  [...progress.matchAll(/^\s*\d+\.\s+\[([ xX])\]\s+`([\w-]+)`/gm)].map(([, mark, id]) => [id, mark !== ' ']),
);

function status(id) {
  if (!checked.has(id)) {
    return 'sin entrada';
  }
  return checked.get(id) ? 'marcada' : 'pendiente';
}

function showSlice(id) {
  const index = plan.slices.findIndex((slice) => slice.id === id);
  if (index < 0) {
    console.error(
      `No existe la etapa «${id}». Ejecuta el comando sin argumentos para listar los identificadores.`,
    );
    process.exitCode = 1;
    return;
  }

  const slice = plan.slices[index];
  const entry = {
    numero: index + 1,
    bitacora: status(id),
    dependencias: slice.depends_on.map((dependency) => ({ id: dependency, bitacora: status(dependency) })),
    plan: slice,
  };
  console.log(JSON.stringify(entry, null, 2));
}

function main(args) {
  if (args.length === 0) {
    for (const [index, slice] of plan.slices.entries()) {
      console.log(`${index + 1}. ${slice.id} · ${status(slice.id)} · ${slice.title}`);
    }
    return;
  }
  if (args.length !== 1) {
    console.error('Consulta una etapa por vez con su identificador.');
    process.exitCode = 1;
    return;
  }
  showSlice(args[0]);
}

main(process.argv.slice(2));
