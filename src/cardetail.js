import * as THREE from 'three';
import { makeKit } from './carhelpers.js';
import { sideX, topY } from './carbody.js';

// Cambered rear wing airfoil: span along x, chord along z.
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

export function buildAero(aero, m) {
  const k = makeKit(aero);
  const add = k.add, box = k.box, tube = k.tube;

  // Front splitter with lip, canards and side blades.
  add(new THREE.BoxGeometry(1.90, 0.03, 0.46), m.carbon).position.set(0, 0.085, 2.27);
  const lip = add(new THREE.BoxGeometry(1.94, 0.05, 0.05), m.carbon);
  lip.position.set(0, 0.075, 2.505);
  for (const s of [1, -1]) {
    box(0.24, 0.018, 0.16, s * 0.84, 0.22, 2.29, m.carbon, 0, s * 0.20, s * 0.22);
    box(0.20, 0.016, 0.14, s * 0.88, 0.33, 2.25, m.carbon, 0, s * 0.22, s * 0.22);
    // Side skirt: vertical carbon blade and floor extension.
    box(0.05, 0.27, 1.95, s * 0.925, 0.235, -0.05, m.carbon);
    box(0.16, 0.025, 1.95, s * 0.955, 0.095, -0.05, m.carbon);
    box(0.045, 0.14, 0.30, s * 0.94, 0.20, -1.02, m.carbon, 0, 0, s * 0.12);
  }

  // Rear diffuser: ramp, six fins and top edge.
  box(1.42, 0.03, 0.50, 0, 0.255, -2.16, m.carbon, 0.42, 0, 0);
  for (const x of [-0.60, -0.36, -0.12, 0.12, 0.36, 0.60]) {
    box(0.025, 0.14, 0.46, x, 0.27, -2.17, m.carbon, 0.42, 0, 0);
  }
  box(1.46, 0.05, 0.06, 0, 0.36, -2.36, m.carbon);

  // Rear wing, endplates, swan-neck pylons and gurney flap.
  const wing = add(wingGeometry(1.90, 0.46, 0.08), m.carbon);
  wing.position.set(0, 1.34, -2.02);
  wing.rotation.x = 0.16;
  box(1.88, 0.06, 0.012, 0, 0.062, -0.235, m.carbon, 0.25, 0, 0, wing);
  for (const s of [1, -1]) {
    box(0.03, 0.36, 0.58, s * 0.96, 1.34, -2.02, m.carbon);
    box(0.05, 0.26, 0.14, s * 0.34, 0.92, -1.86, m.carbon);
    tube([s * 0.34, 0.94, -1.87], [s * 0.34, 1.35, -2.00], 0.032, m.carbon);
  }
}

export function buildDetails(lights, details, m) {
  const k = makeKit(details);
  const add = k.add, box = k.box, cyl = k.cyl, tube = k.tube;

  // Front grille, splitter frame and brake cooling ducts.
  box(0.62, 0.13, 0.05, 0, 0.345, 2.405, m.mesh);
  box(0.68, 0.025, 0.06, 0, 0.425, 2.408, m.carbon);
  const ductRing = new THREE.TorusGeometry(0.07, 0.012, 6, 16);
  for (const s of [1, -1]) {
    cyl(0.062, 0.062, 0.05, 16, s * 0.58, 0.345, 2.40, m.black, Math.PI / 2, 0, 0);
    const ring = add(ductRing, m.carbon);
    ring.position.set(s * 0.58, 0.345, 2.428);
  }

  // Rear grille, engine cover louvres and bonnet vents.
  box(0.95, 0.14, 0.05, 0, 0.45, -2.352, m.mesh);
  for (let i = 0; i < 5; i++) {
    const z = -1.04 - i * 0.075;
    box(0.46, 0.018, 0.036, 0, topY(z, 0.23) + 0.006, z, m.mesh);
  }
  for (const s of [1, -1]) {
    for (const z of [1.56, 1.68]) {
      box(0.26, 0.018, 0.055, s * 0.34, topY(z, 0.34) + 0.006, z, m.mesh, 0.2, 0, 0);
    }
  }

  // Roof air scoop.
  const roofY = topY(-0.30, 0);
  box(0.30, 0.09, 0.48, 0, roofY + 0.04, -0.32, m.carbon);
  box(0.22, 0.052, 0.03, 0, roofY + 0.042, -0.085, m.black);

  // Exhaust outlets.
  for (const s of [1, -1]) {
    cyl(0.052, 0.052, 0.16, 16, s * 0.20, 0.325, -2.40, m.chrome, Math.PI / 2, 0, 0);
    cyl(0.044, 0.044, 0.02, 14, s * 0.20, 0.325, -2.474, m.black, Math.PI / 2, 0, 0);
  }

  // Mirrors: carbon stalk, painted housing, mirror glass.
  for (const s of [1, -1]) {
    tube([s * 0.87, 0.86, 0.56], [s * 1.00, 0.885, 0.48], 0.016, m.carbon);
    box(0.11, 0.080, 0.17, s * 1.045, 0.895, 0.455, m.paint);
    box(0.115, 0.014, 0.175, s * 1.05, 0.938, 0.455, m.carbon);
    box(0.008, 0.056, 0.125, s * 0.988, 0.895, 0.475, m.chrome);
  }

  // Windscreen wiper and roof edge seals.
  const wz = 0.72;
  box(0.44, 0.016, 0.022, -0.16, topY(wz, 0.16) + 0.022, wz, m.black, 0.41, 0, 0);
  tube([-0.52, topY(0.78, 0.50) + 0.035, 0.78], [-0.12, topY(wz, 0.14) + 0.022, wz], 0.010, m.black);
  tube([-0.432, 1.165, 0.18], [0.432, 1.165, 0.18], 0.013, m.black);
  tube([-0.448, 1.145, -0.42], [0.448, 1.145, -0.42], 0.013, m.black);

  // Door handles, fuel filler caps and red tow hooks.
  for (const s of [1, -1]) {
    box(0.016, 0.034, 0.16, s * (sideX(-0.36, 0.58) + 0.008), 0.58, -0.36, m.black);
    const fx = sideX(-0.86, 0.70) + 0.006;
    cyl(0.058, 0.058, 0.014, 18, s * fx, 0.70, -0.86, m.chrome, 0, 0, Math.PI / 2);
    cyl(0.044, 0.044, 0.018, 16, s * (fx + 0.002), 0.70, -0.86, m.black, 0, 0, Math.PI / 2);
  }
  box(0.04, 0.04, 0.12, 0.42, 0.255, 2.43, m.red);
  box(0.04, 0.04, 0.10, -0.40, 0.345, -2.39, m.red);

  // Headlight clusters with LED bars under clear covers.
  for (const s of [1, -1]) {
    const g = new THREE.Group();
    g.position.set(s * 0.58, 0.612, 2.16);
    g.rotation.set(0.34, s * 0.12, -s * 0.22);
    g.name = 'headlight';
    lights.add(g);
    box(0.30, 0.075, 0.26, 0, 0, 0, m.black, 0, 0, 0, g);
    box(0.075, 0.03, 0.05, -0.085, 0.038, 0.05, m.head, 0, 0, 0, g);
    box(0.075, 0.03, 0.05, 0.085, 0.038, 0.05, m.head, 0, 0, 0, g);
    box(0.21, 0.016, 0.022, 0, 0.038, -0.065, m.head, 0, 0, 0, g);
    box(0.285, 0.014, 0.24, 0, 0.05, 0, m.lens, 0, 0, 0, g);
  }

  // Tail lights: two clusters, centre bar and rain light.
  for (const s of [1, -1]) {
    box(0.46, 0.10, 0.05, s * 0.42, 0.60, -2.345, m.black);
    box(0.42, 0.045, 0.02, s * 0.42, 0.615, -2.376, m.brake);
    box(0.30, 0.018, 0.02, s * 0.42, 0.566, -2.372, m.brake);
  }
  box(0.16, 0.032, 0.02, 0, 0.60, -2.372, m.brake);
  box(0.07, 0.06, 0.02, 0, 0.345, -2.395, m.brake);
}
