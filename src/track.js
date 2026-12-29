import * as THREE from 'three';

export const TRACK_HALF_WIDTH = 7;

// Fictional circuit "Apex Valley Ring": a closed loop of about 1.2 km.
const TRACK_POINTS = [
  [0, -160], [90, -150], [150, -100], [160, -20], [120, 40], [60, 55], [40, 100], [70, 150],
  [40, 200], [-30, 210], [-90, 170], [-100, 110], [-150, 90], [-190, 30], [-180, -50], [-130, -110], [-70, -140]
];

export function buildTrack(tex, scene) {
  const pts = TRACK_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
  const length = curve.getLength();
  const N = 700;
  const half = TRACK_HALF_WIDTH;
  const samples = [];
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).normalize();
    samples.push({ u, p, t, side: new THREE.Vector3(-t.z, 0, t.x) });
  }

  // Grass ground under everything.
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(3600, 3600),
    new THREE.MeshStandardMaterial({ color: 0x356b30, roughness: 1.0, metalness: 0.0 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.04;
  grass.receiveShadow = true;
  scene.add(grass);

  // Road ribbon with tiled asphalt albedo + normal map.
  const pos = [];
  const uv = [];
  const idx = [];
  let dist = 0;
  for (let i = 0; i <= N; i++) {
    const s = samples[i % N];
    if (i > 0) dist += s.p.distanceTo(samples[(i - 1 + N) % N].p);
    const l = s.p.clone().addScaledVector(s.side, half);
    const r = s.p.clone().addScaledVector(s.side, -half);
    pos.push(l.x, 0, l.z, r.x, 0, r.z);
    uv.push(dist / 9, 0, dist / 9, 2.2);
  }
  for (let i = 0; i < N; i++) {
    const a = 2 * i, b = 2 * i + 1, c = 2 * i + 2, d = 2 * i + 3;
    idx.push(a, c, b, b, c, d);
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  roadGeo.setIndex(idx);
  roadGeo.computeVertexNormals();
  const road = new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({
    map: tex.asphaltMap,
    normalMap: tex.asphaltNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.85,
    metalness: 0.05
  }));
  road.receiveShadow = true;
  scene.add(road);

  const dummy = new THREE.Object3D();
  const yaw = (t) => Math.atan2(t.x, t.z);
  const sampleAt = (d) => samples[Math.floor((d / length) * N) % N];

  // Kerbs: GPU instanced boxes, red and white.
  const kerbStep = 2.4;
  const kerbPerSide = Math.floor(length / kerbStep);
  const kerbs = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.0, 0.14, 2.2),
    new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.0 }),
    kerbPerSide * 2
  );
  const cWhite = new THREE.Color(0xf2f2f2);
  const cRed = new THREE.Color(0xd62828);
  let ki = 0;
  for (let i = 0; i < kerbPerSide; i++) {
    const s = sampleAt(i * kerbStep);
    for (const sign of [1, -1]) {
      dummy.position.copy(s.p).addScaledVector(s.side, sign * (half + 0.45));
      dummy.position.y = 0.07;
      dummy.rotation.set(0, yaw(s.t), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      kerbs.setMatrixAt(ki, dummy.matrix);
      kerbs.setColorAt(ki, i % 2 ? cRed : cWhite);
      ki++;
    }
  }
  kerbs.receiveShadow = true;
  kerbs.instanceMatrix.needsUpdate = true;
  if (kerbs.instanceColor) kerbs.instanceColor.needsUpdate = true;
  scene.add(kerbs);

  // Barriers: GPU instanced, white and blue.
  const barStep = 4.1;
  const barPerSide = Math.floor(length / barStep);
  const bars = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.42, 1.05, 4.15),
    new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.1 }),
    barPerSide * 2
  );
  const bA = new THREE.Color(0xe8ecf0);
  const bB = new THREE.Color(0x1d57b8);
  let bi = 0;
  for (let i = 0; i < barPerSide; i++) {
    const s = sampleAt(i * barStep);
    for (const sign of [1, -1]) {
      dummy.position.copy(s.p).addScaledVector(s.side, sign * (half + 4.2));
      dummy.position.y = 0.52;
      dummy.rotation.set(0, yaw(s.t), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bars.setMatrixAt(bi, dummy.matrix);
      bars.setColorAt(bi, Math.floor(i / 3) % 2 ? bA : bB);
      bi++;
    }
  }
  bars.castShadow = true;
  bars.receiveShadow = true;
  bars.instanceMatrix.needsUpdate = true;
  if (bars.instanceColor) bars.instanceColor.needsUpdate = true;
  scene.add(bars);

  // Start / finish line.
  const s0 = samples[0];
  const startLine = new THREE.Group();
  startLine.position.copy(s0.p);
  startLine.position.y = 0.012;
  startLine.rotation.y = yaw(s0.t);
  const sl = new THREE.Mesh(
    new THREE.PlaneGeometry(half * 2, 2.4),
    new THREE.MeshStandardMaterial({ map: tex.checker, roughness: 0.7, metalness: 0 })
  );
  sl.rotation.x = -Math.PI / 2;
  sl.receiveShadow = true;
  startLine.add(sl);
  scene.add(startLine);

  const nearest = (p, hint = -1) => {
    let best = -1;
    let bestD = Infinity;
    const scan = (i) => {
      const s = samples[i];
      const dx = p.x - s.p.x, dz = p.z - s.p.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    };
    if (hint >= 0) {
      for (let k = -14; k <= 14; k++) scan(((hint + k) % N + N) % N);
      if (bestD > 3600) {
        bestD = Infinity; best = -1;
        for (let i = 0; i < N; i++) scan(i);
      }
    } else {
      for (let i = 0; i < N; i++) scan(i);
    }
    const s = samples[best];
    const dx = p.x - s.p.x, dz = p.z - s.p.z;
    return { index: best, lateral: dx * s.side.x + dz * s.side.z, sample: s };
  };

  const pointAt = (u, lateral = 0) => {
    const f = (((u % 1) + 1) % 1) * N;
    const s = samples[Math.floor(f) % N];
    return {
      pos: s.p.clone().addScaledVector(s.side, lateral),
      tangent: s.t.clone(),
      side: s.side.clone()
    };
  };

  return { curve, samples, length, halfWidth: half, nearest, pointAt };
}
