// Summit Pass — render: the three.js scene, the chase camera, the sun and
// the HUD. The game loop owns physics; this file only draws what it is told.

import { FOG, SKY, SUN } from './config.js';
import { SummitTrack } from './track.js';
import { buildCoupe, placeCarOnRoad } from './car.js';

export function createRenderer(canvas) {
  const THREE = window.THREE;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY.horizon);
  scene.fog = new THREE.Fog(FOG.colour, FOG.near, FOG.far);

  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 1200);

  // Late-afternoon sun: low, warm, long shadows down the valley.
  const sun = new THREE.DirectionalLight(0xffe0b0, 1.35);
  const az = (SUN.azimuth * Math.PI) / 180;
  const el = (SUN.elevation * Math.PI) / 180;
  sun.position.set(Math.cos(az) * Math.cos(el) * 200, Math.sin(el) * 200, Math.sin(az) * Math.cos(el) * 200);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -60;
  sun.shadow.camera.right = 60;
  sun.shadow.camera.top = 60;
  sun.shadow.camera.bottom = -60;
  sun.shadow.camera.far = 500;
  scene.add(sun);
  scene.add(new THREE.AmbientLight(0x8fa8c8, 0.55));
  // Warm hemisphere so the valley floor is not black under the fog.
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x4a5a3a, 0.5));

  const track = new SummitTrack(THREE);
  track.buildScene(scene);

  const car = buildCoupe(THREE);
  car.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = true;
  });
  scene.add(car);
  const ghost = buildCoupe(THREE, { colour: 0x9fd8ff, ghost: true });
  scene.add(ghost);

  // Speed lines: a thin translucent streak that appears at high speed.
  const streakMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const streaks = new THREE.Group();
  for (let i = 0; i < 24; i += 1) {
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 2.2), streakMat);
    streak.position.set((Math.random() - 0.5) * 14, 1 + Math.random() * 4, -8 - Math.random() * 18);
    streaks.add(streak);
  }
  camera.add(streaks);
  scene.add(camera);

  function resize(width, height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  // Chase camera: behind and above the car, looking down the road, with the
  // field of view widening a little as speed rises (speed you can see).
  function draw(view) {
    placeCarOnRoad(track, car, view.distance, view.lateral, view.steerAngle);
    car.userData.lean = view.lean;
    for (const wheel of car.userData.wheels) wheel.rotation.x += view.speed * 0.016 * 0.36;
    placeCarOnRoad(track, ghost, view.ghostDistance, -2.4, 0);
    ghost.visible = view.ghostDistance >= 0 && view.ghostDistance < track.length;

    const p = track.pointAt(view.distance);
    const tan = track.tangentAt(view.distance);
    const back = 9.5 + view.speed * 0.03;
    const camPos = new THREE.Vector3(p.x - tan.x * back, p.y + 4.2 + view.speed * 0.008, p.z - tan.z * back);
    camera.position.lerp(camPos, 0.35);
    const look = new THREE.Vector3(p.x + tan.x * 14, p.y + 1.2, p.z + tan.z * 14);
    camera.lookAt(look);
    const targetFov = 62 + Math.min(14, view.speed * 0.28);
    camera.fov += (targetFov - camera.fov) * 0.1;
    camera.updateProjectionMatrix();
    streakMat.opacity = Math.max(0, Math.min(0.35, (view.speed - 30) / 60));
    streaks.position.copy(camera.position);
    streaks.rotation.copy(camera.rotation);
    sun.target.position.copy(p);
    sun.target.updateMatrixWorld();
    renderer.render(scene, camera);
  }

  return { THREE, scene, camera, renderer, track, car, ghost, resize, draw };
}

// ---- HUD (DOM overlay, updated every frame) ----

const $ = (id) => document.getElementById(id);

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
}

export function formatGap(seconds) {
  if (!Number.isFinite(seconds)) return '--.--';
  const sign = seconds >= 0 ? '+' : '-';
  return `${sign}${Math.abs(seconds).toFixed(2)}`;
}

export function updateHud(hud) {
  $('hud-sector').textContent = `SEKTOR ${hud.sector + 1}/3`;
  $('hud-split').textContent = hud.splitText;
  $('hud-finish').textContent = hud.finished ? 'FINISH ✓' : `FINISH ${Math.max(0, Math.round(hud.trackLength - hud.distance))}m`;
  $('hud-speed').textContent = `${Math.round(hud.speedKmh)}`;
  $('hud-time').textContent = formatTime(hud.time);
  $('hud-gap').textContent = formatGap(hud.ghostGap);
  $('hud-gap').className = hud.ghostGap <= 0 ? 'good' : 'bad';
  $('hud-progress').style.width = `${Math.min(100, (hud.distance / hud.trackLength) * 100)}%`;
  $('hud-sector-mark').textContent = hud.sectorName;
  const banner = $('hud-banner');
  if (hud.banner) {
    banner.textContent = hud.banner;
    banner.classList.remove('hidden');
  } else {
    banner.classList.add('hidden');
  }
  const count = $('hud-countdown');
  if (hud.countdown) {
    count.textContent = hud.countdown;
    count.classList.remove('hidden');
  } else {
    count.classList.add('hidden');
  }
  const result = $('hud-result');
  if (hud.result) {
    $('result-title').textContent = hud.result.title;
    $('result-lines').innerHTML = hud.result.lines.map((l) => `<div>${l}</div>`).join('');
    result.classList.remove('hidden');
  } else {
    result.classList.add('hidden');
  }
}
