/**
 * Генерирует icon.png, icon.ico, icon.icns из assets/icons/icon.svg (icon-gen).
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');

const root = path.join(__dirname, '..');
const svg = path.join(root, 'assets', 'icons', 'icon.svg');
const outDir = path.join(root, 'assets', 'icons', '_generated');
const iconsDir = path.join(root, 'assets', 'icons');

if (!fs.existsSync(svg)) {
  console.error('Missing', svg);
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

execSync(
  `npx icon-gen -i "${svg}" -o "${outDir}" --ico --icns --favicon`,
  { cwd: root, stdio: 'inherit' }
);

function findLargestPng(dir) {
  if (!fs.existsSync(dir)) return null;
  const files = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.png'))
    .map((name) => {
      const full = path.join(dir, name);
      const match = name.match(/(\d+)/);
      return { full, size: match ? Number(match[1]) : 0 };
    })
    .sort((a, b) => b.size - a.size);
  return files[0]?.full || null;
}

let png256 =
  findLargestPng(outDir) ||
  (() => {
    const tmpPng = os.tmpdir();
    const tempDirs = fs.readdirSync(tmpPng).filter((name) => /^[0-9a-f-]{36}$/i.test(name));
    for (const dir of tempDirs) {
      const found = findLargestPng(path.join(tmpPng, dir));
      if (found) return found;
    }
    return null;
  })();

const ico = path.join(outDir, 'app.ico');
const icns = path.join(outDir, 'app.icns');

if (!png256 || !fs.existsSync(ico) || !fs.existsSync(icns)) {
  console.error('Icon generation incomplete.', { png256, ico, icns });
  process.exit(1);
}

for (const [src, dest] of [
  [png256, path.join(iconsDir, 'icon.png')],
  [png256, path.join(iconsDir, 'icon-256.png')],
  [ico, path.join(iconsDir, 'icon.ico')],
  [icns, path.join(iconsDir, 'icon.icns')],
]) {
  fs.copyFileSync(src, dest);
}

console.log('Icons written to assets/icons/');
