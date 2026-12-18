import { gsap } from 'gsap';
import { ROOMS } from './data.js';
import { picture, reducedMotion } from './media.js';

// Demo only: availability and prices are made up, nothing is sent anywhere.
const DAY = 86400000;
const TAX = 0.1475;
const MAX_NIGHTS = 14;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const key = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const short = (d) => `${DOW[d.getDay()].slice(0, 3)} ${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

function nightly(room, d) {
  const base = ROOMS[room].from;
  const weekend = d.getDay() === 5 || d.getDay() === 6 ? 1.2 : 1;
  const season = [1.25, 0.9, 0.95, 1.05, 1.15, 1.2, 1.1, 1.05, 1.2, 1.25, 1.2, 1.3][d.getMonth()];
  const wobble = 1 + ((hash(key(d) + room) % 9) - 4) / 100;
  return Math.round((base * weekend * season * wobble) / 5) * 5;
}
const sold = (room, d) => hash(`${room}:${key(d)}`) % (room === 'suite' ? 6 : 9) === 0;

export function initReserve() {
  const form = document.querySelector('[data-booking]');
  const today = midnight(new Date());
  const s = { room: 'city', inD: null, outD: null, guests: 2, month: new Date(today.getFullYear(), today.getMonth(), 1), focus: null };

  const nights = () => (s.inD && s.outD ? Math.round((s.outD - s.inD) / DAY) : 0);
  const stayTotal = () => { let t = 0; for (let i = 0; i < nights(); i++) t += nightly(s.room, new Date(+s.inD + i * DAY)); return t; };
  const clear = (a, b) => { for (let d = +a; d < +b; d += DAY) if (sold(s.room, new Date(d))) return false; return true; };

  function calendar() {
    const m = s.month;
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    const count = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // weeks start on Monday
    const canBack = m > new Date(today.getFullYear(), today.getMonth(), 1);
    const inMonth = s.focus && s.focus.getMonth() === m.getMonth() && s.focus.getFullYear() === m.getFullYear();
    const focusKey = inMonth ? key(s.focus) : null;
    let firstSet = false;
    let cells = '';
    for (let i = 0; i < lead; i++) cells += '<span></span>';
    for (let n = 1; n <= count; n++) {
      const d = new Date(m.getFullYear(), m.getMonth(), n);
      const past = d < today;
      const full = !past && sold(s.room, d);
      const edge = (s.inD && +d === +s.inD) || (s.outD && +d === +s.outD);
      const inRange = s.inD && s.outD && d > s.inD && d < s.outD;
      // A sold-out night can still be a check-out day.
      const usableAsOut = full && s.inD && !s.outD && d > s.inD && clear(s.inD, d);
      const disabled = past || (full && !usableAsOut);
      const isFocus = focusKey ? key(d) === focusKey : !disabled && !firstSet && (firstSet = true);
      const price = !past && !full ? `<small>${nightly(s.room, d)}</small>` : '<small>&nbsp;</small>';
      const label = `${DOW[d.getDay()]} ${n} ${MONTHS[d.getMonth()]}, ${past ? 'past' : full ? 'sold out' : `${money(nightly(s.room, d))} a night`}`;
      cells += `<button type="button" class="day${full ? ' is-sold' : ''}${edge ? ' is-edge' : ''}${inRange ? ' is-range' : ''}"
        data-d="${+d}" ${disabled ? 'disabled' : ''} tabindex="${isFocus ? 0 : -1}" aria-label="${label}"
        aria-pressed="${Boolean(edge)}">${n}${price}</button>`;
    }
    return `
      <div class="cal__head">
        <button type="button" class="cal__nav" data-month="-1" aria-label="Previous month" ${canBack ? '' : 'disabled'}>←</button>
        <b aria-live="polite">${MONTHS[m.getMonth()]} ${m.getFullYear()}</b>
        <button type="button" class="cal__nav" data-month="1" aria-label="Next month">→</button>
      </div>
      <div class="cal__grid" role="group" aria-label="Choose dates">
        ${['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => `<span class="cal__dow" aria-hidden="true">${d}</span>`).join('')}
        ${cells}
      </div>
      <p class="cal__note" aria-live="polite">${!s.inD ? 'Choose your arrival. Prices are per night.' : !s.outD ? `Arriving ${short(s.inD)}. Now choose your last morning.` : `${nights()} night${nights() > 1 ? 's' : ''} · ${short(s.inD)} → ${short(s.outD)}`}</p>`;
  }

  function summary() {
    const n = nights();
    const sub = stayTotal();
    return `<dl class="sum">
      <div><dt>Room</dt><dd>${ROOMS[s.room].name} · ${s.guests} guest${s.guests > 1 ? 's' : ''}</dd></div>
      <div><dt>Nights</dt><dd>${n ? `${n} × avg ${money(sub / n)}` : '—'}</dd></div>
      <div><dt>Taxes &amp; fees</dt><dd>${n ? money(sub * TAX) : '—'}</dd></div>
      <div class="sum__total"><dt>Total</dt><dd>${n ? money(sub * (1 + TAX)) : '—'}</dd></div>
    </dl>`;
  }

  function render() {
    const max = ROOMS[s.room].guests;
    s.guests = Math.min(s.guests, max);
    form.innerHTML = `
      <div class="booking__a">
        <fieldset><legend>Room</legend><div class="pick-room">
          ${Object.values(ROOMS).map((r) => `<label><input type="radio" name="room" value="${r.id}" ${r.id === s.room ? 'checked' : ''}>
            <span class="pick-room__pic">${picture(r.image, { alt: '', sizes: '160px' })}</span>
            <b>${r.name}</b><span>${r.size} sq ft · up to ${r.guests} · from ${money(r.from)}</span></label>`).join('')}
        </div></fieldset>
        <fieldset><legend>Guests</legend><div class="guests">
          <span class="guests__hint">Up to ${max} in the ${ROOMS[s.room].name}</span>
          <div class="guests__ctl">
            <button type="button" data-g="-1" aria-label="Fewer guests" ${s.guests <= 1 ? 'disabled' : ''}>−</button>
            <output aria-live="polite" aria-label="Guests">${s.guests}</output>
            <button type="button" data-g="1" aria-label="More guests" ${s.guests >= max ? 'disabled' : ''}>+</button>
          </div></div></fieldset>
        ${summary()}
      </div>
      <div class="booking__b">
        <fieldset><legend>Dates</legend><div data-cal>${calendar()}</div></fieldset>
        <button class="btn btn--solid booking__go" type="submit" ${nights() ? '' : 'disabled'}>Request this stay</button>
        <p class="booking__fine">No payment now. A demo: nothing is sent or stored.</p>
      </div>`;
  }

  function refreshCal(focusDay) {
    form.querySelector('[data-cal]').innerHTML = calendar();
    form.querySelector('.sum').outerHTML = summary();
    form.querySelector('.booking__go').disabled = !nights();
    if (focusDay) form.querySelector(`.day[data-d="${+focusDay}"]`)?.focus();
  }

  function pickDay(d) {
    if (!s.inD || s.outD || d <= s.inD) { s.inD = d; s.outD = null; }
    else if ((d - s.inD) / DAY > MAX_NIGHTS || !clear(s.inD, d)) { s.inD = d; s.outD = null; }
    else s.outD = d;
    s.focus = d;
    refreshCal(d);
  }

  form.addEventListener('change', (e) => {
    if (e.target.name !== 'room') return;
    s.room = e.target.value;
    if (s.inD && s.outD && !clear(s.inD, s.outD)) s.outD = null;
    if (s.inD && sold(s.room, s.inD)) s.inD = null;
    render();
    form.querySelector(`input[value="${s.room}"]`).focus();
  });

  form.addEventListener('click', (e) => {
    const day = e.target.closest('.day');
    if (day && !day.disabled) return pickDay(new Date(Number(day.dataset.d)));
    const mo = e.target.closest('[data-month]');
    if (mo) { s.month = new Date(s.month.getFullYear(), s.month.getMonth() + Number(mo.dataset.month), 1); s.focus = null; refreshCal(); return; }
    const g = e.target.closest('[data-g]');
    if (g) { s.guests += Number(g.dataset.g); render(); form.querySelector(`[data-g="${g.dataset.g}"]`)?.focus(); return; }
    if (e.target.closest('[data-again]')) { Object.assign(s, { inD: null, outD: null }); render(); return; }
  });

  // Arrow keys move between days (roving focus).
  form.addEventListener('keydown', (e) => {
    const day = e.target.closest('.day');
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!day || !step) return;
    e.preventDefault();
    const days = [...form.querySelectorAll('.day')];
    let i = days.indexOf(day) + step;
    while (days[i]?.disabled) i += Math.sign(step);
    if (days[i]) { days.forEach((b) => (b.tabIndex = -1)); days[i].tabIndex = 0; days[i].focus(); }
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!nights()) return;
    const ref = `AUR-${(hash(`${+s.inD}${s.room}${Date.now()}`) % 1e6).toString(36).toUpperCase().padStart(5, '0')}`;
    const sum = summary();
    form.innerHTML = `<div class="done" tabindex="-1">
      <img src="/brand/aurora-mark.svg" alt="" width="54" height="54">
      <p class="eyebrow">Request received</p>
      <h3>Your horizon<br><em>is held.</em></h3>
      <p>${ROOMS[s.room].name}, ${short(s.inD)} to ${short(s.outD)}. We would write within the hour to confirm, in a real stay.</p>
      <span class="ref">${ref}</span>
      ${sum}
      <button class="btn" type="button" data-again>Plan another stay</button>
    </div>`;
    const done = form.querySelector('.done');
    done.focus();
    if (!reducedMotion()) gsap.from(done.children, { autoAlpha: 0, y: 16, duration: 0.9, stagger: 0.06, ease: 'expo.out' });
  });

  render();
  return {
    setRoom(id) {
      if (!ROOMS[id] || id === s.room) return;
      s.room = id;
      if (s.inD && s.outD && !clear(s.inD, s.outD)) s.outD = null;
      render();
    },
  };
}
