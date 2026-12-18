// Renders a flat perspective photo from a 360 panorama, so a view's still matches its 360 exactly.
// node scripts/still.mjs <pano.png> <out.png> <yaw> [pitch=0] [hfov=90] [w=2400] [h=1500] [vfov=154.3]
import sharp from 'sharp';
const [src, out, yaw, pitch = '0', hfov = '90', w = '2400', h = '1500', vfov = '154.3'] = process.argv.slice(2);
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = +w, H = +h, SW = info.width, SH = info.height, rad = Math.PI / 180;
const f = W / 2 / Math.tan((+hfov * rad) / 2), yw = +yaw * rad, pt = +pitch * rad, vspan = +vfov * rad;
const o = Buffer.alloc(W * H * 3);
const at = (x, y, c) => data[(y * SW + x) * 3 + c];
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  let x = i - W / 2, y = -(j - H / 2), z = f;            // camera ray (x right, y up, z forward)
  const y2 = y * Math.cos(pt) + z * Math.sin(pt), z2 = -y * Math.sin(pt) + z * Math.cos(pt); // pitch
  const lon = Math.atan2(x, z2) + yw, lat = Math.atan2(y2, Math.hypot(x, z2));
  let u = ((lon / (2 * Math.PI) + 0.5) % 1 + 1) % 1 * SW, v = (0.5 - lat / vspan) * SH;
  v = Math.max(0, Math.min(SH - 1.001, v));
  const x0 = Math.floor(u) % SW, x1 = (x0 + 1) % SW, y0 = Math.floor(v), y1 = Math.min(SH - 1, y0 + 1), fx = u - Math.floor(u), fy = v - y0;
  for (let c = 0; c < 3; c++) o[(j * W + i) * 3 + c] = (at(x0, y0, c) * (1 - fx) + at(x1, y0, c) * fx) * (1 - fy) + (at(x0, y1, c) * (1 - fx) + at(x1, y1, c) * fx) * fy;
}
await sharp(o, { raw: { width: W, height: H, channels: 3 } }).png().toFile(out);
console.log('still', out);
