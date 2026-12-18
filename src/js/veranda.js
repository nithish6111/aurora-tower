import { gsap } from 'gsap';
import { ROOMS, CORRIDORS } from './data.js';
import { picture, preload, reducedMotion } from './media.js';

/**
 * The corridor walk: a room floor on the tower opens its night corridor. Stop 0 is the corridor seen from its
 * start; each later stop is one closed door, left then right, walking further in. Between stops the camera pushes
 * down the corridor still toward the next door, then turns to face it: the door's own straight-on photo swings in
 * from that side. A door opens into its room's 360 view (viewer.js); closing the room steps back out of it.
 */
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

export function initVeranda({ lenis, onOpen, onClose, onClosing, onLift }) {
  const el = Object.assign(document.createElement('div'), { className: 'veranda' });
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.hidden = true;
  document.body.append(el);

  let c = null; // the corridor shown (CORRIDORS entry)
  let floor = 0;
  let room = null;
  let wide = null;
  let shots = [];
  let target = 0;
  let pos = 0;
  let anchor = 0;
  let push = 0; // extra zoom into a door while it opens
  let raf = 0;
  let idle = 0;
  let busy = false;
  let lastFocus = null;
  let touchY = null;

  const stops = () => c.doors.length;
  const number = (i) => `${floor}${String(i + 1).padStart(2, '0')}`;
  const pct = (v) => `${v * 100}%`;

  function render() {
    const r = ROOMS[room];
    el.className = `veranda veranda--${room}`;
    el.setAttribute('aria-label', `Floor ${floor} corridor`);
    el.innerHTML = `
      <div class="veranda__box veranda__wide">
        ${picture(c.image, { alt: c.alt, sizes: '220vw', eager: true })}
        ${c.doors.map((d, i) => `<button class="veranda__door" type="button" data-door="${i}" tabindex="-1" aria-label="Walk to room ${number(i)}"
          style="left:${pct(d.at[0] - d.hit[0] / 2)};top:${pct(d.at[1] - d.hit[1] / 2)};width:${pct(d.hit[0])};height:${pct(d.hit[1])}"></button>`).join('')}
      </div>
      ${c.doors.map((d, i) => `
        <div class="veranda__box veranda__shot" data-i="${i}">
          ${picture(d.shot, { alt: `The closed door of room ${number(i)}`, sizes: '120vw' })}
          <span class="veranda__plaque" style="left:${pct(d.plaque[0])};top:${pct(d.plaque[1])}">${number(i)}</span>
          <button class="veranda__door" type="button" data-door="${i}" aria-label="Open room ${number(i)}"
            style="left:${pct(d.door[0] - d.door[2] / 2)};top:${pct(d.door[1] - d.door[3] / 2)};width:${pct(d.door[2])};height:${pct(d.door[3])}"></button>
        </div>`).join('')}
      <div class="veranda__shade"></div>
      <p class="pano-hint veranda__hint" data-hint>Scroll to walk the corridor</p>
      <button class="btn btn--solid veranda__open" type="button" data-open tabindex="-1">Open the door</button>
      <button class="btn btn--glass floor-lift" type="button" data-lift aria-label="Call the lift on floor ${floor}"><span class="floor-lift__icon" aria-hidden="true">▴▾</span> Lift</button>
      <div class="viewer__bar">
        <div class="viewer__left">
          <button class="viewer__back" type="button" data-close><span aria-hidden="true">←</span> Back to the tower</button>
          <div class="viewer__title" aria-live="polite"><small>Floor ${floor} · ${r.name}s</small><b data-title>The corridor</b></div>
        </div>
        <div class="viewer__right">
          <div class="viewer__tabs" role="tablist" aria-label="Doors on floor ${floor}">
            ${c.doors.map((d, i) => `<button type="button" role="tab" data-i="${i + 1}" aria-selected="false">${d.side === 'left' ? '←' : '→'} ${number(i)}</button>`).join('')}
          </div>
        </div>
      </div>`;
    wide = el.querySelector('.veranda__wide');
    shots = [...el.querySelectorAll('.veranda__shot')];
  }

  // Cover-fit size of a 21:9 still; 1em = 1% of its width (the plaque numbers scale with it).
  const fit = () => {
    const W = Math.max(innerWidth, innerHeight * c.ratio);
    return { W, H: W / c.ratio };
  };

  // The corridor still for a stop: the whole corridor, or pushed in toward door k (a deeper door, a longer walk).
  function frame(k, W, H) {
    const vw = innerWidth;
    const vh = innerHeight;
    if (k <= 0) return { s: 1, x: (vw - W) / 2, y: (vh - H) / 2 };
    const d = c.doors[k - 1];
    const s = d.zoom;
    const clamp = (v, min) => Math.min(0, Math.max(min, v));
    return { s, x: clamp(vw / 2 - d.at[0] * W * s, vw - W * s), y: clamp(vh * 0.5 - d.at[1] * H * s, vh - H * s) };
  }

  function draw() {
    const { W, H } = fit();
    const k = Math.floor(pos);
    const f = pos - k;
    const a = frame(k, W, H);
    const b = frame(Math.min(stops(), k + 1), W, H);
    const e = smooth((f - 0.12) / 0.76); // walk while neither door photo is up
    const lerp = (p, q) => p + (q - p) * e;
    const s = lerp(a.s, b.s);
    // Interpolate the point under the screen centre so the walk runs straight down the corridor.
    const cx = innerWidth / 2;
    const cy = innerHeight / 2;
    const px = lerp((cx - a.x) / a.s, (cx - b.x) / b.s);
    const py = lerp((cy - a.y) / a.s, (cy - b.y) / b.s);
    const bob = reducedMotion() ? 0 : Math.sin(e * Math.PI * 4) * innerHeight * 0.003 * Math.sin(e * Math.PI);
    gsap.set(wide, { width: W, height: H, fontSize: W / 100, x: cx - px * s, y: cy - py * s + bob, scale: s, transformOrigin: '0 0' });

    // Door photos: the one you leave turns away to its side, the next one turns in from its side.
    const base = { width: W, height: H, fontSize: W / 100, x: (innerWidth - W) / 2, y: (innerHeight - H) / 2, transformOrigin: '50% 50%' };
    shots.forEach((shot, i) => {
      const dir = c.doors[i].side === 'left' ? -1 : 1;
      let o = 0;
      let t = 1; // 0 = facing the door, 1 = turned away from it
      if (i === k - 1) { t = smooth(f / 0.26); o = 1 - smooth(f / 0.2); }
      if (i === k) { t = 1 - smooth((f - 0.74) / 0.26); o = smooth((f - 0.8) / 0.2); }
      const facing = i === k - 1 && f === 0;
      gsap.set(shot, { ...base, autoAlpha: o, scale: (1 + 0.12 * t) * (1 + (facing ? push : 0)),
        rotationY: -dir * 14 * t, xPercent: dir * 6 * t, filter: t > 0.01 ? `blur(${t * 14}px) brightness(${1 - t * 0.35})` : 'none', zIndex: i === k ? 2 : 1 });
    });

    const at = Math.round(pos);
    const near = Math.abs(pos - at) < 0.08 && at > 0;
    el.classList.toggle('is-at-door', near);
    el.querySelector('[data-title]').textContent = near ? `Room ${number(at - 1)}` : 'The corridor';
    el.querySelectorAll('[role="tab"]').forEach((tab) => tab.setAttribute('aria-selected', String(near && Number(tab.dataset.i) === at)));
    if (pos > 0.05) el.querySelector('[data-hint]')?.classList.add('is-gone');
  }

  function tick() {
    pos += (target - pos) * (reducedMotion() ? 1 : 0.06);
    if (Math.abs(target - pos) < 0.0005) pos = target;
    draw();
    raf = requestAnimationFrame(tick);
  }

  const goTo = (k) => { target = Math.max(0, Math.min(stops(), k)); };
  const jump = (k) => { goTo(k); anchor = target; }; // tabs, keys and doors: go straight there
  // One scroll gesture walks at most one door: the walk is held within a step of the door it last settled on.
  function nudge(dy) {
    if (busy) return;
    goTo(Math.max(anchor - 1, Math.min(anchor + 1, target + dy / 700)));
    clearTimeout(idle);
    idle = setTimeout(() => { goTo(Math.round(target)); anchor = target; }, 220);
  }

  function open(roomId, n) {
    room = roomId;
    floor = n;
    c = CORRIDORS[roomId];
    lastFocus = document.activeElement;
    target = pos = anchor = 0;
    push = 0;
    render();
    el.hidden = false;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    cancelAnimationFrame(raf);
    tick();
    const quick = reducedMotion();
    gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: quick ? 0.01 : 0.9, ease: 'power2.out' });
    if (!quick) {
      gsap.fromTo(wide.querySelector('img'), { scale: 1.1, filter: 'blur(10px)' }, { scale: 1, filter: 'blur(0px)', duration: 1.8, ease: 'expo.out', clearProps: 'filter' });
      gsap.from(el.querySelectorAll('.viewer__left > *, .viewer__right > *'), { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08, ease: 'expo.out', delay: 0.5 });
    }
    setTimeout(() => el.querySelector('[data-close]')?.focus({ preventScroll: true }), 600);
    c.doors.forEach((d) => preload(d.shot));
  }

  /** Walk to a door (from the corridor), or push through it into the room (when you are facing it). */
  function enter(i) {
    if (busy) return;
    if (Math.abs(pos - (i + 1)) > 0.08) return jump(i + 1);
    busy = true;
    pos = target = i + 1;
    gsap.timeline()
      .to(window, { duration: 0.9, ease: 'power2.in', onUpdate() { push = this.progress() * 0.9; } })
      .to(el.querySelector('.veranda__shade'), { autoAlpha: 1, duration: 0.6, ease: 'power2.in' }, '-=0.6')
      .add(() => onOpen(room, floor, number(i)));
  }

  /** The room closed: step back out of the door. */
  function back() {
    document.documentElement.style.overflow = 'hidden';
    lenis?.stop();
    gsap.timeline({ onComplete: () => { busy = false; el.querySelector('[data-open]')?.focus({ preventScroll: true }); } })
      .to(el.querySelector('.veranda__shade'), { autoAlpha: 0, duration: 0.8, ease: 'power2.out' }, 0)
      .to(window, { duration: 1.2, ease: 'expo.out', onUpdate() { push = (1 - this.progress()) * 0.9; } }, 0);
  }

  function close({ quick = false } = {}) {
    if (el.hidden) return;
    onClosing?.(); // the page behind gets ready (e.g. back on the tower) before the corridor fades
    const done = () => {
      cancelAnimationFrame(raf);
      el.hidden = true;
      el.innerHTML = '';
      busy = false;
      document.documentElement.style.overflow = '';
      lenis?.start();
      onClose?.();
      if (!quick) lastFocus?.focus?.({ preventScroll: true });
    };
    if (quick || reducedMotion()) return done();
    gsap.to(el, { autoAlpha: 0, duration: 0.8, ease: 'power2.inOut', onComplete: done });
  }

  el.addEventListener('wheel', (e) => { e.preventDefault(); nudge(e.deltaY); }, { passive: false });
  el.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (touchY == null) return;
    nudge((touchY - e.touches[0].clientY) * 2.2);
    touchY = e.touches[0].clientY;
  }, { passive: true });
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return close();
    if (e.target.closest('[data-lift]')) return busy || onLift?.(floor);
    const door = e.target.closest('[data-door]');
    if (door) return enter(Number(door.dataset.door));
    if (e.target.closest('[data-open]')) return enter(Math.round(pos) - 1);
    const tab = e.target.closest('[role="tab"]');
    if (tab && !busy) jump(Number(tab.dataset.i));
  });
  el.addEventListener('keydown', (e) => {
    if (busy) return;
    if (e.key === 'Escape') return close();
    if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); jump(Math.round(target) + 1); }
    if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); jump(Math.round(target) - 1); }
  });
  addEventListener('resize', () => { if (!el.hidden) draw(); });

  // ?walk-debug: window.__walk(p) freezes the walk at any point, for checking the frames in between.
  if (location.search.includes('walk-debug')) window.__walk = (p) => { pos = target = anchor = p; };

  return { open, close, back, isOpen: () => !el.hidden };
}
