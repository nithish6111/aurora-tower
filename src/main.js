import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/400-italic.css';
import '@fontsource/dm-sans/300.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-mono/400.css';
import './css/base.css';
import './css/stage.css';
import './css/panel.css';
import './css/viewer.css';
import './css/reserve.css';
import './css/veranda.css';
import './css/desk.css';
import './css/lift.css';
import './css/foyer.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { loadImages, reducedMotion } from './js/media.js';
import { initFloors } from './js/floors.js';
import { initSuite } from './js/suite.js';
import { initStage } from './js/stage.js';
import { initViewer } from './js/viewer.js';
import { initReserve } from './js/reserve.js';
import { initVeranda } from './js/veranda.js';
import { initDesk } from './js/desk.js';
import { initLift } from './js/lift.js';
import { initFoyer } from './js/foyer.js';
import { ROOMS, PLACES } from './js/data.js';

gsap.registerPlugin(ScrollTrigger);

async function boot() {
  let lenis = null;
  if (!reducedMotion()) {
    lenis = new Lenis({ duration: 1.25, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  await loadImages();

  let stage;
  let suite;
  const reserve = initReserve();
  const goReserve = (room) => {
    reserve.setRoom(room);
    stage.closePlans({ quick: true });
    const wait = stage.goto('reserve');
    setTimeout(() => document.querySelector('[data-booking] input:checked')?.focus({ preventScroll: true }), wait);
  };
  let desk = null;
  let lift = null;
  let toTower = false; // a floor reached from the reception or the lift: leaving it goes back to the tower, not the still lobby
  let fromScroll = false; // the scroll opened the lobby 360 after the tower: Back returns to the tower
  let fromTower = false; // the lobby opens straight from the tower: closing it has no room model to zoom out of
  let veranda;
  let foyer;
  const viewer = initViewer({
    lenis,
    onReserve: (id) => goReserve(ROOMS[id] ? id : suite.room),
    // A room opened from a floor's gallery steps back out of its door; Reserve leaves the gallery too.
    onClose: (o) => {
      if (veranda.isOpen()) return o?.quiet ? veranda.close({ quick: true }) : veranda.back();
      if (foyer.isOpen()) return o?.quiet ? foyer.close({ quick: true }) : foyer.back();
      if (fromScroll || toTower) { fromScroll = false; fromTower = false; toTower = false; stage.jump('tower'); return; }
      if (fromTower) fromTower = false; else suite.zoomOut();
    },
    locked: () => veranda.isOpen() || foyer.isOpen() || Boolean(stage?.plansOpen) || Boolean(desk?.isOpen) || Boolean(lift?.isOpen),
    onPlace: (id) => { if (id === 'reception') desk.open(); },
  });
  veranda = initVeranda({
    lenis,
    onClosing: () => { if (toTower) { toTower = false; stage.jump('tower'); } },
    onLift: (n) => lift.open(n),
    onOpen: (room, n) => { suite.select(room, { animate: false }); viewer.setFloor(n, 'Back to the gallery'); viewer.open(room, ROOMS[room].views[0].id); },
  });
  foyer = initFoyer({
    lenis,
    onLift: (n) => lift.open(n),
    onEnter: (link, n) => { viewer.setFloor(n, 'Back to the veranda'); viewer.open(link, PLACES[link].views[0].id); },
    onClosing: () => { if (toTower) { toTower = false; stage.jump('tower'); } },
  });
  suite = initSuite({ onView: (room, view, origin, zoom) => viewer.open(room, view, origin, zoom), onReserve: goReserve });
  const onPick = (room, n, link) => {
    if (foyer.open(link)) return; // floors 26 and 27: their small veranda first, then the door into the 360
    if (PLACES[link]) { fromTower = true; return viewer.open(link, PLACES[link].views[0].id); }
    if (link) return stage.goto(link);
    if (room) return veranda.open(room, n);
    stage.gotoRooms();
  };
  const floors = initFloors({ onPick });
  // The Reception (a door in the 360 lobby): a floor on its board leaves the lobby and goes there.
  const leaveLobby = (then) => { desk.close(); fromScroll = false; fromTower = false; viewer.close(then); };
  desk = initDesk({ frame: document.querySelector('[data-frame="facade"]'),
    onPick: (room, n, link) => (link === 'lobby' ? desk.close() : leaveLobby(() => { toTower = true; onPick(room, n, link); })),
    onReserve: (room) => leaveLobby(() => goReserve(room)),
    onPlans: () => leaveLobby(() => stage.openPlans()),
    onBack: () => {},
    onLift: () => lift.open() });
  // The lift (a marker on the reception's lift doors): it rides to a floor, and "Step out" goes there.
  // From a floor's veranda the lift can also go down to the lobby: the reception opens there.
  lift = initLift({ onArrive: (f) => {
    desk.close(null, { instant: true }); fromScroll = false; fromTower = false; toTower = false;
    veranda.close({ quick: true }); foyer.close({ quick: true });
    if (f.n === 1) { fromScroll = true; fromTower = true; viewer.open('lobby', 'hall'); return desk.open(); }
    toTower = true;
    viewer.close(() => onPick(f.room, f.n, f.link), { instant: true });
  } });
  const openLobby = () => { fromTower = true; fromScroll = true; viewer.open('lobby', 'hall'); };
  stage = initStage({ floors, lenis, suite, desk, onLobby: openLobby,
    onReception: () => { openLobby(); desk.open(); } });

  // In-page links go through the film: each chapter is a place in the one scroll.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    e.preventDefault();
    const route = () => {
      if (id !== 'rooms') stage.closePlans({ quick: true });
      if (id === 'rooms') return stage.gotoRooms();
      if (id === 'reserve') return goReserve(suite.room);
      // The house: glide to the lobby, then step into its 360 (the still under the scroll is not a place to stop).
      if (id === 'lobby') return setTimeout(openLobby, stage.goto('lobby'));
      if (id in stage.marks) stage.goto(id);
    };
    if (document.querySelector('[data-viewer]').hidden) { veranda.close({ quick: true }); foyer.close({ quick: true }); route(); }
    else { suite.zoomOut(); viewer.close(route); }
  });

  ScrollTrigger.refresh();
}

boot();
