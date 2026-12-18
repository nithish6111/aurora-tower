// Re-encodes images/clips/clip-{a,b,c}.mp4 to all-keyframe H.264 (-g 1) in public/clips
// so scroll scrubbing seeks instantly (clip c only plays forward, so it keeps a normal GOP), and writes public/clips/manifest.json.
// No clips yet: the manifest is empty and the site uses the still-image transitions.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const srcDir = join(root, 'images/clips');
const outDir = join(root, 'public/clips');
mkdirSync(outDir, { recursive: true });
const manifest = {};

for (const id of ['a', 'b', 'c']) {
  const src = join(srcDir, `clip-${id}.mp4`);
  if (!existsSync(src)) continue;
  try {
  const variants = { desk: 1920, mob: 960 };
  for (const [tag, w] of Object.entries(variants)) {
    const out = join(outDir, `clip-${id}-${tag}.mp4`);
    if (!existsSync(out) || statSync(out).mtimeMs < statSync(src).mtimeMs) {
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', src, '-an',
        '-vf', `scale='min(${w},iw)':-2,fps=24`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '24',
        '-g', id === 'c' ? '48' : '1', '-keyint_min', id === 'c' ? '24' : '1', '-sc_threshold', '0', '-pix_fmt', 'yuv420p',
        '-movflags', '+faststart', out]);
      console.log('encoded', out);
    }
  }
  } catch {
    // A clip still being written: keep the last good encode if there is one, never fail the build.
    console.warn(`clip-${id}: source unreadable, keeping previous encode`);
    if (!existsSync(join(outDir, `clip-${id}-desk.mp4`))) continue;
  }
  const dur = probe(src) ?? probe(join(outDir, `clip-${id}-desk.mp4`));
  manifest[id] = { desk: `clips/clip-${id}-desk.mp4`, mob: `clips/clip-${id}-mob.mp4`, duration: dur };
}
writeFileSync(join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('clips:', Object.keys(manifest).join(', ') || 'none (stills fallback)');

function probe(f) {
  try { return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim()); }
  catch { return null; }
}
