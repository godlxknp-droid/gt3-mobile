import * as THREE from 'three';

// GT3-style cars with our own names (fictional, inspired by the GT3 class).
export const CAR_MODELS = [
  { id: 'velox', name: 'Velox GT3 Evo', color: 0xd6232e },
  { id: 'kestrel', name: 'Kestrel GT R', color: 0x1f6fe0 },
  { id: 'aurel', name: 'Aurel R-Line', color: 0x18a05a },
  { id: 'meridian', name: 'Meridian V8', color: 0xf2b705 }
];

function quad(pts, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

export function createCar(model, tex) {
  const group = new THREE.Group();

  const carbon = new THREE.MeshStandardMaterial({
    color: 0x15171b, roughness: 0.42, metalness: 0.35,
    normalMap: tex.paintNormal, normalScale: new THREE.Vector2(0.35, 0.35)
  });

  // Car paint: metal flake + clearcoat layer with a fine normal map.
  const paint = new THREE.MeshPhysicalMaterial({
    color: model.color,
    metalness: 0.62,
    roughness: 0.3,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    normalMap: tex.paintNormal,
    normalScale: new THREE.Vector2(0.1, 0.1),
    clearcoatNormalMap: tex.paintNormal,
    clearcoatNormalScale: new THREE.Vector2(0.22, 0.22),
    envMapIntensity: 1.25
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x0a1016, metalness: 0.25, roughness: 0.05,
    clearcoat: 1.0, clearcoatRoughness: 0.02, envMapIntensity: 1.8
  });

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfff3d6, emissiveIntensity: 2.4, roughness: 0.2
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x330000, emissive: 0xff1616, emissiveIntensity: 1.1, roughness: 0.3
  });

  // Body shell: side profile (length x height) extruded across the width.
  const W = 1.88;
  const profile = [
    [-2.30, 0.24], [-2.32, 0.68], [-1.62, 0.80], [-0.95, 1.13], [0.05, 1.17], [0.88, 0.87],
    [1.72, 0.80], [2.22, 0.64], [2.32, 0.28], [1.70, 0.15], [-1.68, 0.15]
  ];
  const shape = new THREE.Shape();
  profile.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  shape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: W, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, steps: 1, curveSegments: 2
  });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(W / 2, 0, 0);
  bodyGeo.computeVertexNormals();
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = true;
  group.add(body);

  // Glass: windshield, rear window, side windows.
  const SX = 0.985;
  group.add(quad([
    [-0.86, 0.915, 0.94], [0.86, 0.915, 0.94], [0.70, 1.225, 0.10], [-0.70, 1.225, 0.10]
  ], glass));
  group.add(quad([
    [0.84, 0.85, -1.64], [-0.84, 0.85, -1.64], [-0.68, 1.215, -0.92], [0.68, 1.215, -0.92]
  ], glass));
  const sidePts = [
    [SX, 0.86, -1.26], [SX, 1.10, -0.76], [SX, 1.14, 0.04], [SX, 0.92, 0.70]
  ];
  group.add(quad(sidePts, glass));
  group.add(quad(sidePts.map(([x, y, z]) => [-x, y, z]).reverse(), glass));

  // Aero parts and trim.
  const addBox = (w, h, d, x, y, z, mat, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    m.castShadow = true;
    group.add(m);
    return m;
  };
  addBox(2.02, 0.05, 0.5, 0, 0.15, 2.16, carbon);
  addBox(2.04, 0.09, 2.4, 0, 0.115, -0.05, carbon);
  addBox(1.70, 0.14, 0.42, 0, 0.2, -2.18, carbon);
  addBox(1.96, 0.05, 0.44, 0, 1.3, -2.12, carbon, -0.12);
  addBox(0.04, 0.28, 0.5, 0.97, 1.32, -2.12, carbon);
  addBox(0.04, 0.28, 0.5, -0.97, 1.32, -2.12, carbon);
  addBox(0.06, 0.36, 0.12, 0.6, 1.1, -2.02, carbon);
  addBox(0.06, 0.36, 0.12, -0.6, 1.1, -2.02, carbon);

  // Headlights (front, +Z) and tail lights (rear, -Z).
  addBox(0.36, 0.09, 0.08, 0.62, 0.6, 2.33, headMat);
  addBox(0.36, 0.09, 0.08, -0.62, 0.6, 2.33, headMat);
  addBox(0.44, 0.08, 0.06, 0.6, 0.64, -2.37, brakeMat);
  addBox(0.44, 0.08, 0.06, -0.6, 0.64, -2.37, brakeMat);

  // Wheels: front pair steers, all four spin.
  const tyreGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.34, 22);
  tyreGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.225, 0.225, 0.35, 14);
  rimGeo.rotateZ(Math.PI / 2);
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.92, metalness: 0.0 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xb9bec7, roughness: 0.28, metalness: 0.92 });

  const wheels = [];
  const makeWheel = (x, z, front) => {
    const wheel = new THREE.Group();
    wheel.position.set(x, 0.36, z);
    const spin = new THREE.Group();
    const tyre = new THREE.Mesh(tyreGeo, tyreMat);
    tyre.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    spin.add(tyre, rim);
    wheel.add(spin);
    group.add(wheel);
    wheels.push({ wheel, spin, front });
  };
  makeWheel(-0.88, 1.48, true);
  makeWheel(0.88, 1.48, true);
  makeWheel(-0.88, -1.48, false);
  makeWheel(0.88, -1.48, false);

  return { group, wheels, paint, brakeMat, headMat, model };
}
