import {
  WebGLRenderer, Scene, PerspectiveCamera, SphereGeometry, MeshBasicMaterial, Mesh, TextureLoader,
  SRGBColorSpace, LinearFilter, LinearMipmapLinearFilter, Vector3, MathUtils,
} from 'three';
import { gsap } from 'gsap';
import { reducedMotion, isMobile } from './media.js';
import { panoConfig } from './pano-config.js';

const base = import.meta.env.BASE_URL;
const FOV = 72; // vertical field of view, degrees
const RAD = MathUtils.degToRad;
const DEG = MathUtils.radToDeg;

/** Direction for yaw (degrees right of the image centre) and pitch (degrees up). */
function dir(yaw, pitch, v = new Vector3()) {
  const y = RAD(yaw);
  const p = RAD(pitch);
  return v.set(-Math.cos(y) * Math.cos(p), Math.sin(p), -Math.sin(y) * Math.cos(p));
}
const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;

/**
 * A 360 room: an equirectangular image on the inside of a sphere. Drag (mouse, touch) with inertia, a slow idle pan,
 * arrow keys, and door hotspots that walk to the next room: a push toward the door, a crossfade, the new room
 * facing back toward the door you came through. onWalk(toId) asks the viewer to switch rooms.
 */
export function createPano(host, { onWalk, allow }) {
  const config = panoConfig();
  const still = reducedMotion();
  const debug = new URLSearchParams(location.search).has('pano-debug');
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.domElement.className = 'pano__canvas';
  host.append(renderer.domElement);
  const doorsEl = document.createElement('div');
  doorsEl.className = 'pano__doors';
  host.append(doorsEl);
  const tag = debug ? Object.assign(document.createElement('div'), { className: 'pano__debug' }) : null;
  if (tag) host.append(tag);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 100);
  const loader = new TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const look = { yaw: 0, pitch: 0, fov: FOV };
  let room = null; // config entry of the room on screen
  let vfov = 180; // vertical coverage of the current image
  let mesh = null;
  let running = false;
  let dragging = null;
  let vel = 0;
  let idleAt = 0;
  let walking = false;
  let aim = null; // where arrow keys are taking the view
  let spin = 0; // degrees of turn still owed to the scroll wheel / swipe
  const hint = document.createElement('div');
  hint.className = 'pano-hint';
  hint.textContent = 'Scroll to look around';
  host.append(hint);

  function sphere(tex, cover) {
    // Images that cover less than 180 degrees vertically sit on a band of the sphere (no stretched poles).
    const theta = RAD(cover);
    const g = new SphereGeometry(10, 96, 64, 0, Math.PI * 2, Math.PI / 2 - theta / 2, theta);
    g.scale(-1, 1, 1);
    return new Mesh(g, new MeshBasicMaterial({ map: tex, transparent: true, opacity: 1, depthWrite: false }));
  }

  function texture(id) {
    const img = config.rooms[id].image || id;
    const file = config.built[img][isMobile() ? 'mob' : 'desk'];
    return new Promise((res, rej) => loader.load(`${base}pano/${file}`, (t) => {
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = maxAniso;
      t.generateMipmaps = true;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      res(t);
    }, undefined, rej));
  }

  const coverOf = (id) => config.built[config.rooms[id].image || id].vfov || 180;
  /** Keep the view inside the image: no missing poles. */
  const maxPitch = () => Math.max(0, vfov / 2 - look.fov / 2 - 1);
  const clampPitch = () => { const m = maxPitch(); look.pitch = Math.min(m, Math.max(-m, look.pitch)); };

  function drawDoors() {
    doorsEl.innerHTML = (room?.doors || []).map((d, i) => (allow && !allow(d.to) ? '' : `
      <button class="door" type="button" data-door="${i}" aria-label="Walk to the ${d.label}">
        <span class="door__ring" aria-hidden="true"></span><span class="door__label">${d.label}</span></button>`)).join('');
  }

  const v = new Vector3();
  function frame() {
    if (!running) return;
    const now = performance.now();
    if (!dragging && !walking) {
      if (Math.abs(spin) > 0.02) { const s = spin * (still ? 1 : 0.085); look.yaw += s; spin -= s; idleAt = now; }
      else if (Math.abs(vel) > 0.01) { look.yaw += vel; vel *= 0.9; }
      else if (!still && now - idleAt > 3500) look.yaw += 0.04; // slow idle pan
    }
    clampPitch();
    camera.fov = look.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(dir(look.yaw, look.pitch, v));
    renderer.render(scene, camera);
    // Door rings follow their yaw/pitch on screen.
    const w = host.clientWidth;
    const h = host.clientHeight;
    doorsEl.querySelectorAll('.door').forEach((b) => {
      const d = room.doors[b.dataset.door];
      dir(d.yaw, d.pitch || 0, v).multiplyScalar(5);
      const p = v.clone().project(camera);
      const ang = Math.abs(wrap(d.yaw - look.yaw));
      const o = Math.min(1, Math.max(0, (58 - ang) / 26)); // the door fades in as the turn brings it into view
      b.style.opacity = o;
      b.style.visibility = o > 0 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 ? '' : 'hidden';
      b.style.transform = `translate3d(${((p.x + 1) / 2) * w}px, ${((1 - p.y) / 2) * h}px, 0)`;
    });
    requestAnimationFrame(frame);
  }

  function resize() {
    const w = host.clientWidth || innerWidth;
    const h = host.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  /** Show room id, facing yaw (defaults to the room's startYaw). */
  async function show(id, yaw) {
    const t = await texture(id);
    const next = sphere(t, coverOf(id));
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.map.dispose(); mesh.material.dispose(); }
    scene.add((mesh = next));
    room = config.rooms[id];
    vfov = coverOf(id);
    Object.assign(look, { yaw: yaw ?? room.startYaw ?? 0, pitch: room.startPitch ?? 0, fov: FOV });
    vel = 0;
    idleAt = performance.now();
    drawDoors();
    resize();
    if (!running) { running = true; requestAnimationFrame(frame); }
  }

  /** Walk from the room on screen to room id: a push toward the door, a crossfade, then face the door back. */
  async function walk(id, door) {
    if (walking) return;
    walking = true;
    const from = room?.id;
    const back = config.rooms[id]?.doors?.find((d) => d.to === from || d.to === config.rooms[from]?.stands);
    // Outdoors (faceOut) you arrive looking at the view, not back at the door you came through.
    const arriveYaw = back && !config.rooms[id]?.faceOut ? back.yaw : config.rooms[id]?.startYaw;
    const loading = texture(id);
    if (!still && door) {
      const target = look.yaw + wrap(door.yaw - look.yaw);
      await gsap.to(look, { yaw: target, pitch: door.pitch || 0, fov: FOV - 26, duration: 0.85, ease: 'power2.in' });
    }
    const t = await loading;
    const next = sphere(t, coverOf(id));
    next.material.opacity = 0;
    next.renderOrder = 2;
    scene.add(next);
    const old = mesh;
    room = config.rooms[id];
    vfov = coverOf(id);
    doorsEl.innerHTML = '';
    Object.assign(look, { yaw: arriveYaw ?? 0, pitch: 0, fov: still ? FOV : FOV - 14 });
    const done = () => {
      scene.remove(old);
      old?.geometry.dispose(); old?.material.map.dispose(); old?.material.dispose();
      mesh = next;
      mesh.renderOrder = 0;
      walking = false;
      idleAt = performance.now();
      drawDoors();
    };
    if (still) { next.material.opacity = 1; done(); return; }
    gsap.timeline({ onComplete: done })
      .to(next.material, { opacity: 1, duration: 0.7, ease: 'power1.inOut' }, 0)
      .to(look, { fov: FOV, duration: 1.3, ease: 'expo.out' }, 0.1);
  }

  // Scroll to look around, with inertia.
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => {
    dragging = { x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch' };
    vel = 0;
    el.setPointerCapture(e.pointerId);
    host.classList.add('is-dragging');
  });
  el.addEventListener('pointermove', (e) => {
    if (debug) {
      const r = el.getBoundingClientRect();
      v.set(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1), 0.5).unproject(camera).normalize();
      const yaw = wrap(DEG(Math.atan2(-v.z, -v.x)));
      const pitch = DEG(Math.asin(v.y));
      tag.textContent = `${room?.id}  yaw ${yaw.toFixed(1)}  pitch ${pitch.toFixed(1)}`;
      Object.assign(tag.style, { left: `${e.clientX - r.left + 14}px`, top: `${e.clientY - r.top + 14}px` });
    }
    if (!dragging || e.pointerId !== dragging.id) return;
    const k = look.fov / host.clientHeight; // degrees per pixel
    const dx = (e.clientX - dragging.x) * k;
    look.yaw -= dx;
    if (dragging.touch) look.yaw += (e.clientY - dragging.y) * k * 1.4; // a vertical swipe turns the room, like scrolling
    else look.pitch += (e.clientY - dragging.y) * k;
    vel = -dx * 0.4;
    dragging.x = e.clientX;
    dragging.y = e.clientY;
    idleAt = performance.now();
  });
  const end = (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    dragging = null;
    if (still) vel = 0;
    idleAt = performance.now();
    host.classList.remove('is-dragging');
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    idleAt = performance.now();
    if (e.ctrlKey) { look.fov = Math.min(FOV + 6, Math.max(FOV - 24, look.fov + e.deltaY * 0.3)); return; } // pinch zooms
    const px = e.deltaMode === 1 ? 40 : 1;
    spin += (e.deltaY + e.deltaX) * px * 0.09; // scrolling turns the camera around the room
    hint.classList.add('is-gone');
  }, { passive: false });
  if (debug) el.addEventListener('click', () => console.info('[pano-debug]', tag.textContent));

  doorsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-door]');
    if (!b || walking) return;
    const d = room.doors[b.dataset.door];
    onWalk(d.to, d);
  });

  return {
    show,
    walk,
    get room() { return room?.id; },
    get doors() { return room?.doors || []; },
    /** Arrow keys: pan by a step. */
    nudge(dy, dp = 0) {
      idleAt = performance.now();
      vel = 0;
      if (still) { look.yaw += dy; look.pitch += dp; return; }
      // Key repeats add up: aim from where the last press was heading, not from where the view is now.
      aim = { yaw: (aim?.yaw ?? look.yaw) + dy, pitch: Math.max(-maxPitch(), Math.min(maxPitch(), (aim?.pitch ?? look.pitch) + dp)) };
      gsap.to(look, { ...aim, duration: 0.6, ease: 'power2.out', overwrite: true, onComplete: () => { aim = null; } });
    },
    /** The opening move: settle from a tighter view. */
    arrive() { if (!still) gsap.fromTo(look, { fov: FOV - 18 }, { fov: FOV, duration: 1.8, ease: 'expo.out' }); },
    stop() {
      running = false;
      if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); mesh.material.map.dispose(); mesh.material.dispose(); mesh = null; }
      room = null;
      doorsEl.innerHTML = '';
    },
  };
}
