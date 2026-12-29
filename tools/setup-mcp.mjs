// Lunarc guarda el perfil SSH por proyecto. Las rutas del cliente son locales a cada worktree.
import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';

const [host, extra] = process.argv.slice(2);
if (!host || extra || host.startsWith('-')) {
  console.error('Uso: npm run mcp:setup -- ALIAS_SSH');
  process.exit(1);
}

function lunarc(...args) {
  return execFileSync('lunarc', args, { encoding: 'utf8' });
}

const config = '.codex/config.toml';
const game = lunarc('scene', 'mcp', '--input', 'game.rbxlx', '--config', 'codex');
const lobby = lunarc('scene', 'mcp', '--input', 'lobby.rbxlx', '--config', 'codex');
const entries = [
  lunarc('agent', '--config', 'codex'),
  lunarc('mcp', 'config', '--format', 'codex'),
  game,
  lobby.replace('[mcp_servers.lunarc-scene]', '[mcp_servers.lunarc-scene-lobby]'),
].join('\n');

lunarc('mcp', 'setup', '--mcp', 'remote', '--host', host, '--remote-os', 'windows', '--no-skills', '--yes');
if (existsSync(config)) {
  console.log(`Se conserva ${config}. Revisa las entradas locales y combina solo las que falten.\n`);
  console.log(entries);
} else {
  writeFileSync(config, entries, { flag: 'wx', mode: 0o600 });
  console.log(`Configuración de Codex creada en ${config}.`);
}
console.log(lunarc('mcp', 'status', '--check-clients'));
