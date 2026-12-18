// Images come from public/img/manifest.json (written by scripts/assets.mjs), so a slot swaps in by file name.
const base = import.meta.env.BASE_URL;
let IMG = {};

/** Load the image manifest once, before anything renders a picture. */
export async function loadImages() {
  try {
    const r = await fetch(`${base}img/manifest.json`, { cache: 'no-cache' });
    if (r.ok) IMG = await r.json();
  } catch { IMG = {}; }
  return IMG;
}

/** True when a slot has an image built. */
export const has = (name) => Boolean(IMG[name]);
/** The first slot in the list that has an image. */
export const pick = (...names) => names.find(has) || names.at(-1);

const v = (name) => (IMG[name].mtime ? `?v=${Math.round(IMG[name].mtime).toString(36)}` : ''); // new art never hides behind a cached copy
const set = (name, ext) => IMG[name].w.map((w) => `${base}img/${name}-${w}.${ext}${v(name)} ${w}w`).join(', ');

/** <picture> markup with AVIF + WebP sources at every built width. */
export function picture(name, { alt = '', sizes = 'max(100vw, 177.78svh)', cls = '', eager = false } = {}) {
  const e = IMG[name];
  if (!e) return '';
  const top = e.w.at(-1);
  return `<picture class="${cls}">
    <source type="image/avif" srcset="${set(name, 'avif')}" sizes="${sizes}">
    <source type="image/webp" srcset="${set(name, 'webp')}" sizes="${sizes}">
    <img src="${base}img/${name}-${top}.webp${v(name)}" alt="${alt}" width="${top}" height="${Math.round(top / e.ratio)}" decoding="async"
      ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} draggable="false">
  </picture>`;
}

/** Warm the cache for an image at the width the screen will want. */
export function preload(name) {
  if (!IMG[name]) return Promise.resolve();
  const want = Math.min(window.innerWidth * Math.min(devicePixelRatio, 2), 1920);
  const w = IMG[name].w.find((s) => s >= want) || IMG[name].w.at(-1);
  const img = new Image();
  img.decoding = 'async';
  img.src = `${base}img/${name}-${w}.${supportsAvif ? 'avif' : 'webp'}${v(name)}`;
  return img.decode?.().catch(() => {}) ?? Promise.resolve();
}

let supportsAvif = true;
const probe = new Image();
probe.onerror = () => { supportsAvif = false; };
probe.src = 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=';

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isMobile = () => window.matchMedia('(max-width: 820px)').matches;
