import * as THREE from 'three';
import { makeKit } from './carhelpers.js';

// Car points to +z. Front axle z = +1.48, rear axle z = -1.48.
// Section: [z, half width, roof half width, bottom y, top y].
const SECTIONS = [
  [-2.34, 0.84, 0.60, 0.30, 0.68],
  [-2.30, 0.93, 0.67, 0.24, 0.78],
  [-2.16, 0.98, 0.71, 0.19, 0.85],
  [-1.94, 1.00, 0.73, 0.17, 0.88],
  [-1.70, 1.00, 0.74, 0.15, 0.89],
  [-1.48, 1.00, 0.74, 0.15, 0.87],
  [-1.24, 0.99, 0.73, 0.15, 0.88],
  [-0.96, 0.94, 0.66, 0.15, 0.98],
  [-0.72, 0.93, 0.60, 0.15, 1.09],
  [-0.42, 0.93, 0.56, 0.15, 1.15],
  [-0.12, 0.93, 0.54, 0.15, 1.18],
  [0.18, 0.93, 0.54, 0.15, 1.17],
  [0.48, 0.93, 0.57, 0.15, 1.05],
  [0.80, 0.94, 0.66, 0.15, 0.91],
  [1.10, 0.98, 0.72, 0.15, 0.84],
  [1.48, 1.00, 0.74, 0.15, 0.80],
  [1.80, 0.98, 0.72, 0.16, 0.76],
  [2.08, 0.94, 0.68, 0.20, 0.68],
  [2.28, 0.86, 0.62, 0.24, 0.58],
  [2.40, 0.74, 0.54, 0.28, 0.46]
];

const RING = 16;
const CABIN_Z0 = -0.96;
const CABIN_Z1 = 0.80;

function sectionAt(z) {
  let i = 0;
  while (i < SECTIONS.length - 2 && SECTIONS[i + 1][0] < z) i++;
  const a = SECTIONS[i];
  const b = SECTIONS[i + 1];
  const t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
  return [z, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t, a[4] + (b[4] - a[4]) * t];
}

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

// Half width of the body side at height y for station z.
export function sideX(z, y) {
  const r = ring(sectionAt(z));
  for (let j = 1; j < 7; j++) {
    const p = r[j], q = r[j + 1];
    const lo = Math.min(p[1], q[1]), hi = Math.max(p[1], q[1]);
    if (y >= lo && y <= hi) {
      const t = q[1] === p[1] ? 0 : (y - p[1]) / (q[1] - p[1]);
      return p[0] + (q[0] - p[0]) * t;
    }
  }
  return r[7][0];
}

// Height of the top surface at |x| for station z.
export function topY(z, x) {
  const ax = Math.abs(x);
  const r = ring(sectionAt(z));
  for (let j = 1; j < 7; j++) {
    const p = r[j], q = r[j + 1];
    const lo = Math.min(p[0], q[0]), hi = Math.max(p[0], q[0]);
    if (ax >= lo && ax <= hi) {
      const t = q[0] === p[0] ? 0 : (ax - p[0]) / (q[0] - p[0]);
      return p[1] + (q[1] - p[1]) * t;
    }
  }
  return r[8][1];
}

// Smooth loft through the sections. jFrom..jTo selects ring points.
function makeLoft(stations, jFrom, jTo) {
  const pos = [], uv = [], idx = [];
  const m = jTo - jFrom + 1;
  for (let i = 0; i < stations.length; i++) {
    const pts = ring(stations[i]);
    for (let k = 0; k < m; k++) {
      const p = pts[jFrom + k];
      pos.push(p[0], p[1], stations[i][0]);
      uv.push((jFrom + k) / RING, (stations[i][0] + 2.4) / 4.8);
    }
  }
  for (let i = 0; i < stations.length - 1; i++) {
    for (let k = 0; k < m - 1; k++) {
      const a = i * m + k, b = a + 1, c = a + m, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Closed body shell. The top band under the glass canopy is open so the
// cockpit can be seen through the windows.
function shellGeometry() {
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
    const open = SECTIONS[i][0] >= CABIN_Z0 && SECTIONS[i + 1][0] <= CABIN_Z1;
    for (let j = 0; j < RING; j++) {
      if (open && j >= 4 && j <= 11) continue;
      const a = i * RING + j;
      const b = i * RING + ((j + 1) % RING);
      const c = (i + 1) * RING + j;
      const d = (i + 1) * RING + ((j + 1) % RING);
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

function lift(g, dx, dy) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setX(i, x + Math.sign(x) * dx);
    p.setY(i, p.getY(i) + dy);
  }
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// Thin curved panel that sits on the body side (number panels, seams).
function sidePanel(parent, z0, z1, y0, y1, mat, off, s) {
  const nu = 8, nv = 6;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) {
    const z = z0 + (z1 - z0) * (i / nu);
    for (let j = 0; j <= nv; j++) {
      const y = y0 + (y1 - y0) * (j / nv);
      pos.push(s * (sideX(z, y) + off), y, z);
      uv.push(s > 0 ? 1 - i / nu : i / nu, j / nv);
    }
  }
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const b = a + 1;
      const c = a + nv + 1;
      const d = c + 1;
      if (s > 0) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}

export function buildShell(body, glass, m) {
  const k = makeKit(body);
  const add = k.add;

  // Painted shell.
  const shell = new THREE.Mesh(shellGeometry(), m.paint);
  shell.castShadow = true;
  shell.name = 'shell';
  body.add(shell);

  // Glass canopy: windscreen, side windows and rear window.
  const canopy = new THREE.Mesh(makeLoft(SECTIONS.slice(7, 14), 4, 12), m.glass);
  canopy.name = 'canopy';
  canopy.renderOrder = 1;
  glass.add(canopy);

  // Painted roof panel over the canopy.
  const roof = new THREE.Mesh(lift(makeLoft(SECTIONS.slice(9, 12), 5, 11), 0.004, 0.008), m.paint);
  roof.castShadow = true;
  roof.name = 'roof';
  body.add(roof);

  // Carbon wheel arch lips.
  const archGeo = new THREE.TorusGeometry(0.41, 0.052, 6, 20, Math.PI);
  archGeo.rotateY(Math.PI / 2);
  for (const z of [1.48, -1.48]) {
    for (const s of [1, -1]) {
      const a = add(archGeo, m.carbon);
      a.position.set(s * 0.995, 0.36, z);
    }
  }

  // Race number panels and door shut lines on both sides.
  for (const s of [1, -1]) {
    const num = sidePanel(body, -0.42, 0.42, 0.40, 0.86, m.decal, 0.007, s);
    num.renderOrder = 2;
    sidePanel(body, 0.47, 0.50, 0.24, 0.90, m.seam, 0.004, s);
    sidePanel(body, -0.52, -0.49, 0.24, 0.90, m.seam, 0.004, s);
  }
}
