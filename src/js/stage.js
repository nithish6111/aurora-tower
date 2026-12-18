import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BEATS } from './data.js';
import { has, picture, preload, reducedMotion, isMobile } from './media.js';

gsap.registerPlugin(ScrollTrigger);

/**
 * The whole site is one pinned film: tower -> climb -> the 360 lobby (desk.js) ->
 * Hearth -> the reserve sheet over the last frame. The reception layer is the old facade layer. The room plans (the
 * cutaway) are no longer in the film: the directory opens them over the reception (openPlans).
 */
export function initStage({ floors, lenis, suite, desk, onLobby, onReception }) {
  const $ = (s) => document.querySelector(s);
  const story = $('#story');
  const towerFrame = $('[data-frame="tower"]');
  const facadeFrame = $('[data-frame="facade"]');
  const facade = $('[data-layer="facade"]');
  const suiteLayer = $('[data-layer="suite"]');
  const cut = $('[data-cut]');
  const panel = $('[data-panel]');
  const reserve = $('[data-layer="reserve"]');
  const sheet = reserve.querySelector('.sheet');
  const rail = $('[data-rail]');
  const reduced = reducedMotion();
  const z = (v) => (reduced ? 1 : v); // reduced motion: no scaling
  const blur = (px) => (reduced ? 'blur(0px)' : `blur(${px}px)`);


  // Full-frame beats after the rooms, only those whose art exists.
  const beats = BEATS.filter((b) => has(b.slot));
  $('[data-beats]').outerHTML = beats.map((b) => `
    <div class="layer layer--beat" data-layer="${b.id}" id="${b.id}" role="region" aria-labelledby="${b.id}-title">
      <div class="frame" data-frame="${b.id}">${picture(b.slot, { alt: '' })}</div>
      <div class="beat__shade" aria-hidden="true"></div>
      <div class="beat__copy">
        <p class="eyebrow">${b.eyebrow}</p>
        <h2 id="${b.id}-title">${b.title}</h2>
        <p>${b.text}</p>
        <dl class="facts">${b.facts.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>
      </div>
    </div>`).join('');

  // Story beats as fractions of the scroll. The tail grows with the beats that exist.
  const A = [0.04, 0.34]; // push-in to the ground floor, climb to the roof, iris into the facade
  const CLIMB = [0.1, 0.3];
  const DESK = [0.37, 0.5]; // the camera walks in from the lobby door to the reception desk, then holds there
  const BEAT0 = 0.66; // the first beat after the reception
  const BEAT = 0.11;
  const beatAt = beats.map((b, i) => BEAT0 + i * BEAT);
  const R = BEAT0 + beats.length * BEAT; // reserve starts
  const span = R + 0.12; // reserve settles, then a short hold
  const f = (v) => v / span; // map story units to 0..1
  const marks = { top: 0, tower: f(CLIMB[1] - 0.03), house: f(0.56), lobby: f(0.56), reserve: f(R + 0.1) };
  beats.forEach((b, i) => { marks[b.id] = f(beatAt[i] + 0.05); });
  story.dataset.span = span;
  story.style.setProperty('--len', `${Math.round(span * (isMobile() ? 860 : 1000))}svh`);

  const tl = gsap.timeline({ defaults: { ease: 'none' }, paused: true });
  const at = (v) => f(v);

  // Hero copy leaves.
  tl.to('[data-cue]', { autoAlpha: 0, duration: at(0.03) }, at(0.01))
    .to('[data-hero]', { autoAlpha: 0, y: reduced ? 0 : -40, duration: at(0.06), ease: 'power1.in' }, at(0.02));

  // A: tower -> ground floor -> roof -> facade. The camera pushes in until the tower fills a third of the frame,
  // landing on the ground floor, then scroll climbs it floor by floor to the roof (the floors stay live: they share
  // the image's transform, so hovering any floor still shows its card). At the roof the facade opens through a
  // soft-edged iris while the camera dives on: no blur, no full-frame crossfade.
  const ZOOM = 2.2;
  const look = (v) => (reduced ? 0 : -ZOOM * (v - 0.5) * 100); // yPercent that puts image height v at the centre
  const PUSH = CLIMB[1]; // the iris starts to open here
  const IRIS = 0.035;
  tl.fromTo(towerFrame, { scale: 1, xPercent: 0, yPercent: 0 },
    { scale: z(ZOOM), yPercent: look(0.66), transformOrigin: '50% 50%', duration: at(CLIMB[0] - A[0]), ease: 'power2.inOut' }, at(A[0]))
    .to(towerFrame, { yPercent: look(0.24), duration: at(CLIMB[1] - CLIMB[0]), ease: 'sine.inOut' }, at(CLIMB[0]))
    .to(towerFrame, { scale: z(ZOOM * 1.4), duration: at(IRIS), ease: 'power2.in' }, at(PUSH)) // the dive hides inside the iris
    .set(facade, { autoAlpha: 1, '--iris': 0 }, at(PUSH - 0.001))
    .fromTo(facade, { '--iris': 0 }, { '--iris': 150, duration: at(IRIS), ease: 'power2.in' }, at(PUSH))
    .fromTo(facadeFrame, { scale: z(1.15), transformOrigin: '50% 55%' },
      { scale: 1, duration: at(IRIS + 0.03), ease: 'power2.out' }, at(PUSH))
    .set(desk.look, { yaw: -50, pitch: 0, fov: 72 }, at(PUSH)) // the 360 lobby viewer's own first view: no seam when it opens
    .set(towerFrame, { autoAlpha: 0 }, at(PUSH + IRIS + 0.002)); // never peeks through once the facade covers it
  // Lobby -> beats: the lobby softens and the next frame racks into focus from below.
  let prevOut = (t) => tl
    .to(facadeFrame, { filter: blur(8), duration: at(0.05), ease: 'power2.in' }, at(t - 0.04))
    .to(facade, { autoAlpha: 0, duration: at(0.04) }, at(t))
    .set(facadeFrame, { filter: 'none' }, at(t + 0.041));
  beats.forEach((b, i) => {
    const t = beatAt[i];
    const layer = $(`[data-layer="${b.id}"]`);
    const frame = layer.querySelector('.frame');
    const copy = layer.querySelectorAll('.beat__copy > *');
    prevOut(t);
    tl.fromTo(layer, { autoAlpha: 0 }, { autoAlpha: 1, duration: at(0.04), ease: 'power1.out' }, at(t - 0.01))
      .fromTo(frame, { scale: z(1.22), yPercent: reduced ? 0 : 5, filter: blur(10) },
        { scale: 1.04, yPercent: 0, filter: 'blur(0px)', duration: at(0.06), ease: 'power2.out' }, at(t - 0.01))
      .to(frame, { scale: z(1.12), xPercent: reduced ? 0 : (i % 2 ? 1 : -1), duration: at(BEAT - 0.05) }, at(t + 0.05))
      .fromTo(copy, { autoAlpha: 0, y: reduced ? 0 : 28 }, { autoAlpha: 1, y: 0, duration: at(0.03), stagger: at(0.006), ease: 'power2.out' }, at(t + 0.02));
    const last = i === beats.length - 1;
    prevOut = (t2) => tl
      .to(copy, { autoAlpha: 0, y: reduced ? 0 : -18, duration: at(0.025), stagger: at(0.004), ease: 'power2.in' }, at(t2 - 0.04))
      .to(frame, { scale: z(last ? 1.16 : 1.3), filter: blur(last ? 7 : 6), duration: at(0.06), ease: 'power2.in' }, at(t2 - 0.03))
      .to(layer.querySelector('.beat__shade'), { opacity: last ? 0.62 : 0.2, duration: at(0.05) }, at(t2 - 0.03))
      .to(layer, { autoAlpha: last ? 1 : 0, duration: at(0.04) }, at(t2));
  });

  // Reserve: the last frame stays behind, dimmed and soft; the sheet rises over it.
  prevOut(R);
  tl.set(reserve, { autoAlpha: 1 }, at(R))
    .fromTo(sheet, { autoAlpha: 0, y: reduced ? 0 : 70 }, { autoAlpha: 1, y: 0, duration: at(0.06), ease: 'power3.out' }, at(R + 0.01))
    .to({}, { duration: Math.max(0, 1 - tl.duration()) }); // so 1 == the end of the story

  // The chapter rail: where we are in the film.
  const chapters = [['top', 'Arrive'], ['house', 'Lobby'], ...beats.map((b) => [b.id, b.chapter]), ['reserve', 'Reserve']];
  rail.removeAttribute('aria-hidden');
  rail.setAttribute('aria-label', 'Chapters');
  rail.innerHTML = chapters.map(([id, label], i) => `<li><button type="button" data-chapter="${id}"><span>${String(i + 1).padStart(2, '0')}</span>${label}</button></li>`).join('');
  const railBtns = [...rail.querySelectorAll('button')];
  const chapterAt = (p) => chapters.reduce((cur, [id], i) => (p >= marks[id] - f(0.05) ? i : cur), 0);
  rail.addEventListener('click', (e) => { const b = e.target.closest('[data-chapter]'); if (b) goto(b.dataset.chapter); });

  let preloadedRooms = false;
  let lastChapter = -1;
  let lastP = 0;
  let gliding = 0; // a menu link is gliding the scroll: passing the lobby on the way does not open it
  const LOBBY = PUSH + IRIS; // the iris has opened on the lobby: open the 360 lobby viewer
  ScrollTrigger.create({
    trigger: story,
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : 0.9,
    invalidateOnRefresh: true,
    animation: tl,
    onUpdate(self) {
      const p = self.progress;
      if (lastP < f(LOBBY) && p >= f(LOBBY) && self.direction > 0 && performance.now() > gliding) onLobby?.();
      lastP = p;
      floors.setEnabled(p < f(CLIMB[1] + 0.005)); // live through the push-in and the climb, until the iris opens
      const c = chapterAt(p);
      if (c !== lastChapter) { lastChapter = c; railBtns.forEach((b, i) => b.toggleAttribute('aria-current', i === c)); }
      rail.classList.toggle('is-on', p > 0.02);
      rail.classList.toggle('is-quiet', p > f(PUSH) && p < f(BEAT0 - 0.02) || chapters[c][0] === 'reserve'); // the reception card owns the right edge
      if (!preloadedRooms && p > f(0.44)) {
        preloadedRooms = true;
        ['room-city', 'bath-city', 'living', 'suite-bed', 'bath', ...beats.map((b) => b.slot)].forEach(preload);
      }
    },
  });
  lastChapter = -1;
  railBtns[0].setAttribute('aria-current', '');


  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
  idle(() => ['cut-city', 'cut-suite'].forEach(preload));
  gsap.ticker.add(desk.render); // the 360 lobby redraws only when the scroll moved its camera

  /** Scroll the film to a chapter: top, house, rooms, lobby, dining or reserve. */
  /** Jump straight to a chapter, no scroll animation (closing the lobby 360 puts you back on the tower). */
  function jump(id) {
    const y = story.offsetTop + (marks[id] ?? 0) * (story.offsetHeight - innerHeight);
    gliding = performance.now() + 600; // a jump is not a scroll: it must not trip the lobby's auto-open
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
    lastP = marks[id] ?? 0;
  }

  function goto(id) {
    const m = marks[id] ?? 0;
    const y = story.offsetTop + m * (story.offsetHeight - innerHeight);
    const dist = Math.abs(scrollY - y) / innerHeight;
    const glide = Math.min(4.5, 1.6 + dist * 0.18);
    gliding = performance.now() + glide * 1000 + 300;
    if (lenis && !reduced) lenis.scrollTo(y, { duration: glide, easing: (t) => 1 - Math.pow(1 - t, 4) });
    else window.scrollTo(0, y);
    return reduced ? 50 : Math.min(4500, 1600 + dist * 180) + 100;
  }

  // Room plans: the cutaway opens over the reception (from the directory) and the page stops scrolling under it.
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'btn btn--glass plans-back';
  back.innerHTML = '<span aria-hidden="true">←</span> Back to reception';
  suiteLayer.append(back);
  let plansOpen = false;
  function openPlans(room) {
    if (room) suite.select(room, { animate: false });
    if (plansOpen) return;
    plansOpen = true;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    suite.layout?.();
    gsap.killTweensOf([suiteLayer, cut, panel]);
    gsap.timeline()
      .set(suiteLayer, { autoAlpha: 1 })
      .fromTo(suiteLayer, { opacity: 0 }, { opacity: 1, duration: reduced ? 0.01 : 0.6, ease: 'power1.out' }, 0)
      .fromTo(cut, { scale: z(1.25), y: reduced ? 0 : 40 }, { scale: 1, y: 0, duration: reduced ? 0.01 : 1.4, ease: 'expo.out' }, 0)
      .fromTo('.cut__glow, .cut__floor', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 0.3)
      .fromTo(panel, { autoAlpha: 0, x: reduced || isMobile() ? 0 : 50 }, { autoAlpha: 1, x: 0, duration: 0.9, ease: 'expo.out' }, 0.45)
      .fromTo('.cut .spot', { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 0.5, stagger: 0.08, ease: 'back.out(2)' }, 0.8)
      .fromTo(back, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 0.6)
      .add(() => panel.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true }));
  }
  function closePlans({ quick = false } = {}) {
    if (!plansOpen) return;
    plansOpen = false;
    const done = () => { document.documentElement.style.overflow = ''; lenis?.start(); };
    if (quick || reduced) { gsap.set(suiteLayer, { autoAlpha: 0 }); return done(); }
    gsap.timeline({ onComplete: done })
      .to(panel, { autoAlpha: 0, x: isMobile() ? 0 : 40, duration: 0.35, ease: 'power2.in' }, 0)
      .to(cut, { scale: 0.9, y: -30, duration: 0.6, ease: 'power2.in' }, 0)
      .to(suiteLayer, { autoAlpha: 0, duration: 0.5 }, 0.15);
  }
  // "Back to reception": the plans close onto the live lobby 360 with the reception open, not the still behind them.
  back.addEventListener('click', () => { closePlans({ quick: true }); onReception?.(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && plansOpen && document.querySelector('[data-viewer]').hidden) closePlans(); });

  return {
    jump,
    goto,
    marks,
    openPlans,
    closePlans,
    get plansOpen() { return plansOpen; },
    /** Rooms: walk to the reception, then open the plans there. */
    gotoRooms(room) {
      if (plansOpen) return openPlans(room);
      jump('house'); // no glide: the lobby still under the scroll is never a stop
      openPlans(room);
    },
  };
}
