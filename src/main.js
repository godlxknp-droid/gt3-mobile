import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildTextures } from './textures.js';
import { buildTrack } from './track.js';
import { createCar, CAR_MODELS } from './car.js';
import { SmokeSystem } from './smoke.js';
import { Input } from './controls.js';

const canvas = document.getElementById('game');
const loadingEl = document.getElementById('loading');
const overlayEl = document.getElementById('overlay');
const startBtn = document.getElementById('startBtn');
const countEl = document.getElementById('count');
const hudEls = {
  lap: document.getElementById('lap'),
  time: document.getElementById('time'),
  best: document.getElementById('best'),
  pos: document.getElementById('pos'),
  speed: document.getElementById('speed')
};
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

function fail(msg) {
  loadingEl.textContent = msg;
  loadingEl.style.display = 'flex';
  throw new Error(msg);
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (err) {
  fail('WebGL is not available in this browser.');
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb6df);
scene.fog = new THREE.Fog(0xa9c9e8, 240, 1100);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 3000);

// Environment map for reflections on car paint and glass (cheap image-based light).
const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
pmrem.dispose();

// Sun with a shadow map, plus hemisphere light for sky and ground bounce.
const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x4f5a3a, 0.6);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
sun.position.set(60, 95, 45);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 320;
sun.shadow.camera.left = -70;
sun.shadow.camera.right = 70;
sun.shadow.camera.top = 70;
sun.shadow.camera.bottom = -70;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun);
scene.add(sun.target);

const tex = buildTextures();
const track = buildTrack(tex, scene);

// Sky dome gradient.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(2200, 24, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      cTop: { value: new THREE.Color(0x2f6fc4) },
      cMid: { value: new THREE.Color(0x8fb6df) },
      cLow: { value: new THREE.Color(0xd9e6f2) }
    },
    vertexShader: [
      'varying vec3 vPos;',
      'void main() {',
      '  vPos = position;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 cTop; uniform vec3 cMid; uniform vec3 cLow;',
      'varying vec3 vPos;',
      'void main() {',
      '  float h = normalize(vPos).y;',
      '  vec3 c = mix(cLow, cMid, smoothstep(-0.05, 0.15, h));',
      '  c = mix(c, cTop, smoothstep(0.15, 0.75, h));',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'
    ].join('\n')
  })
);
sky.frustumCulled = false;
scene.add(sky);

// Layered scrolling cloud sheets for a volumetric cloud look.
const cloudGeo = new THREE.PlaneGeometry(2600, 2600);
const cloudLayers = [];
const cloudDefs = [
  { y: 150, rep: 2.2, op: 0.75, speed: 0.0035 },
  { y: 190, rep: 1.5, op: 0.6, speed: 0.0022 },
  { y: 240, rep: 1.0, op: 0.5, speed: 0.0012 },
  { y: 300, rep: 0.7, op: 0.4, speed: -0.0008 }
];
cloudDefs.forEach((d, i) => {
  const t = tex.cloud.clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(d.rep, d.rep);
  t.offset.set(i * 0.37, i * 0.23);
  const m = new THREE.MeshBasicMaterial({
    map: t, transparent: true, opacity: d.op, depthWrite: false, fog: false,
    color: 0xffffff, side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(cloudGeo, m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = i * 0.6;
  mesh.position.y = d.y;
  mesh.renderOrder = -1;
  scene.add(mesh);
  cloudLayers.push({ mesh, t, speed: d.speed });
});

// Tyre smoke particle system.
const smoke = new SmokeSystem(scene, tex.smoke, isMobile ? 260 : 420);

// Cars: player (index 0) and three AI cars.
const startGrid = [
  { u: 0.020, lane: -2.3 },
  { u: 0.012, lane: -2.3 },
  { u: 0.012, lane: 2.3 },
  { u: 0.020, lane: 2.3 }
];
const carStates = [];
CAR_MODELS.forEach((model, i) => {
  const car = createCar(model, tex);
  scene.add(car.group);
  const grid = startGrid[i];
  const sp = track.pointAt(grid.u, grid.lane);
  const heading = Math.atan2(sp.tangent.x, sp.tangent.z);
  const st = {
    model, car, group: car.group,
    pos: sp.pos.clone(), heading, speed: 0, wheelSpin: 0,
    trackU: grid.u, lastIdx: -1, isPlayer: i === 0,
    ai: { speed: 39 - i * 1.6, offset: grid.lane, phase: Math.random() * 6.28 },
    lap: 0, prevU: grid.u, lapTime: 0, best: Infinity
  };
  st.group.position.copy(st.pos);
  st.group.rotation.y = heading;
  carStates.push(st);
});
const player = carStates[0];

// Post-processing: bloom for sun glints, lights and bright reflections.
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  isMobile ? 0.4 : 0.5, 0.55, 0.85
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const input = new Input();
const race = { started: false, go: false, countdown: 0, time: 0, goTime: 0 };
const MAX_SPEED = 62;
const ACCEL = 17;
const BRAKE_DECEL = 36;
const REVERSE_MAX = 11;
const STEER_RATE = 2.0;
let smokeTimer = 0;

const camLook = new THREE.Vector3();

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function fmt(t) {
  if (!isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + s.toFixed(3).padStart(6, '0');
}

function emitWheelSmoke(st, lx, lz, fwdX, fwdZ) {
  const ch = Math.cos(st.heading);
  const sh = Math.sin(st.heading);
  const wx = st.pos.x + lx * ch + lz * sh;
  const wz = st.pos.z - lx * sh + lz * ch;
  const back = -4 - Math.random() * 4;
  const side = (Math.random() - 0.5) * 3;
  smoke.emit(
    wx + (Math.random() - 0.5) * 0.4, 0.15 + Math.random() * 0.2, wz + (Math.random() - 0.5) * 0.4,
    fwdX * back + ch * side, 0.5 + Math.random() * 1.0, fwdZ * back - sh * side,
    0.7 + Math.random() * 0.5, 2.6 + Math.random() * 1.6, 0.9 + Math.random() * 0.7
  );
}

function updatePlayer(st, dt) {
  const throttle = input.throttle;
  const brake = input.brake;
  const hand = input.handbrake;

  st.speed += throttle * ACCEL * Math.max(0.15, 1 - st.speed / MAX_SPEED) * dt;
  if (brake > 0) {
    if (st.speed > 0.3) st.speed -= BRAKE_DECEL * brake * dt;
    else st.speed = Math.max(-REVERSE_MAX, st.speed - 9 * brake * dt);
  }
  // Rolling and air drag.
  const drag = (0.8 + 0.012 * st.speed * st.speed) * dt;
  if (Math.abs(st.speed) <= drag) st.speed = 0;
  else st.speed -= Math.sign(st.speed) * drag;
  if (hand) st.speed -= Math.sign(st.speed) * Math.min(Math.abs(st.speed), 6 * dt);

  const speedFactor = Math.min(1, Math.abs(st.speed) / MAX_SPEED);
  const steerAngle = input.steer;
  const turn = steerAngle * STEER_RATE * (0.35 + 0.65 * Math.min(1, Math.abs(st.speed) / 14)) * (1 - 0.62 * speedFactor) * (hand ? 1.3 : 1);
  if (Math.abs(st.speed) > 0.2) st.heading += turn * dt * Math.sign(st.speed);

  const fwdX = Math.sin(st.heading);
  const fwdZ = Math.cos(st.heading);
  st.pos.x += fwdX * st.speed * dt;
  st.pos.z += fwdZ * st.speed * dt;

  const near = track.nearest(st.pos, st.lastIdx);
  st.lastIdx = near.index;
  const lat = Math.abs(near.lateral);
  if (lat > track.halfWidth) {
    const slip = lat - track.halfWidth;
    st.speed *= 1 - Math.min(0.9, (0.6 + slip * 0.7) * dt);
  }
  const maxLat = track.halfWidth + 3.4;
  if (lat > maxLat) {
    const sgn = Math.sign(near.lateral);
    const fixed = near.sample.p.clone().addScaledVector(near.sample.side, sgn * maxLat);
    st.pos.x = fixed.x;
    st.pos.z = fixed.z;
    st.speed *= 0.55;
    const t = near.sample.t;
    let th = Math.atan2(t.x, t.z);
    if (st.speed < 0) th += Math.PI;
    st.heading += angleDiff(th, st.heading) * Math.min(1, 6 * dt);
  }

  // Lap timing: crossing the start line forward.
  const u = near.index / track.samples.length;
  if (st.prevU > 0.8 && u < 0.2 && st.lapTime > 8) {
    if (st.lapTime < st.best) st.best = st.lapTime;
    st.lap += 1;
    st.lapTime = 0;
  }
  st.prevU = u;
  st.trackU = u;

  // Place the car and add a small drift yaw for visuals.
  st.group.position.copy(st.pos);
  st.group.position.y = 0;
  const drift = steerAngle * 0.22 * speedFactor * (hand ? 1.7 : 1.0);
  st.group.rotation.y = st.heading + drift;

  st.wheelSpin += st.speed / 0.36 * dt;
  for (const w of st.car.wheels) {
    if (w.front) w.wheel.rotation.y = steerAngle * 0.42;
    w.spin.rotation.x = st.wheelSpin;
  }
  st.car.brakeMat.emissiveIntensity = brake > 0 ? 4.5 : 1.1;

  // Tyre smoke when drifting, braking hard or sliding fast.
  const drifting = (hand && Math.abs(st.speed) > 6) ||
    (brake > 0 && st.speed > 18) ||
    (Math.abs(steerAngle) > 0.7 && Math.abs(st.speed) > 40);
  smokeTimer -= dt;
  if (drifting && smokeTimer <= 0 && Math.abs(st.speed) > 5) {
    smokeTimer = 0.025;
    emitWheelSmoke(st, -0.85, -1.5, fwdX, fwdZ);
    emitWheelSmoke(st, 0.85, -1.5, fwdX, fwdZ);
  }
}

function updateAI(st, dt, elapsed) {
  const a = st.ai;
  const pace = a.speed * (0.92 + 0.08 * Math.sin(elapsed * 0.4 + a.phase));
  const prevU = st.trackU;
  st.trackU = ((st.trackU + (pace * dt) / track.length) % 1 + 1) % 1;
  if (prevU > 0.8 && st.trackU < 0.2) st.lap += 1;
  st.prevU = prevU;
  const lat = a.offset + Math.sin(elapsed * 0.5 + a.phase) * 1.1;
  const sp = track.pointAt(st.trackU, lat);
  st.pos.lerp(sp.pos, 1 - Math.exp(-12 * dt));
  const targetHeading = Math.atan2(sp.tangent.x, sp.tangent.z);
  st.heading += angleDiff(targetHeading, st.heading) * Math.min(1, 8 * dt);
  st.group.position.copy(st.pos);
  st.group.position.y = 0;
  st.group.rotation.y = st.heading;
  st.speed = pace;
  st.wheelSpin += pace / 0.36 * dt;
  for (const w of st.car.wheels) w.spin.rotation.x = st.wheelSpin;
  st.car.brakeMat.emissiveIntensity = 1.1;
}

function updateCamera(dt) {
  const fwd = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
  const desired = player.pos.clone().addScaledVector(fwd, -8.2);
  desired.y += 3.4;
  camera.position.lerp(desired, 1 - Math.exp(-5 * dt));
  const look = player.pos.clone().addScaledVector(fwd, 5);
  look.y += 1.3;
  camLook.lerp(look, 1 - Math.exp(-8 * dt));
  camera.lookAt(camLook);
  const targetFov = 62 + 12 * Math.min(1, Math.abs(player.speed) / MAX_SPEED);
  camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-3 * dt));
  camera.updateProjectionMatrix();

  // Keep the sun shadow frustum around the player.
  sun.position.set(player.pos.x + 60, 95, player.pos.z + 45);
  sun.target.position.copy(player.pos);
}

let hudTimer = 0;
function updateHud(dt) {
  hudTimer += dt;
  if (hudTimer < 0.08) return;
  hudTimer = 0;
  hudEls.speed.textContent = String(Math.round(Math.abs(player.speed) * 3.6));
  hudEls.time.textContent = fmt(player.lapTime);
  hudEls.best.textContent = isFinite(player.best) ? fmt(player.best) : '--:--.---';
  hudEls.lap.textContent = String(player.lap + 1);
  const standings = carStates.map((st) => ({ st, total: st.lap + st.trackU }));
  standings.sort((a, b) => b.total - a.total);
  const rank = standings.findIndex((e) => e.st === player) + 1;
  hudEls.pos.textContent = rank + '/' + carStates.length;
}

startBtn.addEventListener('click', () => {
  overlayEl.classList.add('hidden');
  race.started = true;
  race.countdown = 3.2;
  if (isMobile && document.documentElement.requestFullscreen) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
});

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  smoke.setScale(Math.max(500, h) * (isMobile ? 1.0 : 1.25));
}
window.addEventListener('resize', onResize);
onResize();

// Place the camera behind the player before the first frame.
{
  const fwd = new THREE.Vector3(Math.sin(player.heading), 0, Math.cos(player.heading));
  camera.position.copy(player.pos).addScaledVector(fwd, -8.2);
  camera.position.y += 3.4;
  camLook.copy(player.pos).addScaledVector(fwd, 5);
  camLook.y += 1.3;
  camera.lookAt(camLook);
}

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  if (race.started && !race.go) {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.go = true;
      race.goTime = 0;
    }
  } else if (race.go) {
    race.time += dt;
    race.goTime += dt;
    player.lapTime += dt;
  }

  if (race.started && !race.go) {
    countEl.style.display = 'block';
    countEl.textContent = String(Math.max(1, Math.ceil(race.countdown)));
  } else if (race.go && race.goTime < 1.0) {
    countEl.style.display = 'block';
    countEl.textContent = 'GO!';
  } else {
    countEl.style.display = 'none';
  }

  input.update(dt);

  if (race.go) {
    updatePlayer(player, dt);
    for (let i = 1; i < carStates.length; i++) updateAI(carStates[i], dt, elapsed);
  }

  smoke.update(dt);
  updateCamera(dt);
  sky.position.copy(camera.position);
  for (const c of cloudLayers) {
    c.t.offset.x += c.speed * dt;
    c.t.offset.y += c.speed * 0.4 * dt;
  }
  updateHud(dt);
  composer.render();
}

loadingEl.style.display = 'none';
animate();
