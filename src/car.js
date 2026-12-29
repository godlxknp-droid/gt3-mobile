import * as THREE from 'three';
import { buildShell } from './carbody.js';
import { buildCarTextures } from './cartextures.js';

// GT3-style cars with our own names (fictional, inspired by the GT3 class).
export const CAR_MODELS = [
  { id: 'velox', name: 'Velox GT3 Evo', color: 0xc81f2a, number: '7' },
  { id: 'kestrel', name: 'Kestrel GT R', color: 0x1558c9, number: '24' },
  { id: 'aurel', name: 'Aurel R-Line', color: 0x0f8a4c, number: '31' },
  { id: 'meridian', name: 'Meridian V8', color: 0xe0a800, number: '88' }
];

// Fresnel rim light: bright edge glow at grazing view angles.
// It is added to the emissive output of the material, so bloom picks it up.
function addRim(mat, color, strength) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = { value: new THREE.Color(color) };
    shader.uniforms.rimStrength = { value: strength };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRimN;\nvarying vec3 vRimV;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 rimWP = modelMatrix * vec4(position, 1.0);\nvec3 rimMat = mat3(modelMatrix[0].xyz, modelMatrix[1].xyz, modelMatrix[2].xyz);\nvRimN = normalize(rimMat * normal);\nvRimV = normalize(cameraPosition - rimWP.xyz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRimN;\nvarying vec3 vRimV;\nuniform vec3 rimColor;\nuniform float rimStrength;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat rimF = pow(1.0 - saturate(dot(normalize(vRimN), normalize(vRimV))), 2.6);\ntotalEmissiveRadiance += rimColor * rimF * rimStrength;');
  };
  mat.customProgramCacheKey = () => 'rim';
  return mat;
}

function buildMaterials(model, tex) {
  const ct = buildCarTextures();

  const paint = addRim(new THREE.MeshPhysicalMaterial({
    color: model.color,
    metalness: 0.72,
    roughness: 0.34,
    roughnessMap: ct.paintRough,
    aoMap: ct.paintAO,
    aoMapIntensity: 0.7,
    normalMap: tex.paintNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    clearcoatNormalMap: tex.paintNormal,
    clearcoatNormalScale: new THREE.Vector2(0.25, 0.25),
    sheen: 0.6,
    sheenRoughness: 0.35,
    sheenColor: new THREE.Color(0xffffff),
    envMapIntensity: 1.5
  }), 0xbfd8ff, 0.55);

  const glass = addRim(new THREE.MeshPhysicalMaterial({
    color: 0x0a0f16,
    metalness: 0.4,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide
  }), 0x9fc4ff, 0.5);

  const carbon = addRim(new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: ct.carbonColor,
    normalMap: ct.carbonNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: ct.carbonRough,
    roughness: 0.55,
    metalness: 0.45,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.3
  }), 0x8fb4ff, 0.35);

  const black = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.85, metalness: 0.1 });

  // Headlights: strong emissive so the bloom pass gives a soft glow.
  const head = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfff1cf, emissiveIntensity: 3.2, roughness: 0.15, metalness: 0.1
  });

  // Tail lights: main.js raises the intensity while braking.
  const brake = new THREE.MeshStandardMaterial({
    color: 0x2a0000, emissive: 0xff1408, emissiveIntensity: 1.1, roughness: 0.3
  });

  const chrome = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 1.0, roughness: 0.18 });
  const caliper = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.7, roughness: 0.3 });
  const disc = new THREE.MeshStandardMaterial({ color: 0x8a8d92, metalness: 0.9, roughness: 0.35 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.92, metalness: 0.0 });
  const rim = new THREE.MeshPhysicalMaterial({
    color: 0x30343c, metalness: 0.95, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.4
  });

  const decal = new THREE.MeshStandardMaterial({
    map: ct.number(model.number),
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });

  return { paint, glass, carbon, black, head, brake, chrome, caliper, disc, tyre, rim, decal };
}

// One wheel: rounded tyre, barrel rim, twin lips, 10 spokes, brake disc and caliper.
// Wheel axle is along X, so spin.rotation.x rolls the wheel.
function makeWheel(m) {
  const wheel = new THREE.Group();
  const spin = new THREE.Group();
  wheel.add(spin);

  const prof = [
    [0.245, -0.165], [0.30, -0.17], [0.342, -0.125], [0.36, -0.05],
    [0.36, 0.05], [0.342, 0.125], [0.30, 0.17], [0.245, 0.165]
  ];
  const tyreGeo = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 28);
  tyreGeo.rotateZ(Math.PI / 2);
  const tyre = new THREE.Mesh(tyreGeo, m.tyre);
  tyre.castShadow = true;
  spin.add(tyre);

  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.30, 24, 1, true), m.rim);
  barrel.geometry.rotateZ(Math.PI / 2);
  spin.add(barrel);

  const lipGeo = new THREE.TorusGeometry(0.25, 0.014, 8, 28);
  lipGeo.rotateY(Math.PI / 2);
  for (const x of [0.145, -0.145]) {
    const lip = new THREE.Mesh(lipGeo, m.rim);
    lip.position.x = x;
    spin.add(lip);
  }

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 16), m.rim);
  hub.geometry.rotateZ(Math.PI / 2);
  hub.position.x = 0.06;
  spin.add(hub);

  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.05, 6), m.caliper);
  nut.geometry.rotateZ(Math.PI / 2);
  nut.position.x = 0.135;
  spin.add(nut);

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.028, 24), m.disc);
  disc.geometry.rotateZ(Math.PI / 2);
  disc.position.x = 0.03;
  spin.add(disc);

  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.15, 0.09), m.caliper);
  cal.position.set(0.035, 0.105, -0.115);
  cal.rotation.x = -0.7;
  spin.add(cal);

  const spokeGeo = new THREE.BoxGeometry(0.028, 0.19, 0.034);
  for (let k = 0; k < 10; k++) {
    const spoke = new THREE.Mesh(spokeGeo, m.rim);
    spoke.position.set(0.105, 0.125, 0);
    const pivot = new THREE.Group();
    pivot.rotation.x = (k / 10) * Math.PI * 2;
    pivot.add(spoke);
    spin.add(pivot);
  }

  return { wheel, spin };
}

export function createCar(model, tex) {
  const group = new THREE.Group();
  const mats = buildMaterials(model, tex);

  buildShell(group, mats);

  const wheels = [];
  const spots = [
    [-0.92, 1.48, true],
    [0.92, 1.48, true],
    [-0.92, -1.48, false],
    [0.92, -1.48, false]
  ];
  for (const s of spots) {
    const w = makeWheel(mats);
    w.wheel.position.set(s[0], 0.36, s[1]);
    group.add(w.wheel);
    wheels.push({ wheel: w.wheel, spin: w.spin, front: s[2] });
  }

  return {
    group,
    wheels,
    paint: mats.paint,
    brakeMat: mats.brake,
    headMat: mats.head,
    model
  };
}
