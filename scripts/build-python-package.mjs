// Release preparation only: consumers install a wheel or sdist without Node.
import {execFileSync} from 'node:child_process';
import {cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args, env = {}) => execFileSync(cmd, args, {cwd: root, stdio: 'inherit', env: {...process.env, ...env}});
run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], {DATAWORKBOOK_SHARE_BUILD: '1'});
const target = path.join(root, 'python/dataworkbook/web');
rmSync(target, {recursive: true, force: true});
cpSync(path.join(root, 'dist/dataworkbook/browser'), target, {recursive: true, filter: file => !file.endsWith('.map')});
const notices = path.join(root, 'dist/dataworkbook/3rdpartylicenses.txt');
if (!existsSync(notices)) throw new Error('Frontend third-party license notices are missing');
cpSync(notices, path.join(target, '3rdpartylicenses.txt'));
rmSync(path.join(root, 'python/dataworkbook.egg-info'), {recursive: true, force: true});
rmSync(path.join(root, 'build'), {recursive: true, force: true});
rmSync(path.join(root, 'release/python'), {recursive: true, force: true});
run('uv', ['build', '--no-sources', '--out-dir', 'release/python']);

// `reaktiv-workbook` (packages/reaktiv-workbook): the earlier name, released with the same
// version and pinned to this exact dataworkbook release.
const version = /^version = "([^"]+)"$/m.exec(readFileSync(path.join(root, 'pyproject.toml'), 'utf8'))?.[1];
if (!version) throw new Error('pyproject.toml has no project version');
const staged = mkdtempSync(path.join(tmpdir(), 'reaktiv-workbook-'));
try {
  cpSync(path.join(root, 'packages/reaktiv-workbook'), staged, {recursive: true});
  cpSync(path.join(root, 'LICENSE'), path.join(staged, 'LICENSE'));
  const manifest = path.join(staged, 'pyproject.toml');
  const template = readFileSync(manifest, 'utf8');
  const filled = template
    .replace(/^version = "0\.0\.0"$/m, `version = "${version}"`)
    .replace(/^dependencies = \["dataworkbook"\]$/m, `dependencies = ["dataworkbook==${version}"]`);
  if (!filled.includes(`version = "${version}"`) || !filled.includes(`dataworkbook==${version}`)) {
    throw new Error('packages/reaktiv-workbook/pyproject.toml no longer has the version and dependency lines to fill');
  }
  writeFileSync(manifest, filled);
  rmSync(path.join(root, 'release/reaktiv-workbook'), {recursive: true, force: true});
  execFileSync('uv', ['build', '--no-sources', '--out-dir', path.join(root, 'release/reaktiv-workbook')], {cwd: staged, stdio: 'inherit'});
} finally {
  rmSync(staged, {recursive: true, force: true});
}
