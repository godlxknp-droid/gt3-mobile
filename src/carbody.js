import * as THREE from 'three';

// Body sections from rear to front: z, half width, roof half width, bottom y, top y.
const SECTIONS = [
  [-2.34, 0.80, 0.62, 0.30, 0.74],
  [-2.26, 0.90, 0.70, 0.22, 0.84],
  [-2.00, 0.94, 0.72, 0.17, 0.88],
  [-1.70, 0.94, 0.74, 0.15, 0.89],
  [-1.48, 0.94, 0.74, 0.15, 0.86],
  [-1.15, 0.93, 0.73, 0.15, 0.88],
  [-0.92, 0.90, 0.62, 0.15, 1.00],
  [-0.62, 0.90, 0.58, 0.15, 1.11],
  [-0.25, 0.90, 0.56, 0.15, 1.16],
  [0.12, 0.90, 0.56, 0.15, 1.15],
  [0.42, 0.90, 0.58, 0.15, 1.04],
  [0.78, 0.91, 0.66, 0.15, 0.90],
  [1.08, 0.93, 0.72, 0.15, 0.83],
  [1.48, 0.94, 0.73, 0.15, 0.80],
  [1.80, 0.92, 0.72, 0.16, 0.77],
  [2.10, 0.88, 0.68, 0.20, 0.70],
  [2.30, 0.82, 0.62, 0.24, 0.60],
  [2.40, 0.70, 0.52, 0.28, 0.50]
];

const RING = 16;

// One closed cross-section ring of 16 points for a body section.
function ring(sec) {
  const w = sec[1], wr = sec[2], yb = sec[3], yt = sec[4];
  const h = yt - yb;
  const right = [
    [0.72 * w, yb],
    [0.97 * w, yb + 0.20 * h],
    [w, yb + 0.55 * h],
    [0.97 * w, yb + 0.82 * h],
    [wr * 1.08, yb + 0.93 * h],
    [wr * 0.80, yt - 0.02],
    [wr * 0.36, yt]
  ];
  const pts = [[0, yb]];
  for (let i = 0; i < right.length; i++) pts.push(right[i]);
  pts.push([0, yt + 0.01]);
  for (let i = right.length - 1; i >= 0; i--) pts.push([-right[i][0], right[i][1]]);
  return pts;
}

// Loft the rings into one smooth shell mesh.
function loftGeometry() {
  const S = SECTIONS.length;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < S; i++) {
    const pts = ring(SECTIONS[i]);
    for (let j = 0; j < RING; j++) {
      pos.push(pts[j][0], pts[j][1], SECTIONS[i][0]);
      uv.push(j / RING, (SECTIONS[i][0] + 2.4) / 4.8);
    }
  }
  for (let i = 0; i < S - 1; i++) {
    for (let j = 0; j < RING; j++) {
      const a = i * RING + j;
      const b = i * RING + (j + 1) % RING;
      const c = (i + 1) * RING + j;
      const d = (i + 1) * RING + (j + 1) % RING;
      idx.push(a, b, c, b, d, c);
    }
  }
  const cap = (i, front) => {
    const pts = ring(SECTIONS[i]);
    let cx = 0, cy = 0;
    for (let j = 0; j < RING; j++) { cx += pts[j][0]; cy += pts[j][1]; }
    cx /= RING; cy /= RING;
    const ci = pos.length / 3;
    pos.push(cx, cy, SECTIONS[i][0]);
    uv.push(0.5, 0.5);
    const base = i * RING;
    for (let j = 0; j < RING; j++) {
      const j2 = (j + 1) % RING;
      if (front) idx.push(ci, base + j, base + j2);
      else idx.push(ci, base + j2, base + j);
    }
  };
  cap(0, false);
  cap(S - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// One flat quad from four corner points.
function quadMesh(pts, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

// Curved rear wing airfoil, span along x, chord along z.
function wingGeometry(span, chord, thick) {
  const s = new THREE.Shape();
  const n = 14;
  const up = [], lo = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = chord * (0.5 - t);
    const yt = thick * (Math.sin(Math.PI * Math.pow(t, 0.65)) * (1 - 0.35 * t) + 0.08);
    up.push([x, yt]);
    lo.push([x, -yt * 0.45 + 0.02 * thick]);
  }
  s.moveTo(up[0][0], up[0][1]);
  for (let i = 1; i <= n; i++) s.lineTo(up[i][0], up[i][1]);
  for (let i = n; i >= 0; i--) s.lineTo(lo[i][0], lo[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: span, bevelEnabled: false, steps: 1, curveSegments: 4 });
  g.translate(0, 0, -span / 2);
  g.rotateY(Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

export function buildShell(group, m) {
  const add = (geo, mat, cast = true) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = cast;
    group.add(mesh);
    return mesh;
  };
  const box = (w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0) => {
    const mesh = add(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    return mesh;
  };
  const cyl = (r, h, seg, x, y, z, mat, rx = 0, ry = 0, rz = 0) => {
    const mesh = add(new THREE.CylinderGeometry(r, r, h, seg), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    return mesh;
  };

  // Smooth painted body shell.
  add(loftGeometry(), m.paint);

  // Glass: windscreen in two panels, rear window, side windows.
  group.add(quadMesh([[0.60, 0.895, 0.78], [-0.60, 0.895, 0.78], [-0.50, 1.03, 0.48], [0.50, 1.03, 0.48]], m.glass));
  group.add(quadMesh([[0.50, 1.03, 0.48], [-0.50, 1.03, 0.48], [-0.42, 1.17, 0.18], [0.42, 1.17, 0.18]], m.glass));
  group.add(quadMesh([[0.52, 1.025, -0.88], [-0.52, 1.025, -0.88], [-0.42, 1.175, -0.30], [0.42, 1.175, -0.30]], m.glass));
  for (const s of [1, -1]) {
    group.add(quadMesh([
      [s * 0.878, 0.90, 0.36], [s * 0.878, 0.945, -0.62],
      [s * 0.612, 1.05, -0.60], [s * 0.635, 1.02, 0.30]
    ], m.glass));
  }

  // Front: splitter, canards, grille, headlights on the front fenders.
  box(1.90, 0.03, 0.46, 0, 0.10, 2.20, m.carbon);
  for (const s of [1, -1]) {
    box(0.26, 0.02, 0.15, s * 0.88, 0.25, 2.16, m.carbon, 0.10, 0, s * 0.14);
    box(0.06, 0.20, 0.34, s * 0.90, 0.16, 2.05, m.carbon, 0, 0, s * 0.10);
    box(0.26, 0.07, 0.20, s * 0.70, 0.705, 2.05, m.head, 0.45, s * 0.20, 0);
  }
  box(0.95, 0.17, 0.06, 0, 0.36, 2.385, m.black);
  box(1.20, 0.06, 0.04, 0, 0.20, 2.42, m.carbon);

  // Rear: tail light bars, grille, exhausts, diffuser fins.
  box(0.44, 0.055, 0.03, 0.44, 0.685, -2.352, m.brake);
  box(0.44, 0.055, 0.03, -0.44, 0.685, -2.352, m.brake);
  box(0.34, 0.025, 0.025, 0, 0.685, -2.352, m.brake);
  box(1.05, 0.16, 0.04, 0, 0.44, -2.352, m.black);
  box(1.10, 0.14, 0.05, 0, 0.31, -2.36, m.carbon);
  for (const s of [1, -1]) {
    cyl(0.055, 0.16, 14, s * 0.22, 0.28, -2.38, m.chrome, Math.PI / 2, 0, 0);
  }
  for (let i = -2; i <= 2; i++) {
    box(0.03, 0.15, 0.42, i * 0.24, 0.19, -2.24, m.carbon, 0.35, 0, 0);
  }

  // Big rear wing with endplates and swan-neck pylons.
  const wing = add(wingGeometry(1.92, 0.46, 0.075), m.carbon);
  wing.position.set(0, 1.33, -2.10);
  wing.rotation.x = -0.14;
  for (const s of [1, -1]) {
    box(0.03, 0.36, 0.58, s * 0.96, 1.33, -2.10, m.carbon, -0.10, 0, 0);
    box(0.04, 0.48, 0.16, s * 0.34, 1.08, -2.05, m.carbon, 0.22, 0, 0);
  }

  // Roof air scoop.
  box(0.30, 0.10, 0.46, 0, 1.205, -0.16, m.carbon);
  box(0.22, 0.07, 0.04, 0, 1.205, 0.075, m.black);

  // Mirrors, bonnet vents, side skirts.
  for (const s of [1, -1]) {
    box(0.14, 0.025, 0.05, s * 0.95, 0.955, 0.52, m.carbon);
    box(0.09, 0.075, 0.15, s * 1.02, 0.97, 0.52, m.paint);
    box(0.30, 0.02, 0.36, s * 0.34, 0.795, 1.52, m.black, -0.12, 0, 0);
    box(0.05, 0.09, 1.85, s * 0.90, 0.125, 0, m.carbon);
  }

  // Carbon fender flares over the four wheels.
  const flareGeo = new THREE.TorusGeometry(0.435, 0.045, 8, 20, Math.PI);
  flareGeo.rotateY(Math.PI / 2);
  for (const z of [1.48, -1.48]) {
    for (const s of [1, -1]) {
      const f = add(flareGeo, m.carbon);
      f.position.set(s * 0.925, 0.36, z);
    }
  }

  // Race number roundels on both doors.
  if (m.decal) {
    const dg = new THREE.PlaneGeometry(0.46, 0.46);
    for (const s of [1, -1]) {
      const d = new THREE.Mesh(dg, m.decal);
      d.position.set(s * 0.906, 0.60, 0.10);
      d.rotation.y = s * Math.PI / 2;
      d.renderOrder = 2;
      group.add(d);
    }
  }
}
