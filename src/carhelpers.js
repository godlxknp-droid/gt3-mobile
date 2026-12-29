import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

// Small builder around a group: both add meshes from simple shapes.
export function makeKit(group) {
  const add = (geo, mat, parent = group) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, x, y, z, mat, rx = 0, ry = 0, rz = 0, parent = group) => {
    const mesh = add(new THREE.BoxGeometry(w, h, d), mat, parent);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    return mesh;
  };
  const cyl = (rTop, rBot, h, seg, x, y, z, mat, rx = 0, ry = 0, rz = 0, parent = group) => {
    const mesh = add(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat, parent);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    return mesh;
  };
  const tube = (a, b, r, mat, parent = group, seg = 8) => {
    const va = new THREE.Vector3(a[0], a[1], a[2]);
    const vb = new THREE.Vector3(b[0], b[1], b[2]);
    const dir = new THREE.Vector3().subVectors(vb, va);
    const len = dir.length();
    const mesh = add(new THREE.CylinderGeometry(r, r, len, seg), mat, parent);
    mesh.position.copy(va).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
    return mesh;
  };
  return { group, add, box, cyl, tube };
}
