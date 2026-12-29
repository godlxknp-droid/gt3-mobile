import * as THREE from 'three';
import { makeKit } from './carhelpers.js';

// One wheel. side = +1 for the right of the car, -1 for the left.
// wheel: steering pivot. spin: rolling pivot, a child of wheel.
// The brake caliper does not spin. It sits on the upright (flip).
export function makeWheel(m, side) {
  const wheel = new THREE.Group();
  const flip = new THREE.Group();
  flip.scale.x = side;
  wheel.add(flip);
  const spin = new THREE.Group();
  spin.name = 'spin';
  flip.add(spin);
  const k = makeKit(flip);
  const add = k.add, box = k.box, cyl = k.cyl;

  // Racing slick: rounded shoulder and flat tread.
  const prof = [
    [0.240, -0.170], [0.292, -0.176], [0.330, -0.160], [0.350, -0.128],
    [0.360, -0.082], [0.360, 0.082], [0.350, 0.128], [0.330, 0.160],
    [0.292, 0.176], [0.240, 0.170]
  ];
  const tyreGeo = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 36);
  tyreGeo.rotateZ(Math.PI / 2);
  const tyre = add(tyreGeo, m.tyre, spin);
  tyre.name = 'tyre';

  // Sidewall marking ring.
  const markGeo = new THREE.TorusGeometry(0.285, 0.010, 6, 36, Math.PI * 2);
  markGeo.rotateY(Math.PI / 2);
  for (const x of [0.171, -0.171]) {
    const mk = add(markGeo, m.mark, spin);
    mk.position.x = x;
  }

  // Rim barrel, lips and hub.
  const barrelGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.30, 24, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  add(barrelGeo, m.rim, spin);
  const lipGeo = new THREE.TorusGeometry(0.238, 0.016, 6, 28, Math.PI * 2);
  lipGeo.rotateY(Math.PI / 2);
  for (const x of [0.155, -0.155]) {
    const lip = add(lipGeo, m.rim, spin);
    lip.position.x = x;
  }
  cyl(0.065, 0.065, 0.12, 16, 0.07, 0, 0, m.rim, 0, 0, Math.PI / 2, spin);

  // Centre lock nut and washer.
  cyl(0.042, 0.042, 0.055, 6, 0.135, 0, 0, m.nut, 0, 0, Math.PI / 2, spin);
  cyl(0.060, 0.060, 0.02, 18, 0.112, 0, 0, m.disc, 0, 0, Math.PI / 2, spin);

  // Ventilated brake disc and hat.
  cyl(0.185, 0.185, 0.026, 28, 0.02, 0, 0, m.disc, 0, 0, Math.PI / 2, spin);
  cyl(0.085, 0.085, 0.05, 16, 0.045, 0, 0, m.chrome, 0, 0, Math.PI / 2, spin);

  // Ten spokes.
  const spokeGeo = new THREE.BoxGeometry(0.036, 0.175, 0.034);
  for (let i = 0; i < 10; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.x = (i / 10) * Math.PI * 2;
    const sp = new THREE.Mesh(spokeGeo, m.rim);
    sp.position.set(0.105, 0.135, 0);
    sp.castShadow = true;
    pivot.add(sp);
    spin.add(pivot);
  }

  // Brake caliper: does not spin.
  const cal = box(0.075, 0.185, 0.115, 0.02, 0.10, -0.11, m.caliper, -0.83, 0, 0, flip);
  cal.name = 'brakeCaliper';

  return { wheel, spin };
}
