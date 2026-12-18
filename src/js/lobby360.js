import {
  WebGLRenderer, Scene, PerspectiveCamera, SphereGeometry, MeshBasicMaterial, Mesh, TextureLoader,
  SRGBColorSpace, LinearFilter, LinearMipmapLinearFilter, Vector3, MathUtils,
} from 'three';
import { isMobile } from './media.js';

// The reception is the 360 lobby (images/pano/lobby-hall.png): the scroll turns and zooms this camera (stage.js),
// and desk.js pins the floor directory onto the glass board behind the desk with project().
const RAD = MathUtils.degToRad;
const dir = (yaw, pitch, v = new Vector3()) => {
  const y = RAD(yaw); const p = RAD(pitch);
  return v.set(-Math.cos(y) * Math.cos(p), Math.sin(p), -Math.sin(y) * Math.cos(p));
};

export function createLobby360(host, { file, vfov = 180, look, onRender }) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile() ? 1.5 : 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.domElement.className = 'lobby360';
  host.prepend(renderer.domElement);
  const scene = new Scene();
  const camera = new PerspectiveCamera(70, 1, 0.1, 100);
  const last = {};
  const v = new Vector3();
  let w = 1; let h = 1; let ready = false;

  const theta = RAD(vfov);
  const g = new SphereGeometry(10, 96, 64, 0, Math.PI * 2, Math.PI / 2 - theta / 2, theta);
  g.scale(-1, 1, 1);
  const mat = new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  scene.add(new Mesh(g, mat));
  new TextureLoader().load(file, (t) => {
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    mat.map = t; mat.opacity = 1; mat.needsUpdate = true;
    ready = true; render(true);
  });

  function resize() {
    w = host.clientWidth || 1; h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    render(true);
  }

  /** Draws when the look changed (or force). */
  function render(force) {
    if (!force && last.yaw === look.yaw && last.pitch === look.pitch && last.fov === look.fov && last.w === w) return;
    Object.assign(last, look, { w });
    camera.fov = look.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(dir(look.yaw, look.pitch, v));
    if (ready) renderer.render(scene, camera);
    onRender?.();
  }

  /** Screen point (px in host) for a yaw/pitch in the image, or null when behind the camera. */
  function project(yaw, pitch) {
    dir(yaw, pitch, v).multiplyScalar(5).project(camera);
    if (v.z > 1) return null;
    return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h };
  }

  new ResizeObserver(resize).observe(host);
  resize();
  return { look, render, project, get ready() { return ready; } };
}
