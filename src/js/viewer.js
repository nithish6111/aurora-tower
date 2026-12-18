import { gsap } from 'gsap';
import { ROOMS, PLACES } from './data.js';

const SPACE = (id) => ROOMS[id] ?? PLACES[id]; // a room, or a public floor such as the lobby
import { picture, pick, preload, reducedMotion } from './media.js';
import { hasPano, loadPanos } from './pano-config.js';

/**
 * Full-screen room views. They open out of the cutaway's camera push (the zoom timeline from suite.js) and close
 * back into it. A view with a built panorama is a 360 room (pano.js) with doors to the next room; the others show
 * the flat photo with a gentle pan. The bar follows the reference: back to the floor plan, the room's name, tabs.
 */
export function initViewer({ lenis, onReserve, onClose, locked, onPlace }) {
  const el = document.querySelector('[data-viewer]');
  const panoHost = Object.assign(document.createElement('div'), { className: 'viewer__pano' });
  let pano = null; // created on first use, kept for the session
  let room = null;
  let index = 0;
  let lastFocus = null;
  let drift = null;
  let switching = false;
  let floor = null;
  let backText = null; // set by whoever opens the room (the floor gallery says where Back goes)
  loadPanos();

  // A view with "from"/"upto" exists only on those floors (the City Room balcony, floors 15-20). A view that
  // "stands" for another panorama takes its doors (the high bedroom answers the bath's door to the bedroom).
  const VIEWS = (r) => r.views.filter((v) => (!v.from || (floor ?? r.floor) >= v.from) && (!v.upto || (floor ?? r.floor) <= v.upto));
  const resolve = (panoId) => VIEWS(SPACE(room)).find((v) => v.pano === panoId || v.stands === panoId)?.pano ?? panoId;
  const shown = (panoId) => !SPACE(room).views.some((v) => v.pano === panoId) || VIEWS(SPACE(room)).some((v) => v.pano === panoId || v.stands === panoId);
  const view = (i = index) => VIEWS(SPACE(room))[i];
  const is360 = (i = index) => hasPano(view(i).pano);
  const shotEl = (i) => (is360(i) ? panoHost : el.querySelector(`.viewer__shot[data-i="${i}"]`));

  function render(r) {
    el.innerHTML = `
      ${VIEWS(r).map((v, i) => `<div class="viewer__shot" data-i="${i}">${picture(pick(...v.image), { alt: v.alt, eager: i === index })}</div>`).join('')}
      <div class="viewer__dim"></div>
      <div class="viewer__bar">
        <div class="viewer__left">
          <button class="viewer__back" type="button" data-close>
            <span aria-hidden="true">←</span> ${backText ?? r.back ?? 'Back to floor plan'}</button>
          <div class="viewer__title" aria-live="polite"><small>Floor ${r.place ? r.floor : (floor ?? r.floor)} · ${r.name}</small><b data-title></b></div>
        </div>
        <div class="viewer__right">
          <p class="viewer__hint" data-hint hidden>Scroll to look around</p>
          <div class="viewer__tabs" role="tablist" aria-label="${r.name} views">
            ${VIEWS(r).map((v, i) => `<button type="button" role="tab" data-i="${i}" aria-selected="false">${v.label}</button>`).join('')}
          </div>
          <button class="btn btn--solid viewer__reserve" type="button" data-reserve>Reserve</button>
        </div>
      </div>`;
    el.insertBefore(panoHost, el.querySelector('.viewer__dim'));
    gsap.set(panoHost, { autoAlpha: 0, scale: 1, filter: 'none' });
  }

  function label(i) {
    el.querySelector('[data-title]').textContent = view(i).label;
    el.querySelector('[data-hint]').hidden = !is360(i);
    el.classList.toggle('is-360', is360(i));
    el.querySelectorAll('[role="tab"]').forEach((t) => {
      const on = Number(t.dataset.i) === i;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
  }

  function startDrift(shot) {
    drift?.kill();
    if (reducedMotion() || shot === panoHost) return;
    drift = gsap.fromTo(shot.querySelector('img'), { scale: 1 }, { scale: 1.06, xPercent: -0.8, duration: 16, ease: 'none' });
  }

  async function show360(i, yaw) {
    if (!pano) { const { createPano } = await import('./pano.js'); pano ??= createPano(panoHost, { onWalk: walkTo, allow: (to) => shown(to) }); }
    await pano.show(view(i).pano, yaw);
  }

  /** A door in the 360 room: walk to the view whose panorama it leads to. */
  function walkTo(panoId, door) {
    panoId = resolve(panoId);
    if (!VIEWS(SPACE(room)).some((v) => v.pano === panoId)) return onPlace?.(panoId); // a door to a non-360 place (the reception)
    const i = VIEWS(SPACE(room)).findIndex((v) => v.pano === panoId);
    if (i < 0 || switching) return;
    index = i;
    label(i);
    switching = true;
    pano.walk(panoId, door).finally(() => { switching = false; });
  }

  function go(i) {
    const r = SPACE(room);
    i = (i + VIEWS(r).length) % VIEWS(r).length;
    if (i === index || switching) return;
    // 360 to 360: walk through the door that leads there (or just crossfade if there is none).
    if (is360(index) && is360(i)) {
      const door = pano.doors.find((d) => d.to === view(i).pano);
      return walkTo(view(i).pano, door);
    }
    const from = shotEl(index);
    const to = shotEl(i);
    const dir = i > index ? 1 : -1;
    index = i;
    label(i);
    if (reducedMotion()) {
      if (to === panoHost) show360(i);
      gsap.set(from, { autoAlpha: 0 });
      gsap.set(to, { autoAlpha: 1 });
      return;
    }
    switching = true;
    const ready = to === panoHost ? show360(i) : Promise.resolve();
    // A short camera move: the old room slides past and softens while the next one settles in.
    ready.then(() => gsap.timeline({ onComplete: () => {
      switching = false;
      gsap.set(from, { autoAlpha: 0, xPercent: 0, scale: 1, filter: 'none' });
      if (from === panoHost) pano.stop();
      startDrift(to);
    } })
      .set(to, { zIndex: 1 }, 0).set(from, { zIndex: 0 }, 0)
      .to(from, { xPercent: -4 * dir, scale: 1.04, filter: 'blur(6px)', duration: 1.1, ease: 'power2.in' }, 0)
      .fromTo(to, { autoAlpha: 0, xPercent: 5 * dir, scale: 1.08 }, { autoAlpha: 1, xPercent: 0, scale: 1, duration: 1.6, ease: 'expo.out' }, 0.35));
  }

  async function open(roomId, viewId, origin, zoom) {
    const r = SPACE(roomId);
    room = roomId;
    await loadPanos();
    index = Math.max(0, VIEWS(r).findIndex((v) => v.id === viewId));
    lastFocus = origin || document.activeElement;
    render(r);
    label(index);
    const shot = shotEl(index);
    const ready = shot === panoHost ? show360(index).catch(() => null) : null;
    gsap.set(shot, { autoAlpha: 1 });
    gsap.set(el, { autoAlpha: 0 });
    el.hidden = false;
    lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    const quick = reducedMotion();
    const handoff = quick ? 0 : Math.max(0, (zoom?.duration() ?? 0) - 0.5);
    if (quick) gsap.set(el, { autoAlpha: 1 });
    else {
      await Promise.all([ready, new Promise((res) => setTimeout(res, handoff * 1000))]);
      if (shot === panoHost) pano.arrive();
      gsap.timeline()
        .to(el, { autoAlpha: 1, duration: 0.8, ease: 'power2.out' }, 0)
        .fromTo(shot, { scale: 1.16, filter: 'blur(12px)' }, { scale: 1, filter: 'blur(0px)', duration: 1.6, ease: 'expo.out', clearProps: 'filter' }, 0)
        .from(el.querySelectorAll('.viewer__left > *, .viewer__right > *:not([hidden])'), { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08, ease: 'expo.out' }, 0.6);
    }
    startDrift(shot);
    setTimeout(() => el.querySelector('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true }), quick ? 0 : 700);
    VIEWS(r).forEach((v) => preload(pick(...v.image)));
  }

  function close(then, { instant = false } = {}) {
    if (el.hidden) return then?.();
    drift?.kill();
    const shot = shotEl(index);
    const quick = instant || reducedMotion();
    if (!quick) gsap.to(shot, { scale: 1.12, filter: 'blur(10px)', duration: 0.8, ease: 'power2.in' });
    gsap.to(el, {
      autoAlpha: 0, duration: quick ? 0.01 : 0.8, ease: 'power2.inOut',
      onStart: () => { if (!then) onClose?.(); },
      onComplete: () => {
        pano?.stop();
        el.hidden = true;
        el.innerHTML = '';
        backText = null;
        floor = null;
        if (!locked?.()) { document.documentElement.style.overflow = ''; lenis?.start(); }
        if (then) then(); else lastFocus?.focus?.({ preventScroll: true });
      },
    });
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) return close();
    const tab = e.target.closest('[role="tab"]');
    if (tab) return go(Number(tab.dataset.i));
    if (e.target.closest('[data-reserve]')) { const id = room; onClose?.({ quiet: true }); close(() => onReserve(id)); }
  });

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !locked?.()) return close();
    const arrows = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, 8], ArrowDown: [0, -8] };
    if (e.key in arrows) {
      const onTabs = e.target.closest('[role="tablist"]');
      if (onTabs && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        go(index + (e.key === 'ArrowRight' ? 1 : -1));
        el.querySelector(`[role="tab"][data-i="${index}"]`)?.focus();
      } else if (is360() && pano) { e.preventDefault(); pano.nudge(...arrows[e.key]); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') go(index + (e.key === 'ArrowRight' ? 1 : -1));
    }
    if (e.key === 'Tab') { // keep focus inside the dialog
      const f = [...el.querySelectorAll('button:not([tabindex="-1"])')].filter((b) => b.offsetParent && getComputedStyle(b).visibility !== 'hidden');
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });

  return { open, close, setFloor(n, back = null) { floor = n; backText = back; } };
}
