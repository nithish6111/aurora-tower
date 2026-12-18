import { gsap } from 'gsap';
import { picture, reducedMotion } from './media.js';

// The small veranda on floors 26 and 27: a short walnut corridor out of the lift, ending in one big door
// (double glass doors to the gym and pool, a single walnut pivot door to the roof). "Open" swings the door open
// (the open photo of the same camera fades in), the camera walks through, and the place's 360 view takes over.
const FOYERS = {
  gym: { n: 26, name: 'Gym & Pool Terrace', door: 'The double doors', img: 'foyer-gym', at: [0.5, 0.5], open: 'Open the doors' },
  roof: { n: 27, name: 'The Roof', door: 'The pivot door', img: 'foyer-roof', at: [0.5, 0.5], open: 'Open the door' },
};

export function initFoyer({ lenis, onEnter, onClosing, onLift }) {
  const el = Object.assign(document.createElement('div'), { className: 'foyer' });
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.hidden = true;
  document.body.append(el);

  let f = null; let link = null; let busy = false; let lastFocus = null;
  const quick = () => reducedMotion();

  function render() {
    el.innerHTML = `
      <div class="foyer__still">
        <div class="foyer__shot foyer__shot--shut">${picture(f.img, { alt: `Floor ${f.n}: a short walnut veranda ending in ${f.door.toLowerCase()}, closed`, eager: true })}</div>
        <div class="foyer__shot foyer__shot--open">${picture(`${f.img}-open`, { alt: `${f.door} open on the ${f.name}`, eager: true })}</div>
      </div>
      <div class="foyer__shade"></div>
      <button type="button" class="door foyer__door" style="left:${f.at[0] * 100}%;top:${f.at[1] * 100}%" aria-label="${f.open}">
        <span class="door__ring" aria-hidden="true"></span><span class="door__label">Open</span></button>
      <button class="btn btn--solid foyer__open" type="button" data-open>${f.open}</button>
      <button class="btn btn--glass floor-lift" type="button" data-lift aria-label="Call the lift on floor ${f.n}"><span class="floor-lift__icon" aria-hidden="true">▴▾</span> Lift</button>
      <div class="viewer__bar">
        <div class="viewer__left">
          <button class="viewer__back" type="button" data-close><span aria-hidden="true">←</span> Back to the tower</button>
          <div class="viewer__title"><small>Floor ${f.n} · ${f.name}</small><b>The veranda</b></div>
        </div>
      </div>`;
  }

  const $ = (s) => el.querySelector(s);
  const ui = () => [$('.foyer__door'), $('.foyer__open'), $('.floor-lift'), $('.viewer__bar')];

  function open(id) {
    f = FOYERS[id]; link = id;
    if (!f) return false;
    lastFocus = document.activeElement;
    render();
    el.hidden = false; busy = false;
    document.documentElement.style.overflow = 'hidden';
    lenis?.stop();
    gsap.set($('.foyer__shot--open'), { autoAlpha: 0 });
    if (quick()) { gsap.set(el, { autoAlpha: 1 }); } else {
      gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.9, ease: 'power2.out' });
      // Step out of the lift: a slow settle down the short corridor toward the door.
      gsap.fromTo($('.foyer__still'), { scale: 1.12, filter: 'blur(8px)' }, { scale: 1, filter: 'blur(0px)', duration: 2, ease: 'expo.out', clearProps: 'filter' });
      gsap.from(ui(), { autoAlpha: 0, y: 16, duration: 0.9, stagger: 0.1, ease: 'expo.out', delay: 0.7 });
    }
    setTimeout(() => $('[data-open]')?.focus({ preventScroll: true }), 600);
    return true;
  }

  function enter() {
    if (busy) return;
    busy = true;
    const still = $('.foyer__still');
    gsap.set(still, { transformOrigin: `${f.at[0] * 100}% ${f.at[1] * 100}%` });
    if (quick()) { onEnter(link, f.n); return; }
    gsap.timeline()
      .to(ui(), { autoAlpha: 0, duration: 0.35 }, 0)
      // The door swings open: the open photo of the same camera fades in while the camera eases forward.
      .to($('.foyer__shot--open'), { autoAlpha: 1, duration: 1.3, ease: 'power2.inOut' }, 0.15)
      .to(still, { scale: 1.1, duration: 1.6, ease: 'power1.inOut' }, 0.1)
      // Walk through the doorway; the 360 view fades in over it.
      .to(still, { scale: 2.6, filter: 'blur(6px)', duration: 1.2, ease: 'power3.in' }, 1.7)
      .to($('.foyer__shade'), { autoAlpha: 1, duration: 0.6, ease: 'power2.in' }, 2.3)
      .add(() => onEnter(link, f.n), 2.5);
  }

  /** Back out of the place's 360: the door is open behind you, then it swings shut. */
  function back() {
    if (el.hidden) return;
    document.documentElement.style.overflow = 'hidden';
    lenis?.stop();
    const still = $('.foyer__still');
    if (quick()) { gsap.set([still, $('.foyer__shade'), $('.foyer__shot--open')], { clearProps: 'all' }); gsap.set($('.foyer__shot--open'), { autoAlpha: 0 }); busy = false; return; }
    gsap.timeline({ onComplete: () => { busy = false; $('[data-open]')?.focus({ preventScroll: true }); } })
      .to($('.foyer__shade'), { autoAlpha: 0, duration: 0.8, ease: 'power2.out' }, 0)
      .fromTo(still, { scale: 1.5, filter: 'blur(4px)' }, { scale: 1, filter: 'blur(0px)', duration: 1.4, ease: 'expo.out', clearProps: 'filter' }, 0)
      .to($('.foyer__shot--open'), { autoAlpha: 0, duration: 1.1, ease: 'power2.inOut' }, 1.0)
      .to(ui(), { autoAlpha: 1, y: 0, duration: 0.6 }, 1.6);
  }

  function close({ quick: q = false } = {}) {
    if (el.hidden) return;
    onClosing?.();
    const done = () => { el.hidden = true; el.innerHTML = ''; busy = false; document.documentElement.style.overflow = ''; lenis?.start(); if (!q) lastFocus?.focus?.({ preventScroll: true }); };
    if (q || quick()) return done();
    gsap.to(el, { autoAlpha: 0, duration: 0.8, ease: 'power2.inOut', onComplete: done });
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return close();
    if (e.target.closest('[data-lift]')) return busy || onLift?.(f.n);
    if (e.target.closest('[data-open], .foyer__door')) enter();
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !busy) close(); });

  return { open, close, back, isOpen: () => !el.hidden };
}
