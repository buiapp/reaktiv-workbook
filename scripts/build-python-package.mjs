// Release preparation only: consumers install a wheel or sdist without Node.
import {execFileSync} from 'node:child_process';
import {cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const run = (cmd, args, env = {}) => execFileSync(cmd, args, {cwd: root, stdio: 'inherit', env: {...process.env, ...env}});
run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build'], {REAKTIV_WORKBOOK_SHARE_BUILD: '1'});
const target = path.join(root, 'python/reaktiv_workbook/web');
rmSync(target, {recursive: true, force: true});
cpSync(path.join(root, 'dist/reaktiv-workbook/browser'), target, {recursive: true, filter: file => !file.endsWith('.map')});
const notices = path.join(root, 'dist/reaktiv-workbook/3rdpartylicenses.txt');
if (!existsSync(notices)) throw new Error('Frontend third-party license notices are missing');
cpSync(notices, path.join(target, '3rdpartylicenses.txt'));
rmSync(path.join(root, 'python/reaktiv_workbook.egg-info'), {recursive: true, force: true});
rmSync(path.join(root, 'build'), {recursive: true, force: true});
run('uv', ['build', '--no-sources', '--out-dir', 'release/python']);

// `dataworkbook` (packages/dataworkbook): the upcoming name, released with the same
// version and pinned to this exact reaktiv-workbook release.
const version = /^version = "([^"]+)"$/m.exec(readFileSync(path.join(root, 'pyproject.toml'), 'utf8'))?.[1];
if (!version) throw new Error('pyproject.toml has no project version');
const staged = mkdtempSync(path.join(tmpdir(), 'dataworkbook-'));
try {
  cpSync(path.join(root, 'packages/dataworkbook'), staged, {recursive: true});
  cpSync(path.join(root, 'LICENSE'), path.join(staged, 'LICENSE'));
  const manifest = path.join(staged, 'pyproject.toml');
  const template = readFileSync(manifest, 'utf8');
  const filled = template
    .replace(/^version = "0\.0\.0"$/m, `version = "${version}"`)
    .replace(/^dependencies = \["reaktiv-workbook"\]$/m, `dependencies = ["reaktiv-workbook==${version}"]`);
  if (!filled.includes(`version = "${version}"`) || !filled.includes(`reaktiv-workbook==${version}`)) {
    throw new Error('packages/dataworkbook/pyproject.toml no longer has the version and dependency lines to fill');
  }
  writeFileSync(manifest, filled);
  rmSync(path.join(root, 'release/dataworkbook'), {recursive: true, force: true});
  execFileSync('uv', ['build', '--out-dir', path.join(root, 'release/dataworkbook')], {cwd: staged, stdio: 'inherit'});
} finally {
  rmSync(staged, {recursive: true, force: true});
}
