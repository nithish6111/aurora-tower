import { gsap } from 'gsap';
import { ROOMS } from './data.js';
import { picture, reducedMotion, isMobile } from './media.js';

const money = (n) => `$${n.toLocaleString('en-US')}`;

/**
 * The cutaway: a large, lit model of the room that floats in the scene, drifts, tilts toward the pointer,
 * and is the camera's way into the room views (zoomInto / zoomOut). The glass card beside it is the panel.
 */
export function initSuite({ onView, onReserve }) {
  const stage = document.querySelector('[data-stage]');
  const layer = document.querySelector('[data-layer="suite"]');
  const cut = document.querySelector('[data-cut]');
  const panel = document.querySelector('[data-panel]');
  let room = 'city';
  let busy = false;
  let zoomed = null;

  cut.innerHTML = `
    <div class="cut__glow" aria-hidden="true"></div>
    <div class="cut__floor" aria-hidden="true"></div>
    <div class="cut__tilt"><div class="cut__drift"><div class="cut__cam">
      ${Object.values(ROOMS).map((r) => `<div class="cut__room${r.id === room ? ' is-on' : ''}" data-room="${r.id}"
          style="--mx:${((0.5 - r.model.x) * 100).toFixed(2)}%;--my:${((0.5 - r.model.y) * 100).toFixed(2)}%">
        ${picture(r.image, { alt: `Cutaway of the ${r.name}, seen from above`, sizes: '(max-width: 820px) 150vw, 92vw' })}
        ${r.hotspots.map((h) => `<button class="spot${h.x > 1080 ? ' spot--left' : ''}" type="button" data-view="${h.view}"
            style="left:${(h.x / 16).toFixed(2)}%;top:${(h.y / 9).toFixed(2)}%"
            aria-label="Step into the ${h.label.toLowerCase()} of the ${r.name}"><span class="spot__label">${h.label}</span></button>`).join('')}
      </div>`).join('')}
    </div></div></div>`;
  const tilt = cut.querySelector('.cut__tilt');
  const drift = cut.querySelector('.cut__drift');
  const cam = cut.querySelector('.cut__cam');

  /** Size and place the model so it fills the scene: large, a little left of centre, room for the card. */
  function layout() {
    const vw = innerWidth;
    const vh = innerHeight;
    const mob = isMobile();
    const W = mob ? (vw * 1.02) / 0.7 : Math.min((vw * 0.66) / 0.69, (vh * 0.84) / (0.5625 * 0.88), 2000);
    const tx = mob ? vw * 0.5 : vw * 0.43;
    const ty = mob ? vh * 0.31 : vh * 0.54;
    Object.assign(cut.style, { width: `${W}px`, left: `${tx - W / 2}px`, top: `${ty - (W * 9) / 32}px` });
    return { W, tx, ty };
  }
  let box = layout();
  addEventListener('resize', () => { box = layout(); });

  /** The .cut transform that frames the model the way clip B's last frame does (camera handoff). */
  function clipFrame(end = { x: 0.59, y: 0.54, k: 1.2 }) {
    const F = Math.max(innerWidth, (innerHeight * 16) / 9);
    return {
      scale: (end.k * F) / box.W,
      x: innerWidth / 2 + (end.x - 0.5) * F - box.tx,
      y: innerHeight / 2 + (end.y - 0.5) * F * 0.5625 - box.ty,
    };
  }

  // Idle life: a slow float, and a slight tilt toward the pointer.
  const still = reducedMotion();
  if (!still) {
    gsap.to(drift, { y: -10, rotate: 0.35, duration: 6.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    const rx = gsap.quickTo(tilt, 'rotationX', { duration: 1.4, ease: 'power3.out' });
    const ry = gsap.quickTo(tilt, 'rotationY', { duration: 1.4, ease: 'power3.out' });
    stage.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || layer.style.visibility === 'hidden' || zoomed) return;
      ry(((e.clientX / innerWidth) - 0.5) * 7);
      rx(-((e.clientY / innerHeight) - 0.5) * 5);
    });
  }

  panel.innerHTML = `
    <div class="toggle" role="group" aria-label="Room type" data-room="${room}">
      <span class="toggle__pill" aria-hidden="true"></span>
      ${Object.values(ROOMS).map((r) => `<button type="button" data-pick="${r.id}" aria-pressed="${r.id === room}">${r.name}</button>`).join('')}
    </div>
    <div data-body></div>`;
  const body = panel.querySelector('[data-body]');
  const toggle = panel.querySelector('.toggle');

  function bodyHTML(r) {
    return `
      <p class="eyebrow" data-swap>${r.kicker}</p>
      <h2 data-swap>${r.name}</h2>
      <dl class="stats" data-swap>
        <div><dt>Size</dt><dd>${r.size}<small>sq ft</small></dd></div>
        <div><dt>Guests</dt><dd>${r.guests}</dd></div>
        <div><dt>Bed</dt><dd>${r.bed}</dd></div>
      </dl>
      <p class="price" data-swap><span>From</span><b>${money(r.from)}</b><small>a night</small></p>
      <p class="panel__desc" data-swap>${r.desc}</p>
      <ul class="views" data-swap aria-label="Step inside">
        ${r.views.filter((v) => !v.from).map((v) => `<li><button type="button" data-view="${v.id}"><i class="dot" aria-hidden="true"></i>${v.label}<span aria-hidden="true">→</span></button></li>`).join('')}
      </ul>
      <div class="panel__cta" data-swap>
        <button class="btn" type="button" data-explore>Step inside</button>
        <button class="btn btn--solid" type="button" data-reserve>Reserve</button>
      </div>`;
  }
  body.innerHTML = bodyHTML(ROOMS[room]);

  function select(id, { animate = true } = {}) {
    if (id === room || busy || !ROOMS[id]) return;
    const from = cut.querySelector(`.cut__room[data-room="${room}"]`);
    const to = cut.querySelector(`.cut__room[data-room="${id}"]`);
    room = id;
    toggle.dataset.room = id;
    toggle.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pick === id)));
    if (!animate || reducedMotion()) {
      from.classList.remove('is-on');
      to.classList.add('is-on');
      gsap.set([from, to], { clearProps: 'opacity,visibility,transform,filter' });
      body.innerHTML = bodyHTML(ROOMS[id]);
      return;
    }
    busy = true;
    const dir = id === 'suite' ? 1 : -1;
    gsap.timeline({ onComplete: () => { busy = false; } })
      .to(from, { autoAlpha: 0, scale: 0.92, xPercent: -6 * dir, rotationZ: -2 * dir, filter: 'blur(6px)', duration: 0.8, ease: 'power3.in' }, 0)
      .add(() => { from.classList.remove('is-on'); to.classList.add('is-on'); }, 0.6)
      .fromTo(to, { autoAlpha: 0, scale: 1.08, xPercent: 7 * dir, rotationZ: 2 * dir, filter: 'blur(8px)' },
        { autoAlpha: 1, scale: 1, xPercent: 0, rotationZ: 0, filter: 'blur(0px)', duration: 1.6, ease: 'expo.out' }, 0.6)
      .set(from, { clearProps: 'transform,filter' })
      .to(body.querySelectorAll('[data-swap]'), { autoAlpha: 0, y: -8, duration: 0.3, stagger: 0.03, ease: 'power2.in' }, 0)
      .add(() => { body.innerHTML = bodyHTML(ROOMS[id]); }, 0.5)
      .add(() => gsap.from(body.querySelectorAll('[data-swap]'), { autoAlpha: 0, y: 14, duration: 0.9, stagger: 0.05, ease: 'expo.out' }), 0.55);
  }

  /** Push the camera into a hotspot: scale toward it, blur, fade. Resolves when the room can take over. */
  function zoomInto(view) {
    const r = ROOMS[room];
    const spot = cut.querySelector(`.cut__room[data-room="${room}"] .spot[data-view="${view}"]`)
      || cut.querySelector(`.cut__room[data-room="${room}"] .spot`);
    zoomed = view;
    if (reducedMotion() || !spot) return gsap.timeline();
    const c = cam.getBoundingClientRect();
    const s = spot.getBoundingClientRect();
    const ox = ((s.left + s.width / 2 - c.left) / c.width) * 100;
    const oy = ((s.top + s.height / 2 - c.top) / c.height) * 100;
    gsap.set(cam, { transformOrigin: `${ox}% ${oy}%` });
    return gsap.timeline()
      .to(panel, { autoAlpha: 0, x: isMobile() ? 0 : 30, y: isMobile() ? 40 : 0, duration: 0.5, ease: 'power2.in' }, 0)
      .to(cut.querySelectorAll('.spot, .cut__glow, .cut__floor'), { autoAlpha: 0, duration: 0.35 }, 0)
      .to(tilt, { rotationX: 0, rotationY: 0, duration: 0.8, ease: 'power2.out' }, 0)
      .to(cam, { scale: r.id === 'suite' && view === 'living' ? 2.6 : 3.3, duration: 1.25, ease: 'power3.in' }, 0)
      .to(cam, { filter: 'blur(14px)', duration: 0.55, ease: 'power2.in' }, 0.7);
  }

  /** Pull the camera back out of the room to the model. */
  function zoomOut() {
    if (!zoomed) return;
    zoomed = null;
    if (reducedMotion()) {
      gsap.set([cam, panel], { clearProps: 'all' });
      gsap.set(cut.querySelectorAll('.spot, .cut__glow, .cut__floor'), { clearProps: 'opacity,visibility' });
      return;
    }
    gsap.timeline()
      .to(cam, { scale: 1, filter: 'blur(0px)', duration: 1.5, ease: 'expo.out' }, 0)
      .to(cut.querySelectorAll('.cut__glow, .cut__floor'), { autoAlpha: 1, duration: 1 }, 0.3)
      .to(cut.querySelectorAll('.spot'), { autoAlpha: 1, duration: 0.6, stagger: 0.06 }, 0.8)
      .to(panel, { autoAlpha: 1, x: 0, y: 0, duration: 1, ease: 'expo.out' }, 0.5);
  }

  function view(viewId, origin) {
    if (zoomed || busy) return;
    onView(room, viewId, origin, zoomInto(viewId));
  }

  panel.addEventListener('click', (e) => {
    const pick = e.target.closest('[data-pick]');
    if (pick) return select(pick.dataset.pick);
    const v = e.target.closest('[data-view]');
    if (v) return view(v.dataset.view, v);
    const ex = e.target.closest('[data-explore]');
    if (ex) return view(ROOMS[room].views[0].id, ex);
    if (e.target.closest('[data-reserve]')) return onReserve(room);
  });
  cut.addEventListener('click', (e) => {
    const s = e.target.closest('.spot');
    if (s) view(s.dataset.view, s);
  });

  return { select, zoomOut, clipFrame, layout: () => (box = layout()), get room() { return room; } };
}
