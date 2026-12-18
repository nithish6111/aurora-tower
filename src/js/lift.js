import { gsap } from 'gsap';
import { FLOORS } from './data.js';
import { picture, reducedMotion } from './media.js';

// The lift: a car seen from inside, its bronze doors, the floor display and the button panel.
// A floor button closes the doors, the car travels (the display counts the floors, easing in and out),
// it settles, chimes, and the doors open on that floor. "Step out" goes there.
const pad = (n) => String(n).padStart(2, '0');
const PANO = `${import.meta.env.BASE_URL}pano/`;
// What the doors open on: a photo for the lobby and the room floors, the centre of the 360 for the gym and the roof.
const SCENE = (n) => (n === 1 ? { img: 'reception' } : n <= 20 ? { img: 'corridor-city' } : n <= 25 ? { img: 'corridor-suite' }
  : { pano: n === 26 ? 'gym-pool' : 'roof-terrace' });
const sceneKey = (n) => { const s = SCENE(n); return s.img ?? s.pano; };

let audio = null;
function tone(freqs, { gain = 0.05, decay = 1.6, at = 0 } = {}) {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = audio.currentTime + at;
    for (const f of freqs) {
      const o = audio.createOscillator(); const g = audio.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + decay + 0.05);
    }
  } catch { /* no sound: fine */ }
}
// A real hall chime: one stroke going up, two going down.
const chime = (up) => { tone([1318.5, 2637], { gain: 0.045 }); if (!up) tone([1046.5, 2093], { gain: 0.045, at: 0.42 }); };
function hum(on) {
  if (!audio) return;
  if (on) {
    const o = audio.createOscillator(); const g = audio.createGain();
    o.type = 'sine'; o.frequency.value = 58; g.gain.value = 0;
    g.gain.linearRampToValueAtTime(0.03, audio.currentTime + 0.8);
    o.connect(g).connect(audio.destination); o.start();
    hum.node = { o, g };
  } else if (hum.node) {
    const { o, g } = hum.node; hum.node = null;
    g.gain.cancelScheduledValues(audio.currentTime); g.gain.setValueAtTime(g.gain.value, audio.currentTime);
    g.gain.linearRampToValueAtTime(0, audio.currentTime + 0.6); o.stop(audio.currentTime + 0.7);
  }
}

export function initLift({ onArrive }) {
  const floors = [...FLOORS].reverse();
  const keys = [...new Set(FLOORS.map((f) => sceneKey(f.n)))];
  const view = document.createElement('section');
  view.className = 'lift';
  view.hidden = true;
  view.setAttribute('aria-label', 'The lift');
  view.innerHTML = `
    <div class="lift__outside">${keys.map((k) => {
      const n = FLOORS.find((f) => sceneKey(f.n) === k).n; const s = SCENE(n);
      return `<div class="lift__scene" data-k="${k}">${s.img ? picture(s.img, { sizes: '100vw' }) : `<i style="background-image:url(${PANO}${s.pano}.webp)"></i>`}</div>`;
    }).join('')}</div>
    <div class="lift__car">
      <div class="lift__doors" aria-hidden="true"><span class="lift__door lift__door--l"></span><span class="lift__door lift__door--r"></span><span class="lift__seam"></span></div>
      <div class="lift__wall" aria-hidden="true"></div>
      <div class="lift__jamb" aria-hidden="true"></div>
      <div class="lift__display" role="status" aria-live="polite">
        <span class="lift__arrow" aria-hidden="true"></span><b class="lift__num">01</b><small class="lift__name">Lobby &amp; Hearth</small>
      </div>
      <div class="lift__cop" role="group" aria-label="Floor buttons">
        <p class="lift__brand" aria-hidden="true">The Aurora</p>
        <div class="lift__keys">${floors.map((f) => `<button type="button" class="lift__key" data-n="${f.n}" aria-label="Floor ${f.n}, ${f.title}"><span>${f.n === 1 ? 'L' : f.n}</span></button>`).join('')}
          <button type="button" class="lift__key lift__key--op" data-op="open" aria-label="Open the doors"><span>◂▸</span></button>
          <button type="button" class="lift__key lift__key--op" data-op="close" aria-label="Close the doors"><span>▸◂</span></button>
        </div>
      </div>
      <div class="lift__shade" aria-hidden="true"></div>
    </div>
    <button type="button" class="btn btn--solid lift__out" hidden></button>
    <button type="button" class="btn btn--glass lift__exit"><span aria-hidden="true">←</span> Back to reception</button>`;
  document.body.append(view);

  const $ = (s) => view.querySelector(s);
  const car = $('.lift__car');
  const [doorL, doorR] = view.querySelectorAll('.lift__door');
  const num = $('.lift__num'); const name = $('.lift__name'); const arrow = $('.lift__arrow');
  const out = $('.lift__out');
  const floorOf = (n) => FLOORS.find((f) => f.n === n);
  const quick = () => reducedMotion();

  let at = 1; let open = false; let busy = false; let queue = [];

  function setScene(n) { view.querySelectorAll('.lift__scene').forEach((s) => s.classList.toggle('is-on', s.dataset.k === sceneKey(n))); }
  function setDisplay(n, dir = 0) {
    num.textContent = n === 1 ? 'L' : pad(n);
    name.textContent = floorOf(n).title;
    arrow.dataset.dir = dir > 0 ? 'up' : dir < 0 ? 'down' : '';
  }
  function showOut() {
    const f = floorOf(at);
    out.innerHTML = at === 1 ? 'Step out to the lobby <span aria-hidden="true">→</span>' : `Step out · ${f.title} <span aria-hidden="true">→</span>`;
    out.hidden = false;
    if (!quick()) gsap.fromTo(out, { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' });
  }
  const doors = (to, dur) => new Promise((done) => {
    open = to === 'open';
    if (!open) out.hidden = true;
    const x = open ? 100 : 0;
    if (quick()) { gsap.set(doorL, { xPercent: -x }); gsap.set(doorR, { xPercent: x }); return done(); }
    gsap.to([doorL, doorR], { xPercent: (i) => (i ? x : -x), duration: dur ?? (open ? 1.7 : 1.5), ease: open ? 'power2.inOut' : 'power3.inOut', overwrite: true,
      onComplete: () => { if (!open) gsap.fromTo(car, { y: 0 }, { y: 1.2, duration: 0.06, yoyo: true, repeat: 1 }); done(); } });
  });
  const wait = (s) => new Promise((r) => setTimeout(r, quick() ? 0 : s * 1000));

  async function travel(to) {
    const dir = Math.sign(to - at);
    const span = Math.abs(to - at);
    setDisplay(at, dir);
    await wait(0.45);
    hum(true);
    const shake = quick() ? null : gsap.to(car, { y: '+=0.7', duration: 0.07, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    view.classList.add('is-moving'); view.dataset.dir = dir > 0 ? 'up' : 'down';
    const ride = { f: at };
    await new Promise((done) => {
      if (quick()) { ride.f = to; return done(); }
      gsap.to(ride, { f: to, duration: Math.min(10, 2.2 + span * 0.32), ease: 'power2.inOut',
        onUpdate: () => { const n = Math.round(ride.f); if (n !== at) { at = n; setDisplay(at, dir); } }, onComplete: done });
    });
    at = to;
    shake?.kill(); hum(false);
    view.classList.remove('is-moving');
    // The car settles into the floor, then the chime.
    if (!quick()) await new Promise((done) => gsap.fromTo(car, { y: dir * -3 }, { y: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)', onComplete: done }));
    setDisplay(at, dir);
    chime(dir > 0);
  }

  async function run() {
    if (busy) return;
    busy = true;
    while (queue.length) {
      // Keep going the way the car is going: serve the nearest call in that direction first.
      const dir = Math.sign(queue[0] - at) || 1;
      const ahead = queue.filter((n) => Math.sign(n - at) === dir).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
      const to = ahead[0] ?? queue[0];
      queue = queue.filter((n) => n !== to);
      if (open) await doors('close');
      await wait(0.3);
      await travel(to);
      setScene(to);
      view.querySelector(`.lift__key[data-n="${to}"]`)?.classList.remove('is-lit');
      await doors('open');
      setDisplay(at, 0);
      if (queue.length) await wait(2.6);
    }
    busy = false;
    showOut();
  }

  function press(n) {
    if (n === at && !busy) { if (!open) doors('open').then(showOut); return; }
    if (queue.includes(n) || n === at) return;
    queue.push(n);
    view.querySelector(`.lift__key[data-n="${n}"]`)?.classList.add('is-lit');
    tone([880], { gain: 0.02, decay: 0.12 });
    run();
  }

  view.querySelector('.lift__cop').addEventListener('click', (e) => {
    const k = e.target.closest('.lift__key');
    if (!k) return;
    audio?.resume?.();
    if (k.dataset.op === 'open' && !busy && !open) doors('open').then(showOut);
    else if (k.dataset.op === 'close' && !busy && open) doors('close');
    else if (k.dataset.n) press(Number(k.dataset.n));
  });
  view.querySelector('.lift__keys').addEventListener('pointerover', (e) => {
    const k = e.target.closest('.lift__key[data-n]');
    if (k && !busy) name.textContent = `${Number(k.dataset.n) === 1 ? 'Lobby' : `Floor ${k.dataset.n}`} · ${floorOf(Number(k.dataset.n)).title}`;
  });
  view.querySelector('.lift__keys').addEventListener('pointerleave', () => { if (!busy) name.textContent = floorOf(at).title; });
  // Step out: the floor opens underneath while the car still covers the screen, then the car fades away over it,
  // so nothing in between (the reception, the lobby, the page) shows for a moment.
  out.addEventListener('click', () => {
    const f = floorOf(at);
    out.hidden = true;
    if (f.n === from) return close(); // back where you got in: the doors just close behind you
    onArrive(f);
    lastFocus = null;
    setTimeout(() => close(), quick() ? 0 : 950);
  });

  let lastFocus = null;
  let from = 1; // the floor you got in on (the reception is floor 1)
  function openLift(n = 1) {
    lastFocus = document.activeElement;
    at = from = floorOf(n) ? n : 1; queue = []; busy = false;
    view.querySelectorAll('.lift__key').forEach((k) => k.classList.remove('is-lit'));
    setScene(at); setDisplay(at); out.hidden = true;
    gsap.set([doorL, doorR], { xPercent: (i) => (i ? 100 : -100) }); open = true;
    view.hidden = false;
    view.querySelector(`.lift__key[data-n="${at === 27 ? 1 : 27}"]`).focus({ preventScroll: true });
    if (quick()) return gsap.set(view, { autoAlpha: 1 });
    // Step in: the car comes forward around you.
    gsap.timeline()
      .fromTo(view, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: 'power2.out' })
      .fromTo(car, { scale: 1.25 }, { scale: 1, duration: 1.4, ease: 'expo.out' }, 0)
      .fromTo('.lift__cop .lift__key', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, stagger: 0.012 }, 0.5);
  }
  function close(then) {
    if (view.hidden) return then?.();
    queue = []; gsap.killTweensOf([doorL, doorR, car]); hum(false);
    gsap.to(view, { autoAlpha: 0, duration: quick() ? 0 : 0.35, onComplete: () => { view.hidden = true; busy = false; lastFocus?.focus?.(); then?.(); } });
  }
  $('.lift__exit').addEventListener('click', () => close());
  view.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });

  return { open: openLift, close, get isOpen() { return !view.hidden; } };
}
