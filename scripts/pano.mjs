// Builds the 360 rooms: images/pano/<room-id>.png (equirectangular, full 360 wide; any height, e.g. 21:9 covers
// about 154 degrees vertically) -> public/pano/<room-id>.webp (desktop) and <room-id>-m.webp (mobile), and writes
// public/pano/manifest.json with each one's vertical coverage. Doors and start yaw live in public/pano/pano.json.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const root = resolve(import.meta.dirname, '..');
const src = join(root, 'images/pano');
const out = join(root, 'public/pano');
mkdirSync(out, { recursive: true });
const manifest = {};
const files = existsSync(src) ? readdirSync(src).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)) : [];

for (const f of files) {
  const id = f.replace(/\.[^.]+$/, '');
  const from = join(src, f);
  const meta = await sharp(from).metadata();
  const sizes = { desk: Math.min(meta.width, 4096), mob: Math.min(meta.width, 2048) };
  const entry = { vfov: +((360 * meta.height) / meta.width).toFixed(2) };
  for (const [tag, w] of Object.entries(sizes)) {
    const name = `${id}${tag === 'mob' ? '-m' : ''}.webp`;
    const to = join(out, name);
    if (!existsSync(to) || statSync(to).mtimeMs < statSync(from).mtimeMs) {
      await sharp(from).resize({ width: w }).webp({ quality: tag === 'mob' ? 84 : 90, effort: 5 }).toFile(to);
      console.log('pano', name);
    }
    // ?v= changes whenever the picture does, so browsers never show a cached old 360.
    entry[tag] = `${name}?v=${createHash('md5').update(readFileSync(to)).digest('hex').slice(0, 8)}`;
  }
  manifest[id] = entry;
}
writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
