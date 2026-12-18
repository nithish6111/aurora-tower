// Blend a 360 panorama's wrap seam: spreads the left/right edge colour difference over K px each side.
// node scripts/seam.mjs images/pano/<id>.png [K]
import sharp from 'sharp';
const [file, k = '180'] = process.argv.slice(2); const K = +k, R = 10;
const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info, C = 3, px = (x, y, c) => data[(y * W + x) * C + c];
const edge = (x0, y, c) => (px(x0, y, c) + px(x0 + (x0 ? -1 : 1), y, c) + px(x0 + (x0 ? -2 : 2), y, c)) / 3;
const diff = Array.from({ length: H }, (_, y) => [0, 1, 2].map((c) => edge(W - 1, y, c) - edge(0, y, c)));
const smooth = diff.map((_, y) => [0, 1, 2].map((c) => { let s = 0, n = 0; for (let j = Math.max(0, y - R); j <= Math.min(H - 1, y + R); j++) { s += diff[j][c]; n++; } return s / n; }));
for (let y = 0; y < H; y++) for (let x = 0; x < K; x++) {
  const w = (1 - x / K) ** 2 / 2;
  for (let c = 0; c < C; c++) {
    const d = smooth[y][c] * w, l = (y * W + x) * C + c, r = (y * W + (W - 1 - x)) * C + c;
    data[l] = Math.max(0, Math.min(255, data[l] + d)); data[r] = Math.max(0, Math.min(255, data[r] - d));
  }
}
await sharp(data, { raw: { width: W, height: H, channels: C } }).png().toFile(file + '.tmp');
console.log('seam blended', file);
