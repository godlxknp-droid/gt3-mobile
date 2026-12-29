import * as THREE from 'three';

let cache = null;

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

// Tileable smooth value noise in [0, 1].
function tileNoise(size, cells) {
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = Math.random();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, fy = (y / size) * cells;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = g[(y0 % cells) * cells + (x0 % cells)];
      const b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
      const c = g[((y0 + 1) % cells) * cells + (x0 % cells)];
      const d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
    }
  }
  return out;
}

// Fractal noise: several noise layers added together.
function fbm(size, cells, octaves) {
  const out = new Float32Array(size * size);
  let amp = 0.5, total = 0;
  for (let o = 0; o < octaves; o++) {
    const n = tileNoise(size, cells << o);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

function grayTexture(field, size, lo, hi) {
  const c = canvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < field.length; i++) {
    const v = Math.round(lo + (hi - lo) * Math.min(1, Math.max(0, field[i])));
    img.data[i * 4] = v;
    img.data[i * 4 + 1] = v;
    img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function normalFromField(field, size, strength) {
  const c = canvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const at = (x, y) => field[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const ny = (at(x, y - 1) - at(x, y + 1)) * strength;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      const i = (y * size + x) * 4;
      img.data[i] = (nx * inv * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
      img.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Carbon fibre 2x2 twill: height field for normal and roughness maps.
function weaveField(size) {
  const f = new Float32Array(size * size);
  const cells = 8, cell = size / cells;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      const on = ((cx + cy) % 4) < 2;
      const lx = (x % cell) / cell, ly = (y % cell) / cell;
      f[y * size + x] = on
        ? 0.72 + 0.18 * Math.sin(ly * Math.PI)
        : 0.28 + 0.18 * Math.sin(lx * Math.PI);
    }
  }
  return f;
}

function carbonColorTexture(size) {
  const c = canvas(size);
  const ctx = c.getContext('2d');
  const n = 8, cell = size / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const on = ((x + y) % 4) < 2;
      ctx.fillStyle = on ? '#252a32' : '#12151a';
      ctx.fillRect(x * cell, y * cell, cell, cell);
      ctx.fillStyle = on ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.28)';
      for (let k = 0; k < cell; k += 3) {
        if (on) ctx.fillRect(x * cell, y * cell + k, cell, 1);
        else ctx.fillRect(x * cell + k, y * cell, 1, cell);
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Race number roundel for the doors.
function numberTexture(n) {
  const size = 256;
  const c = canvas(size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.fillStyle = '#f2f3f5';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#101216';
  ctx.stroke();
  ctx.fillStyle = '#101216';
  ctx.font = 'bold 132px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(n), 128, 138);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function buildCarTextures() {
  if (cache) return cache;
  const size = 128;
  const wear = fbm(size, 3, 4);
  const cloud = fbm(size, 2, 3);
  const paintRough = grayTexture(wear, size, 105, 215);
  const paintAO = grayTexture(cloud, size, 170, 255);

  const weave = weaveField(128);
  const carbonNormal = normalFromField(weave, 128, 2.2);
  carbonNormal.repeat.set(6, 6);
  const carbonRough = grayTexture(weave, 128, 70, 160);
  carbonRough.repeat.set(6, 6);
  const carbonColor = carbonColorTexture(128);
  carbonColor.repeat.set(6, 6);

  cache = {
    paintRough, paintAO, carbonColor, carbonNormal, carbonRough,
    numbers: {},
    number(n) {
      if (!this.numbers[n]) this.numbers[n] = numberTexture(n);
      return this.numbers[n];
    }
  };
  return cache;
}
