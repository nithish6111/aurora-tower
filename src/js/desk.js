import { gsap } from 'gsap';
import { FLOORS, ROOMS } from './data.js';
import { picture, reducedMotion, isMobile } from './media.js';
import { loadPanos } from './pano-config.js';

// Two parts. The scroll's lobby layer is the 360 lobby held at the viewer's first view (lobby360.js), so the viewer
// opens over it without a seam. The Reception: a door on the desk in the 360 lobby opens this full-screen view of the
// reception (the grand lobby still); the backlit board behind the desk lists every floor, hovering a floor (tap on
// touch) fills the glass card with it, clicking goes there.
// BOARD: the blank glass board in the reception still, as fractions of the 16:9 frame [left, top, width, height].
const BOARD = [0.3265, 0.376, 0.0665, 0.249];
// LIFT: the middle of the first lift's doors in the same still.
const LIFT = [0.6125, 0.6];
const PLACE_INFO = {
  1: { eyebrow: 'Floor 1 · Lobby & Hearth', stats: [['Check-in', '3 pm'], ['Hearth', '7 am–11'], ['Concierge', '24 h']],
    desc: 'Travertine, an onyx desk and a fire-lit restaurant just past the stair. Coffee at seven, supper once the river turns blue.' },
  26: { eyebrow: 'Floor 26 · Wellness', stats: [['Gym', '6 am–10'], ['Pool', '7 am–9'], ['Guests', 'Free']],
    desc: 'A walnut and bronze gym facing the skyline, and an infinity pool on the open terrace, lit turquoise after dark.' },
  27: { eyebrow: 'Floor 27 · The Roof', stats: [['Bar', '5 pm–1'], ['Terrace', 'Open air'], ['Fire pit', 'Nightly']],
    desc: 'A backlit onyx bar behind glass, and a terrace with a long fire pit and the whole city around it.' },
};
const WELCOME = {
  eyebrow: 'Floor 1 · Reception', title: 'Welcome to<br><em>The Aurora.</em>',
  stats: [['Check-in', '3 pm'], ['Check-out', '12 pm'], ['Floors', '27']],
  desc: 'Twenty-seven floors above the river. Hover a floor on the directory to see it, or open the room plans at the top.',
};
const PLANS = {
  eyebrow: 'Rooms & suites · Floors 2–25', title: 'Every room,<br><em>from above.</em>',
  stats: [['City Room', '340<small>sq ft</small>'], ['House Suite', '820<small>sq ft</small>'], ['From', '$495']],
  desc: 'Open the lit 3D plans of the City Room and the House Suite, then step into any room in 360.',
};
const pad = (n) => String(n).padStart(2, '0');
const label = (f) => ({ suite: 'House Suite', city: 'City Room' }[f.room] ?? { 26: 'Gym & Pool' }[f.n] ?? f.title);

export function initDesk({ frame, onPick, onReserve, onPlans, onBack, onLift }) {
  // The scroll's lobby layer: the plain 360 lobby.
  const look = { yaw: -50, pitch: 0, fov: 72 }; // the lobby viewer's first view (pano.json startYaw)
  let lobby = null;
  frame.setAttribute('role', 'img');
  frame.setAttribute('aria-label', 'The lobby: travertine, arched windows on the avenue and the reception desk');
  loadPanos().then(async (config) => {
    const built = config.built?.['lobby-hall'];
    if (!built) return;
    const { createLobby360 } = await import('./lobby360.js');
    lobby = createLobby360(frame, { file: `${import.meta.env.BASE_URL}pano/${built[isMobile() ? 'mob' : 'desk']}`, vfov: built.vfov, look });
  });

  // The Reception view.
  const floors = [...FLOORS].reverse(); // the board reads top floor first, like a lift lobby
  const view = document.createElement('section');
  view.className = 'reception';
  view.hidden = true;
  view.setAttribute('aria-label', 'Reception: the floor directory');
  view.innerHTML = `<div class="frame reception__frame">
      ${picture('reception', { alt: 'The lobby reception: an onyx desk, the floor directory on the walnut wall and the bronze lifts' })}
      <div class="dir" role="group" aria-label="Floor directory"
        style="left:${BOARD[0] * 100}%;top:${BOARD[1] * 100}%;width:${BOARD[2] * 100}%;height:${BOARD[3] * 100}%">
        <p class="dir__head" aria-hidden="true">The Aurora<span>Floors</span></p>
        <button type="button" class="dir__row dir__row--plans" data-n="plans" aria-label="Room plans: see every room in 3D"><b>3D</b><span>Room plans</span><i aria-hidden="true">→</i></button>
        ${floors.map((f) => `<button type="button" class="dir__row" data-n="${f.n}" aria-label="Floor ${f.n}: ${f.title}, ${f.note}">
          <b>${pad(f.n)}</b><span>${label(f)}</span><i aria-hidden="true">${f.link ? '◆' : ''}</i></button>`).join('')}
      </div>
    </div>
    <button type="button" class="door reception__lift" aria-label="Take the lift to any floor"><span class="door__ring" aria-hidden="true"></span><span class="door__label">Lift</span></button>
    <button type="button" class="btn btn--glass reception__back"><span aria-hidden="true">←</span> Back to the lobby</button>`;
  document.body.append(view);
  const zoom = view.querySelector('.reception__frame');
  const dir = view.querySelector('.dir');
  // The lift marker sits on the first lift's doors; it follows the zoom (kept on screen on a narrow phone).
  const liftBtn = view.querySelector('.reception__lift');
  function placeLift() {
    if (innerWidth <= 820) { liftBtn.style.transform = `translate(${innerWidth - 46}px, ${Math.max(96, innerHeight * 0.16)}px)`; return; }
    const r = zoom.getBoundingClientRect();
    const x = Math.min(innerWidth - 56, Math.max(56, r.left + LIFT[0] * r.width));
    liftBtn.style.transform = `translate(${x}px, ${r.top + LIFT[1] * r.height}px)`;
  }
  addEventListener('resize', () => { if (!view.hidden) placeLift(); });
  liftBtn.addEventListener('click', () => onLift?.());
  const card = document.createElement('aside');
  card.className = 'panel desk-panel';
  card.setAttribute('aria-live', 'polite');
  view.append(card);

  let current = null; // the floor shown, null = the welcome card

  function html(f) {
    if (f === 'plans') {
      return `<p class="eyebrow">${PLANS.eyebrow}</p><h2>${PLANS.title}</h2>${stats(PLANS.stats)}<p class="panel__desc">${PLANS.desc}</p>
        <div class="panel__cta"><button class="btn" type="button" data-plans>Open plans</button><button class="btn btn--solid" type="button" data-reserve>Reserve</button></div>`;
    }
    if (!f) {
      return `<p class="eyebrow">${WELCOME.eyebrow}</p><h2>${WELCOME.title}</h2>${stats(WELCOME.stats)}
        <p class="panel__desc">${WELCOME.desc}</p>
        <div class="panel__cta"><button class="btn" type="button" data-rooms>See rooms</button><button class="btn btn--solid" type="button" data-reserve>Reserve</button></div>`;
    }
    const r = ROOMS[f.room];
    const info = PLACE_INFO[f.n];
    const eyebrow = info ? info.eyebrow : `Floor ${f.n} · ${f.note.split('·')[1]?.trim() ?? ''}`;
    const body = r
      ? `${stats([['Size', `${r.size}<small>sq ft</small>`], ['Guests', r.guests], ['Bed', r.bed]])}
         <p class="price"><span>From</span><b>${f.tag.replace('From ', '')}</b><small>a night</small></p>
         <p class="panel__desc">${r.desc}</p>`
      : `${stats(info.stats)}<p class="price"><span>Hours</span><b class="price__tag">${f.tag}</b></p><p class="panel__desc">${info.desc}</p>`;
    return `<p class="eyebrow">${eyebrow}</p><h2>${f.title}</h2>${body}
      <div class="panel__cta"><button class="btn" type="button" data-go>${r ? 'Walk in' : 'Step inside'}</button>
      <button class="btn btn--solid" type="button" data-reserve>Reserve</button></div>`;
  }
  const stats = (list) => `<dl class="stats">${list.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl>`;

  function show(f) {
    if (f === current) return;
    current = f;
    dir.querySelectorAll('.dir__row').forEach((b) => b.classList.toggle('is-on', Boolean(f) && b.dataset.n === String(f.n ?? f)));
    if (reducedMotion()) { card.innerHTML = html(f); return; }
    gsap.killTweensOf(card.children);
    card.innerHTML = html(f);
    gsap.fromTo(card.children, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.45, stagger: 0.03, ease: 'power2.out' });
  }
  card.innerHTML = html(null);

  const floorOf = (el) => (el?.dataset.n === 'plans' ? 'plans' : FLOORS.find((f) => String(f.n) === el?.dataset.n));
  dir.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') { const f = floorOf(e.target.closest('.dir__row')); if (f) show(f); } });
  dir.addEventListener('focusin', (e) => show(floorOf(e.target.closest('.dir__row'))));
  dir.addEventListener('click', (e) => {
    const f = floorOf(e.target.closest('.dir__row'));
    if (!f) return;
    if (isMobile() && current !== f) return show(f); // touch: the first tap shows the floor, the second goes there
    if (f === 'plans') return onPlans();
    onPick(f.room, f.n, f.link);
  });
  dir.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const rows = [...dir.querySelectorAll('.dir__row')];
    rows[Math.max(0, Math.min(rows.length - 1, rows.indexOf(e.target) + (e.key === 'ArrowUp' ? -1 : 1)))]?.focus();
  });
  let lastFocus = null;
  function open() {
    lastFocus = document.activeElement;
    show(null);
    view.hidden = false;
    placeLift();
    if (reducedMotion()) { gsap.set(view, { autoAlpha: 1 }); return dir.querySelector('.dir__row')?.focus(); }
    gsap.timeline()
      .fromTo(view, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, ease: 'power2.out' })
      .fromTo(zoom, { scale: 1.35 }, { scale: 1.8, duration: 1.3, ease: 'expo.out', onUpdate: placeLift }, 0)
      .fromTo(dir.querySelectorAll('.dir__row'), { autoAlpha: 0, x: -6 }, { autoAlpha: 1, x: 0, duration: 0.4, stagger: 0.015 }, 0.35)
      .fromTo(card, { autoAlpha: 0, x: isMobile() ? 0 : 40 }, { autoAlpha: 1, x: 0, duration: 0.6, ease: 'power2.out' }, 0.5);
  }
  function close(then, { instant = false } = {}) {
    if (view.hidden) return then?.();
    gsap.to(view, { autoAlpha: 0, duration: instant || reducedMotion() ? 0 : 0.35, onComplete: () => { view.hidden = true; lastFocus?.focus?.(); then?.(); } });
  }
  view.querySelector('.reception__back').addEventListener('click', () => close(onBack));
  view.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(onBack); } });
  card.addEventListener('click', (e) => {
    if (e.target.closest('[data-go]') && current?.n) onPick(current.room, current.n, current.link);
    if (e.target.closest('[data-reserve]')) onReserve(current?.room ?? 'city');
    if (e.target.closest('[data-rooms]') || e.target.closest('[data-plans]')) onPlans();
  });

  return { look, render: () => lobby?.render(), open, close, get isOpen() { return !view.hidden; } };
}
