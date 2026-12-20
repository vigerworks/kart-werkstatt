// Eine gemeinsame 3D-Vorschau für Garage und Fahrer-Editor (dreht sich, mit der Maus drehbar)
import * as THREE from 'three';
import { disposeObject, animateKart } from './models.js';

let renderer, scene, camera, holder, host = null, model = null, active = false;
let rotY = 0.6, dragX = null, idle = 0, zoom = 1, t = 0;
const clock = new THREE.Clock();

export function initPreview() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556677, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(4, 8, 6); scene.add(sun);
  holder = new THREE.Group(); scene.add(holder);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, .2, 40), new THREE.MeshLambertMaterial({ color: 0x3a4a63 }));
  disc.position.y = -.1; scene.add(disc);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3, .05, 6, 60), new THREE.MeshBasicMaterial({ color: 0xffd84a }));
  ring.rotation.x = Math.PI / 2; ring.position.y = .01; scene.add(ring);

  const cv = renderer.domElement;
  cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', e => { dragX = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (dragX !== null) { rotY += (e.clientX - dragX) * 0.01; dragX = e.clientX; idle = 2; } });
  cv.addEventListener('pointerup', () => { dragX = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom = Math.max(.6, Math.min(1.6, zoom + Math.sign(e.deltaY) * .08)); }, { passive: false });
  new ResizeObserver(resize).observe(document.body);
  requestAnimationFrame(loop);
}

// focus: 'kart' (ganzes Kart) oder 'driver' (näher an den Fahrer)
export function showPreview(el, obj, focus = 'kart') {
  if (host !== el) { el.appendChild(renderer.domElement); host = el; }
  if (model) { holder.remove(model); disposeObject(model); }
  model = obj; holder.add(model);
  if (camera.userData.focus !== focus) { rotY = focus === 'driver' ? 0 : 0.6; zoom = 1; }
  camera.userData.focus = focus;
  active = true;
  resize();
}
export function hidePreview() { active = false; }

function resize() {
  if (!host) return;
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}

function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, clock.getDelta());
  if (!active || !model) return;
  const drv = camera.userData.focus === 'driver';
  t += dt;
  if (idle > 0) idle -= dt; else if (dragX === null && !drv) rotY += dt * .5;
  // Fahrer-Editor: sanft hin und her schwenken, damit das Gesicht sichtbar bleibt
  holder.rotation.y = drv ? rotY + Math.sin(t * .7) * .5 : rotY;
  if (model.userData.km) animateKart(model.userData.km, dt, 6);
  const dist = (drv ? 5.4 : 8.2) * zoom * (camera.aspect < 1 ? 1.35 : 1);
  camera.position.set(0, drv ? 2.9 : 3.2, dist);
  camera.lookAt(0, drv ? 1.45 : .8, 0);
  renderer.render(scene, camera);
}
