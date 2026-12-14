// Packs the built plugin into release/<name>-<version>.zip: package.json + the READMEs (English,
// Simplified Chinese, Japanese) + dist/, which is all Logseq needs to load it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

interface PackageJson {
  name: string;
  version: string;
}

const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as PackageJson;
if (!existsSync('dist/index.html')) {
  console.error('dist/ is missing: run "pnpm build" first');
  process.exit(1);
}
const READMES = ['README.md', 'README.zh-CN.md', 'README.ja.md'];
const file = `release/${pkg.name}-${pkg.version}.zip`;
mkdirSync('release', { recursive: true });
rmSync(file, { force: true });
execFileSync('zip', ['-qr', file, 'package.json', ...READMES, 'dist'], { stdio: 'inherit' });
console.log(`packed ${file}`);
