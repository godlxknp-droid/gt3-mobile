import * as THREE from 'three';
import { makeKit } from './carhelpers.js';

// Cockpit and roll cage. Driver sits on the left (x = -0.33).
export function buildCockpit(interior, cage, m) {
  const k = makeKit(interior);
  const add = k.add, box = k.box, cyl = k.cyl, tube = k.tube;

  // Floor, rear bulkhead, dashboard and centre console.
  box(1.50, 0.04, 1.70, 0, 0.30, -0.10, m.interior);
  box(1.45, 0.75, 0.04, 0, 0.66, -0.90, m.interior);
  box(1.55, 0.22, 0.34, 0, 0.78, 0.60, m.interior, -0.12, 0, 0);
  box(1.52, 0.05, 0.10, 0, 0.90, 0.44, m.carbon);
  box(0.26, 0.10, 0.012, -0.33, 0.875, 0.452, m.screen, 0.1, 0, 0);
  box(0.22, 0.30, 1.05, 0.06, 0.47, 0.00, m.carbon);
  box(0.16, 0.04, 0.30, 0.06, 0.64, 0.22, m.black);

  // Bucket seat with bolsters and head restraint.
  box(0.46, 0.09, 0.46, -0.33, 0.38, -0.18, m.seat);
  box(0.46, 0.62, 0.09, -0.33, 0.68, -0.44, m.seat, -0.12, 0, 0);
  box(0.24, 0.16, 0.09, -0.33, 1.00, -0.48, m.seat, -0.12, 0, 0);
  box(0.06, 0.52, 0.40, -0.55, 0.58, -0.24, m.seat, -0.12, 0, 0);
  box(0.06, 0.52, 0.40, -0.11, 0.58, -0.24, m.seat, -0.12, 0, 0);

  // Four point harness.
  box(0.055, 0.78, 0.016, -0.43, 0.70, -0.375, m.red, -0.12, 0, 0.10);
  box(0.055, 0.78, 0.016, -0.23, 0.70, -0.375, m.red, -0.12, 0, -0.10);
  box(0.40, 0.05, 0.02, -0.33, 0.435, -0.26, m.red, 0.3, 0, 0);

  // Steering wheel with spokes, buttons and display.
  const sw = new THREE.Group();
  sw.position.set(-0.33, 0.80, 0.24);
  sw.rotation.x = 0.35;
  sw.name = 'steeringWheel';
  interior.add(sw);
  add(new THREE.TorusGeometry(0.155, 0.022, 8, 24), m.interior, sw);
  cyl(0.055, 0.055, 0.05, 12, 0, 0, 0, m.carbon, Math.PI / 2, 0, 0, sw);
  box(0.20, 0.035, 0.02, 0.11, 0, 0, m.carbon, 0, 0, 0, sw);
  box(0.20, 0.035, 0.02, -0.11, 0, 0, m.carbon, 0, 0, 0, sw);
  box(0.035, 0.12, 0.02, 0, -0.10, 0, m.carbon, 0, 0, 0, sw);
  box(0.09, 0.045, 0.014, 0, 0.055, 0.012, m.screen, 0, 0, 0, sw);
  cyl(0.014, 0.014, 0.02, 10, 0.085, 0.03, 0.022, m.red, Math.PI / 2, 0, 0, sw);
  cyl(0.014, 0.014, 0.02, 10, 0.145, 0.03, 0.022, m.black, Math.PI / 2, 0, 0, sw);
  cyl(0.014, 0.014, 0.02, 10, -0.085, 0.03, 0.022, m.screen, Math.PI / 2, 0, 0, sw);
  tube([-0.33, 0.76, 0.13], [-0.33, 0.80, 0.24], 0.030, m.interior);

  // Pedal box with three aluminium pedals.
  for (const x of [-0.47, -0.38, -0.29]) {
    box(0.06, 0.15, 0.02, x, 0.42, 0.50, m.cage, -0.3, 0, 0);
  }
  box(0.28, 0.02, 0.12, -0.38, 0.335, 0.53, m.interior);
  tube([-0.38, 0.38, 0.51], [-0.38, 0.48, 0.42], 0.014, m.cage);

  // Roll cage.
  const ck = makeKit(cage);
  const t = ck.tube;
  // Main hoop behind the seat with a diagonal.
  t([-0.66, 0.32, -0.62], [-0.58, 1.05, -0.56], 0.022, m.cage);
  t([0.66, 0.32, -0.62], [0.58, 1.05, -0.56], 0.022, m.cage);
  t([-0.58, 1.05, -0.56], [0.58, 1.05, -0.56], 0.022, m.cage);
  t([-0.58, 1.05, -0.57], [0.58, 0.40, -0.59], 0.020, m.cage);
  // Rear stays to the engine deck.
  t([-0.58, 1.05, -0.56], [-0.44, 0.84, -1.20], 0.020, m.cage);
  t([0.58, 1.05, -0.56], [0.44, 0.84, -1.20], 0.020, m.cage);
  // Front hoop and roof rails.
  t([-0.68, 0.34, 0.52], [-0.44, 1.06, 0.32], 0.020, m.cage);
  t([0.68, 0.34, 0.52], [0.44, 1.06, 0.32], 0.020, m.cage);
  t([-0.44, 1.06, 0.32], [0.44, 1.06, 0.32], 0.020, m.cage);
  t([-0.58, 1.05, -0.56], [-0.44, 1.06, 0.32], 0.020, m.cage);
  t([0.58, 1.05, -0.56], [0.44, 1.06, 0.32], 0.020, m.cage);
  // Door bars on both sides.
  t([-0.68, 0.36, 0.40], [-0.64, 1.00, -0.52], 0.018, m.cage);
  t([-0.66, 0.40, -0.52], [-0.66, 1.00, 0.38], 0.018, m.cage);
  t([0.68, 0.36, 0.40], [0.64, 1.00, -0.52], 0.018, m.cage);
  t([0.66, 0.40, -0.52], [0.66, 1.00, 0.38], 0.018, m.cage);
}
