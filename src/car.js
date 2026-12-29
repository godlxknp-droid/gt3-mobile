import * as THREE from 'three';
import { buildShell } from './carbody.js';
import { buildAero, buildDetails } from './cardetail.js';
import { buildCockpit } from './carcockpit.js';
import { makeWheel } from './carwheel.js';
import { buildCarTextures } from './cartextures.js';

// GT3-style cars with our own names (fictional, inspired by the GT3 class).
export const CAR_MODELS = [
  { id: 'velox', name: 'Velox GT3 Evo', color: 0xc81f2a, number: '7' },
  { id: 'kestrel', name: 'Kestrel GT R', color: 0x1558c9, number: '24' },
  { id: 'aurel', name: 'Aurel R-Line', color: 0x0f8a4c, number: '31' },
  { id: 'meridian', name: 'Meridian V8', color: 0xe0a800, number: '88' }
];

// Fresnel rim light: a soft bright edge at grazing view angles.
// It adds to the emissive output, so the bloom pass picks it up.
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

  // Metallic paint with clearcoat. No aoMap: it needs a second UV set
  // (uv1) and the body geometry has only uv, so the shader would fail.
  const paint = addRim(new THREE.MeshPhysicalMaterial({
    color: model.color,
    metalness: 0.62,
    roughness: 0.30,
    roughnessMap: ct.paintRough,
    normalMap: tex.paintNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    clearcoatNormalMap: tex.paintNormal,
    clearcoatNormalScale: new THREE.Vector2(0.2, 0.2),
    envMapIntensity: 1.5
  }), 0xbfd8ff, 0.35);

  // Tinted glass: see-through so the cockpit shows.
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x18222c,
    metalness: 0.0,
    roughness: 0.04,
    transparent: true,
    opacity: 0.30,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.0,
    side: THREE.DoubleSide
  });

  // Clear plastic cover for the headlights.
  const lens = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.0,
    roughness: 0.02,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.2,
    side: THREE.DoubleSide
  });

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
  }), 0x8fb4ff, 0.25);

  const black = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.85, metalness: 0.1 });
  const mesh = new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.6, metalness: 0.35 });
  const seam = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.8, metalness: 0.1 });
  const interior = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.88, metalness: 0.05 });
  const seat = new THREE.MeshStandardMaterial({ color: 0x1c1e23, roughness: 0.95, metalness: 0.0 });
  const cage = new THREE.MeshStandardMaterial({ color: 0xa8adb5, roughness: 0.32, metalness: 0.9 });
  const red = new THREE.MeshStandardMaterial({ color: 0xd01818, roughness: 0.45, metalness: 0.15 });
  const screen = new THREE.MeshStandardMaterial({
    color: 0x06121f, emissive: 0x39b6ff, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.0
  });

  // Lights: strong emissive so the bloom pass gives a soft glow.
  const head = new THREE.MeshStandardMaterial({
    color: 0xffffff, emissive: 0xfff1cf, emissiveIntensity: 3.2, roughness: 0.15, metalness: 0.1
  });
  // Tail lights: main.js raises the intensity while braking.
  const brake = new THREE.MeshStandardMaterial({
    color: 0x2a0000, emissive: 0xff1408, emissiveIntensity: 1.1, roughness: 0.3
  });

  const chrome = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, metalness: 1.0, roughness: 0.16 });
  const nut = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 1.0, roughness: 0.3 });
  const caliper = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.6, roughness: 0.3 });
  const disc = new THREE.MeshStandardMaterial({ color: 0x8a8d92, metalness: 0.9, roughness: 0.35 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.92, metalness: 0.0 });
  const mark = new THREE.MeshStandardMaterial({ color: 0xb8b8b8, roughness: 0.7, metalness: 0.0 });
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

  return { paint, glass, lens, carbon, black, mesh, seam, interior, seat, cage, red, screen, head, brake, chrome, nut, caliper, disc, tyre, mark, rim, decal };
}

export function createCar(model, tex) {
  const root = new THREE.Group();
  root.name = 'car_' + model.id;
  const mats = buildMaterials(model, tex);

  // Named groups keep the model organised for games and GLB export.
  const body = new THREE.Group(); body.name = 'body';
  const glass = new THREE.Group(); glass.name = 'glass';
  const aero = new THREE.Group(); aero.name = 'aero';
  const lights = new THREE.Group(); lights.name = 'lights';
  const details = new THREE.Group(); details.name = 'details';
  const interior = new THREE.Group(); interior.name = 'interior';
  const rollcage = new THREE.Group(); rollcage.name = 'rollcage';
  const wheelsGroup = new THREE.Group(); wheelsGroup.name = 'wheels';
  root.add(body, glass, aero, lights, details, interior, rollcage, wheelsGroup);

  buildShell(body, glass, mats);
  buildAero(aero, mats);
  buildDetails(lights, details, mats);
  buildCockpit(interior, rollcage, mats);

  // Four separate wheels with pivots at their centres.
  const wheels = [];
  const spots = [
    [-0.86, 1.48, true],
    [0.86, 1.48, true],
    [-0.86, -1.48, false],
    [0.86, -1.48, false]
  ];
  for (const s of spots) {
    const w = makeWheel(mats, s[0] < 0 ? -1 : 1);
    w.wheel.position.set(s[0], 0.36, s[1]);
    w.wheel.name = (s[2] ? 'wheelFront' : 'wheelRear') + (s[0] < 0 ? 'Left' : 'Right');
    wheelsGroup.add(w.wheel);
    wheels.push({ wheel: w.wheel, spin: w.spin, front: s[2] });
  }

  return {
    group: root,
    wheels,
    paint: mats.paint,
    brakeMat: mats.brake,
    headMat: mats.head,
    model
  };
}
