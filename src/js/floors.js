import { FLOORS } from './data.js';
import { FLOOR_SHAPES } from './shapes.js';
import { isMobile } from './media.js';

const NS = 'http://www.w3.org/2000/svg';
const pts = (list) => list.map(([x, y]) => `${x},${y}`).join(' ');
const LEAD = 58; // leader line length, in image pixels

/**
 * Floors of the tower, traced as polygons in the image's own pixels (an SVG with the image's viewBox, inside the same
 * transformed box as the image), so the lit band sits on the real slab lines at every size and during the push-in.
 * Hover (desktop) or tap (touch) lights the floor; a short leader runs from its edge to a glass label.
 */
export function initFloors({ onPick }) {
  const host = document.querySelector('[data-floors]');
  const tip = document.querySelector('[data-tip]');
  const stage = tip.parentElement;
  let current = null;
  let enabled = true;
  let raf = 0;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 1600 900');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'floors__svg');
  svg.innerHTML = `
    <defs>
      <filter id="floor-glow" x="-30%" y="-150%" width="160%" height="400%"><feGaussianBlur stdDeviation="7"/></filter>
      <linearGradient id="floor-fill" x1="0" x2="1" y1="0" y2="0">
        <stop offset="0" stop-color="#fff1d6" stop-opacity="0.22"/>
        <stop offset="0.55" stop-color="#fff1d6" stop-opacity="0.44"/>
        <stop offset="1" stop-color="#fff1d6" stop-opacity="0.26"/>
      </linearGradient>
    </defs>
    <g class="floor-hl" aria-hidden="true">
      <polygon class="floor-hl__glow" filter="url(#floor-glow)"/>
      <polygon class="floor-hl__fill"/>
      <polyline class="floor-hl__edge"/><polyline class="floor-hl__edge"/>
      <line class="floor-hl__lead"/><circle class="floor-hl__dot" r="2.6"/>
    </g>`;
  const hl = svg.querySelector('.floor-hl');
  const [glow, fill] = hl.querySelectorAll('polygon');
  const [top, bottom] = hl.querySelectorAll('polyline');
  const lead = hl.querySelector('line');
  const dot = hl.querySelector('circle');

  for (const f of FLOORS) {
    const shape = FLOOR_SHAPES[f.n];
    if (!shape) continue;
    const g = document.createElementNS(NS, 'polygon');
    g.setAttribute('points', pts(shape));
    g.setAttribute('class', 'floor');
    g.setAttribute('tabindex', '0');
    g.setAttribute('role', 'button');
    g.setAttribute('aria-label', `Floor ${f.n}: ${f.title}, ${f.note}, ${f.tag}`);
    g.dataset.n = f.n;
    svg.insertBefore(g, hl);
  }
  host.append(svg);

  const floorOf = (el) => FLOORS.find((f) => String(f.n) === el.dataset.n);

  /** Pin the label to the end of the leader, wherever the image is now (it drifts and zooms). */
  function place() {
    raf = 0;
    if (!current || isMobile()) return;
    const r = lead.getBoundingClientRect();
    tip.style.left = `${r.right}px`;
    tip.style.top = `${r.top + r.height / 2}px`;
    raf = requestAnimationFrame(place);
  }

  function show(el) {
    if (!enabled) return;
    const f = floorOf(el);
    const s = FLOOR_SHAPES[f.n];
    current?.classList.remove('is-on');
    current = el;
    el.classList.add('is-on');
    // s: [L top, C top, R top, R bottom, C bottom, L bottom]
    fill.setAttribute('points', pts(s));
    glow.setAttribute('points', pts(s));
    top.setAttribute('points', pts(s.slice(0, 3)));
    bottom.setAttribute('points', pts(s.slice(3)));
    const x = s[2][0] + 1;
    const y = (s[2][1] + s[3][1]) / 2;
    Object.entries({ x1: x, y1: y, x2: x + LEAD, y2: y }).forEach(([k, v]) => lead.setAttribute(k, v));
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    hl.classList.add('is-on');
    tip.innerHTML = `
      <div class="floor-tip__n"><small>Floor</small><b>${String(f.n).padStart(2, '0')}</b></div>
      <div><div class="floor-tip__t">${f.title}</div><div class="floor-tip__note">${f.note}</div><span class="floor-tip__tag">${f.tag}</span></div>
      <button class="btn btn--solid floor-tip__go" type="button">${f.room ? 'Walk in' : f.link ? 'View' : 'Visit'}</button>`;
    tip.hidden = false;
    stage.classList.add('has-tip');
    cancelAnimationFrame(raf);
    place();
    requestAnimationFrame(() => tip.classList.add('is-on'));
  }

  function hide() {
    current?.classList.remove('is-on');
    current = null;
    hl.classList.remove('is-on');
    tip.classList.remove('is-on');
    stage.classList.remove('has-tip');
    cancelAnimationFrame(raf);
    raf = 0;
  }

  function pick(f) {
    hide();
    onPick(f.room, f.n, f.link);
  }

  const isFloor = (t) => t?.classList?.contains('floor');
  svg.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && isFloor(e.target)) show(e.target); });
  svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
  svg.addEventListener('focusin', (e) => isFloor(e.target) && show(e.target));
  svg.addEventListener('focusout', (e) => { if (!isMobile() && !tip.contains(e.relatedTarget)) hide(); });
  svg.addEventListener('click', (e) => {
    if (!isFloor(e.target)) return;
    // Touch: the first tap lights the floor, a second tap on the same floor goes there.
    if (isMobile() && current !== e.target) { show(e.target); return; }
    pick(floorOf(e.target));
  });
  svg.addEventListener('keydown', (e) => {
    if (!isFloor(e.target)) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(floorOf(e.target)); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { // walk the floors like a lift
      e.preventDefault();
      const next = svg.querySelector(`.floor[data-n="${Number(e.target.dataset.n) + (e.key === 'ArrowUp' ? 1 : -1)}"]`);
      next?.focus();
    }
  });
  document.addEventListener('click', (e) => {
    if (current && !e.target.closest('[data-floors], [data-tip]')) hide();
  });
  tip.addEventListener('click', (e) => {
    if (e.target.closest('.floor-tip__go') && current) pick(floorOf(current));
  });

  // The camera climbs the tower under a still cursor: re-check what is under it as the page scrolls.
  let mx = -1; let my = -1; let scrollRaf = 0;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { mx = e.clientX; my = e.clientY; } }, { passive: true });
  addEventListener('scroll', () => {
    if (scrollRaf || mx < 0 || isMobile()) return;
    scrollRaf = requestAnimationFrame(() => {
      scrollRaf = 0;
      if (!enabled) return;
      const el = document.elementFromPoint(mx, my);
      if (isFloor(el)) { if (el !== current) show(el); } else if (current && !el?.closest('[data-tip]')) hide();
    });
  }, { passive: true });

  return {
    setEnabled(on) {
      if (on === enabled) return;
      enabled = on;
      host.classList.toggle('is-off', !on);
      if (!on) hide();
    },
  };
}
