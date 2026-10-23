// Busca ciclos de imports en el Luau compilado (out/). En roblox-ts un ciclo truena al arrancar
// ("Requested module was required recursively"), así que el grafo tiene que ser un árbol sin vueltas.
// Lee los TS.import(...) que quedaron en out/ (los imports de solo tipos ya no están ahí) y los
// resuelve con las rutas de default.project.json. Uso: npm run compile && npm run check
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = join(ROOT, 'out');

// Carpeta de out/ → ruta de instancias en Roblox, sacada del proyecto que usa el compilador.
function folderMappings() {
  const project = JSON.parse(
    readFileSync(join(ROOT, 'default.project.json'), 'utf8'),
  );
  const mappings = [];
  function walk(node, instancePath) {
    for (const [name, child] of Object.entries(node)) {
      if (name.startsWith('$') || typeof child !== 'object') {
        continue;
      }
      const childPath = [
        ...instancePath,
        name,
      ];
      if (typeof child.$path === 'string' && child.$path.startsWith('out/')) {
        mappings.push({
          folder: child.$path.replace(/(\.server|\.client)?\.luau$/, ''),
          instancePath: childPath,
        });
      }
      walk(child, childPath);
    }
  }
  walk(project.tree, []);
  return mappings;
}

function luauFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return luauFiles(path);
    }
    return path.endsWith('.luau')
      ? [
          path,
        ]
      : [];
  });
}

// out/common/client/ui/init.luau → StarterPlayer.StarterPlayerScripts.Common.ui
function instancePathOf(file, mappings) {
  const withoutExtension = relative(ROOT, file)
    .split(sep)
    .join('/')
    .replace(/(\.server|\.client)?\.luau$/, '')
    .replace(/\/init$/, '');
  for (const { folder, instancePath } of mappings) {
    if (withoutExtension === folder) {
      return instancePath;
    }
    if (withoutExtension.startsWith(folder + '/')) {
      return [
        ...instancePath,
        ...withoutExtension.slice(folder.length + 1).split('/'),
      ];
    }
  }
  return undefined;
}

// TS.import(script, <base>, "A", "B") → ruta de instancias del módulo importado.
function importedPaths(source, ownPath) {
  const imports = [];
  for (const match of source.matchAll(
    /TS\.import\(script, ([^,]+), ([^)]*)\)/g,
  )) {
    const [, base, rest] = match;
    const names = [
      ...rest.matchAll(/"([^"]+)"/g),
    ].map((m) => {
      return m[1];
    });
    let basePath;
    const service = base.match(/^game:GetService\("(\w+)"\)$/);
    if (service) {
      basePath = [
        service[1],
      ];
    } else if (base.startsWith('script')) {
      // `script` es el módulo (en un init.luau, la carpeta misma); cada .Parent sube un nivel.
      const ups = (base.match(/\.Parent/g) ?? []).length;
      basePath = ownPath.slice(0, ownPath.length - ups);
    }
    if (basePath) {
      imports.push(
        [
          ...basePath,
          ...names,
        ].join('.'),
      );
    }
  }
  return imports;
}

const mappings = folderMappings();
const modules = new Map(); // ruta de instancias → { file, imports }
for (const file of luauFiles(OUT)) {
  const ownPath = instancePathOf(file, mappings);
  if (!ownPath) {
    continue;
  }
  const source = readFileSync(file, 'utf8');
  modules.set(ownPath.join('.'), {
    file: relative(ROOT, file),
    imports: importedPaths(source, ownPath),
  });
}

// Búsqueda en profundidad: un módulo que vuelve a aparecer en la pila es un ciclo.
const cycles = [];
const state = new Map(); // ruta → "visiting" | "done"
function visit(path, stack) {
  if (state.get(path) === 'done') {
    return;
  }
  if (state.get(path) === 'visiting') {
    cycles.push([
      ...stack.slice(stack.indexOf(path)),
      path,
    ]);
    return;
  }
  state.set(path, 'visiting');
  for (const target of modules.get(path).imports) {
    if (modules.has(target)) {
      visit(target, [
        ...stack,
        path,
      ]);
    }
  }
  state.set(path, 'done');
}
for (const path of modules.keys()) {
  visit(path, []);
}

if (cycles.length === 0) {
  console.log(`Sin ciclos de imports (${modules.size} módulos).`);
} else {
  for (const cycle of cycles) {
    console.log(
      'Ciclo: ' +
        cycle
          .map((path) => {
            return modules.get(path)?.file ?? path;
          })
          .join('\n    -> '),
    );
  }
  process.exit(1);
}
