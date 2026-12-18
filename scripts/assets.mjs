// Builds AVIF + WebP sizes in public/img from the source images and writes public/img/manifest.json.
// Every slot takes the first source that exists: new art dropped into images/new/ (matched by words in the
// file name) wins over the cleaned images in images/, which win over the older brand photos in aurora/.
// Only changed sources are re-encoded. Run: npm run assets (the build runs it too).
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';

const root = resolve(import.meta.dirname, '..');
const brand = resolve(root, '../../..'); // aurora/ (older brand photos)
const out = join(root, 'public/img');
const newDir = join(root, 'images/new');
mkdirSync(out, { recursive: true });

const fresh = existsSync(newDir) ? readdirSync(newDir).filter((f) => /\.(png|jpe?g|webp|avif)$/i.test(f)) : [];
/** A file in images/new/ whose name holds every word, e.g. ['city', 'bath'] matches "city-room-bath.png". */
const drop = (...words) => {
  const f = fresh.find((n) => words.every((w) => n.toLowerCase().includes(w)));
  return f ? join(newDir, f) : null;
};
const img = (f) => join(root, 'images', f);
const old = (f) => join(brand, f);

// Slot name -> candidate sources, best first. A slot with no source is left out (the page skips it).
const slots = {
  tower: [img('aurora-tower-dusk.png')],
  reception: [img('aurora-reception.png')],
  'cut-city': [img('aurora-cutaway-city-room.png')],
  'cut-suite': [img('aurora-cutaway-house-suite.png')],
  living: [drop('suite', 'living'), img('aurora-suite-living.png')],
  bath: [drop('suite', 'bath'), img('aurora-suite-bath.png')],
  'suite-bed': [drop('suite', 'bed'), old('aurora-suite.jpg')],
  'room-city': [drop('city', 'bed'), old('aurora-room-city.jpg')],
  'bath-city': [drop('city', 'bath')],
  'bath-city-high': [drop('mid', 'bathroom')],
  'terrace-suite': [drop('suite', 'terrace')],
  'terrace-city': [drop('city', 'terrace')],
  lobby: [drop('lobby'), old('aurora-hero.jpg')],
  'corridor-city': [img('aurora-corridor-city.png')],
  'corridor-suite': [img('aurora-corridor-suite.png')],
  'door-city-1': [img('aurora-door-city-1.png')],
  'door-city-2': [img('aurora-door-city-2.png')],
  'door-city-3': [img('aurora-door-city-3.png')],
  'door-city-4': [img('aurora-door-city-4.png')],
  'door-suite-1': [img('aurora-door-suite-1.png')],
  'door-suite-2': [img('aurora-door-suite-2.png')],
  'foyer-gym': [img('aurora-foyer-gym.png')],
  'foyer-gym-open': [img('aurora-foyer-gym-open.png')],
  'foyer-roof': [img('aurora-foyer-roof.png')],
  'foyer-roof-open': [img('aurora-foyer-roof-open.png')],
  dining: [drop('dining')], // the old dining photo shows mountains: no NYC dining until new art lands
};
const widths = [640, 1024, 1600, 1920, 2720]; // 2720: the 2K tower stays sharp on Retina through the push-in

const prevPath = join(out, 'manifest.json');
const prev = existsSync(prevPath) ? JSON.parse(readFileSync(prevPath, 'utf8')) : {};
const manifest = {};

for (const [name, list] of Object.entries(slots)) {
  const src = list.find((f) => f && existsSync(f));
  if (!src) continue;
  const meta = await sharp(src).metadata();
  const ws = widths.filter((w) => w <= meta.width);
  if (meta.width < 1920 && !ws.includes(meta.width)) ws.push(meta.width);
  const entry = { src: src.replace(`${root}/`, ''), w: ws, ratio: +(meta.width / meta.height).toFixed(4), mtime: statSync(src).mtimeMs };
  const same = prev[name] && prev[name].src === entry.src && prev[name].mtime === entry.mtime
    && ws.every((w) => existsSync(join(out, `${name}-${w}.avif`)) && existsSync(join(out, `${name}-${w}.webp`)));
  if (!same) {
    for (const w of ws) {
      const pic = sharp(src).resize({ width: w });
      await pic.clone().avif({ quality: 56, effort: 6 }).toFile(join(out, `${name}-${w}.avif`));
      await pic.clone().webp({ quality: 82, effort: 5 }).toFile(join(out, `${name}-${w}.webp`));
    }
    console.log('built', name, '<-', entry.src);
  }
  manifest[name] = entry;
}
writeFileSync(prevPath, JSON.stringify(manifest, null, 2));
console.log('slots:', Object.keys(manifest).join(', '));
if (!manifest.tower) process.exit(1);
