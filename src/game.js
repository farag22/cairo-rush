import * as THREE from '../vendor/three.module.min.js';

/* ============================================================
   CAIRO RUSH — open-world Cairo driving (Three.js / WebGL2)
   All art procedural. No licensed assets.
   ============================================================ */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

const IS_TOUCH = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const IS_SMALL = Math.min(window.innerWidth, window.innerHeight) < 820;

const QUALITY = {
  high:   { dpr: 2.0, shadow: 2048, aa: true,  buildings: 1.0, traffic: 40, lamps: true,  fog: 0.00045 },
  medium: { dpr: 1.5, shadow: 1024, aa: true,  buildings: 0.85, traffic: 26, lamps: true,  fog: 0.00058 },
  fast:   { dpr: 1.0, shadow: 0,    aa: false, buildings: 0.6,  traffic: 12,  lamps: false, fog: 0.0008 },
};
const urlQ = new URLSearchParams(location.search).get('q');
let qualityName = QUALITY[urlQ] ? urlQ : (IS_SMALL ? 'medium' : 'high');
let Q = QUALITY[qualityName];

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.aa, powerPreference: 'high-performance', alpha: false, stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = Q.shadow > 0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1600);
camera.position.set(0, 6, 16);
scene.fog = new THREE.FogExp2(0x8fa6c0, Q.fog);

/* ---------------- canvas textures ---------------- */
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function texFrom(c, rx = 1, ry = 1, aniso = 4) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(aniso, renderer.capabilities.getMaxAnisotropy());
  return t;
}

function asphaltTexture() {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#3a3d45'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.02 + Math.random() * 0.06})` : `rgba(0,0,0,${0.03 + Math.random() * 0.1})`;
    const s = Math.random() * 2.4 + 0.5;
    g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  g.fillStyle = 'rgba(238,236,226,0.85)';
  g.fillRect(10, 0, 7, 256);
  g.fillRect(239, 0, 7, 256);
  g.fillStyle = 'rgba(244,240,214,0.9)';
  g.fillRect(124, 20, 8, 120);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(20,22,28,${0.05 + Math.random() * 0.08})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    const y = Math.random() * 256;
    g.moveTo(0, y);
    g.bezierCurveTo(80, y + rand(-14, 14), 170, y + rand(-14, 14), 256, y + rand(-8, 8));
    g.stroke();
  }
  return texFrom(c, 1, 1, 8);
}

function roadRoughnessTexture() {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#b4b4b4'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = rand(10, 46);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(60,60,60,0.55)');
    grd.addColorStop(1, 'rgba(180,180,180,0)');
    g.fillStyle = grd;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function sidewalkTexture() {
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(90,84,76,0.5)'; g.lineWidth = 2;
  for (let i = 0; i <= 128; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  return texFrom(c, 1, 1, 4);
}

function sandTexture() {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#9a8168'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8000; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.55 ? `rgba(214,190,158,${0.05 + Math.random() * 0.1})` : `rgba(70,56,44,${0.04 + Math.random() * 0.09})`;
    g.fillRect(Math.random() * 256, Math.random() * 256, Math.random() * 3 + 0.6, Math.random() * 3 + 0.6);
  }
  return texFrom(c, 90, 90, 8);
}

function windowsTexture() {
  const c = makeCanvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#cfc7bb'; g.fillRect(0, 0, 128, 256);
  const cols = 6, rows = 14, cw = 128 / cols, ch = 256 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      g.fillStyle = `rgba(52,58,70,${0.55 + Math.random() * 0.3})`;
      g.fillRect(x * cw + 4, y * ch + 5, cw - 9, ch - 11);
    }
  }
  return texFrom(c, 1, 1, 4);
}

function windowsEmissiveTexture() {
  const c = makeCanvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#000000'; g.fillRect(0, 0, 128, 256);
  const cols = 6, rows = 14, cw = 128 / cols, ch = 256 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (Math.random() > 0.45) {
        g.fillStyle = Math.random() > 0.35 ? `rgba(255,214,150,${0.6 + Math.random() * 0.4})` : `rgba(180,220,255,${0.5 + Math.random() * 0.4})`;
        g.fillRect(x * cw + 4, y * ch + 5, cw - 9, ch - 11);
      }
    }
  }
  return texFrom(c, 1, 1, 4);
}

function glowTexture() {
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.2, 'rgba(255,240,205,0.7)');
  grd.addColorStop(0.5, 'rgba(255,200,130,0.22)');
  grd.addColorStop(1, 'rgba(255,180,100,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTexture(text, bg = '#0d2a4a', fg = '#ffd9a0') {
  const c = makeCanvas(512, 128), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
  g.strokeStyle = 'rgba(255,217,160,0.8)'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 112);
  g.fillStyle = fg;
  g.font = 'bold 62px Cairo, system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 68);
  return texFrom(c, 1, 1, 8);
}

const TEX = {
  asphalt: asphaltTexture(),
  rough: roadRoughnessTexture(),
  sidewalk: sidewalkTexture(),
  sand: sandTexture(),
  windows: windowsTexture(),
  windowsLit: windowsEmissiveTexture(),
  glow: glowTexture(),
};

import { ROADS, WATER } from './cairo-data.js';

/* ---------------- sky (day / night driven) ---------------- */
const SUN_DIR = new THREE.Vector3(0.4, 0.5, 0.76).normalize();

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    uTop: { value: new THREE.Color('#2a6bd6') },
    uMid: { value: new THREE.Color('#7fb4ea') },
    uHor: { value: new THREE.Color('#d8e8f7') },
    uGround: { value: new THREE.Color('#8a8f96') },
    uSunCol: { value: new THREE.Color('#fff4d8') },
    uSun: { value: SUN_DIR.clone() },
    uSunPow: { value: 700.0 },
  },
  vertexShader: [
    'varying vec3 vDir;',
    'void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  ].join('\n'),
  fragmentShader: [
    'uniform vec3 uTop, uMid, uHor, uGround, uSunCol, uSun;',
    'uniform float uSunPow;',
    'varying vec3 vDir;',
    'void main() {',
    '  vec3 d = normalize(vDir);',
    '  float h = d.y;',
    '  vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.18, h));',
    '  col = mix(col, uTop, smoothstep(0.14, 0.75, h));',
    '  col = mix(uGround, col, smoothstep(-0.18, 0.02, h));',
    '  float sd = max(dot(d, normalize(uSun)), 0.0);',
    '  col += uSunCol * pow(sd, uSunPow) * 2.6;',
    '  col += uSunCol * pow(sd, 12.0) * 0.22;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}',
  ].join('\n'),
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), skyMat);
skyDome.frustumCulled = false;
scene.add(skyDome);

const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), skyMat));
const envRT = pmrem.fromScene(envScene, 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.9;

/* ---------------- lights ---------------- */
const sun = new THREE.DirectionalLight('#fff0d4', 3.0);
sun.castShadow = Q.shadow > 0;
if (sun.castShadow) {
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const d = 55;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 420;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
}
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#cfe0ff', '#9a8262', 1.35);
const ambient = new THREE.AmbientLight('#9fb4d8', 0.35);
scene.add(ambient);
scene.add(hemi);
const bounce = new THREE.DirectionalLight('#ffd9b0', 0.45);
bounce.position.set(-60, 30, -50);
scene.add(bounce);

/* ---------------- geometry helpers ---------------- */
function mergeGeos(geos) {
  let posCount = 0, idxCount = 0;
  for (const g of geos) { posCount += g.attributes.position.count; idxCount += g.index ? g.index.count : 0; }
  const pos = new Float32Array(posCount * 3), nor = new Float32Array(posCount * 3), uv = new Float32Array(posCount * 2);
  const idx = new Uint32Array(idxCount);
  let po = 0, io = 0, base = 0;
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    pos.set(p.array, po * 3);
    if (n) nor.set(n.array, po * 3);
    if (u) uv.set(u.array, po * 2);
    const gi = g.index;
    if (gi) { for (let i = 0; i < gi.count; i++) idx[io + i] = gi.array[i] + base; io += gi.count; }
    po += p.count; base += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function flatPlane(w, l, cx, cz, y, uvScale) {
  const g = new THREE.PlaneGeometry(w, l, 1, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(cx, y, cz);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / uvScale), uv.getY(i) * (l / uvScale));
  return g;
}


/* ---------------- OSM-derived Cairo geometry ---------------- */
// ROADS / WATER come from OpenStreetMap (ODbL) via src2/cairo-data.js
const parsePts = (s) => {
  const a = s.split(' ');
  const out = new Array(a.length);
  for (let i = 0; i < a.length; i++) {
    const c = a[i].indexOf(',');
    out[i] = [parseFloat(a[i].slice(0, c)), parseFloat(a[i].slice(c + 1))];
  }
  return out;
};

const MASK2 = { cell: 6, min: -12000, max: 12000 };
MASK2.n = Math.round((MASK2.max - MASK2.min) / MASK2.cell);
const roadMask = new Uint8Array(MASK2.n * MASK2.n);
const mIdx = (x, z) => {
  const cx = Math.floor((x - MASK2.min) / MASK2.cell);
  const cz = Math.floor((z - MASK2.min) / MASK2.cell);
  if (cx < 0 || cz < 0 || cx >= MASK2.n || cz >= MASK2.n) return -1;
  return cz * MASK2.n + cx;
};
function isRoad(x, z) {
  const i = mIdx(x, z);
  return i >= 0 && roadMask[i] === 1;
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + t * dx, qz = az + t * dz;
  return Math.hypot(px - qx, pz - qz);
}

// rasterise road centre lines into the grip mask
function paintMask(pts, half) {
  const pad = half + MASK2.cell;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const x0 = Math.min(ax, bx) - pad, x1 = Math.max(ax, bx) + pad;
    const z0 = Math.min(az, bz) - pad, z1 = Math.max(az, bz) + pad;
    const c0 = Math.floor((x0 - MASK2.min) / MASK2.cell), c1 = Math.floor((x1 - MASK2.min) / MASK2.cell);
    const r0 = Math.floor((z0 - MASK2.min) / MASK2.cell), r1 = Math.floor((z1 - MASK2.min) / MASK2.cell);
    for (let r = Math.max(0, r0); r <= Math.min(MASK2.n - 1, r1); r++) {
      const cz = MASK2.min + (r + 0.5) * MASK2.cell;
      for (let c = Math.max(0, c0); c <= Math.min(MASK2.n - 1, c1); c++) {
        const cx = MASK2.min + (c + 0.5) * MASK2.cell;
        if (segDist(cx, cz, ax, az, bx, bz) <= half) roadMask[r * MASK2.n + c] = 1;
      }
    }
  }
}

// build a ribbon geometry along a polyline
function ribbon(pts, half, y, uvLen = 9, lift = 0) {
  const n = pts.length;
  const pos = new Float32Array(n * 6), nor = new Float32Array(n * 6), uv = new Float32Array(n * 4);
  const idx = new Uint32Array((n - 1) * 6);
  let run = 0;
  for (let i = 0; i < n; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n - 1, i + 1)];
    let dx = p1[0] - p0[0], dz = p1[1] - p0[1];
    const L = Math.hypot(dx, dz) || 1;
    dx /= L; dz /= L;
    const rx = -dz, rz = dx;
    if (i > 0) run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const px = pts[i][0], pz = pts[i][1];
    pos[i * 6] = px + rx * half; pos[i * 6 + 1] = y + lift; pos[i * 6 + 2] = pz + rz * half;
    pos[i * 6 + 3] = px - rx * half; pos[i * 6 + 4] = y + lift; pos[i * 6 + 5] = pz - rz * half;
    nor[i * 6 + 1] = 1; nor[i * 6 + 4] = 1;
    uv[i * 4] = 0; uv[i * 4 + 1] = run / uvLen;
    uv[i * 4 + 2] = 1; uv[i * 4 + 3] = run / uvLen;
  }
  for (let i = 0; i < n - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    idx[i * 6] = a; idx[i * 6 + 1] = b; idx[i * 6 + 2] = c;
    idx[i * 6 + 3] = b; idx[i * 6 + 4] = d; idx[i * 6 + 5] = c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

const roadGeos = [];
const mainRoads = [];
for (const r of ROADS) {
  const pts = parsePts(r.p);
  if (pts.length < 2) continue;
  roadGeos.push(ribbon(pts, r.w / 2, 0.03, 9));
  paintMask(pts, r.w / 2 + 5);
  mainRoads.push({ n: r.n, h: r.h, w: r.w, pts });
}

const roadMat = new THREE.MeshStandardMaterial({
  map: TEX.asphalt, roughnessMap: TEX.rough, roughness: 0.62, metalness: 0.14,
  color: 0xd9dce2, envMapIntensity: 1.0, emissive: 0x15171c, emissiveIntensity: 0.3,
});
const roadMesh = new THREE.Mesh(mergeGeos(roadGeos), roadMat);
roadMesh.receiveShadow = Q.shadow > 0;
scene.add(roadMesh);

// Nile
const waterGeos = [];
const nilePts = [];
for (const w of WATER) {
  const pts = parsePts(w.p);
  if (pts.length < 2) continue;
  waterGeos.push(ribbon(pts, 210, -1.4, 40));
  if (pts.length > nilePts.length) { nilePts.length = 0; nilePts.push(...pts); }
}
const waterMat = new THREE.MeshStandardMaterial({
  color: 0x123a52, roughness: 0.08, metalness: 0.85, envMapIntensity: 1.5,
  transparent: true, opacity: 0.96,
});
const waterMesh = new THREE.Mesh(mergeGeos(waterGeos), waterMat);
scene.add(waterMesh);
function distanceToNile(x, z) {
  let best = Infinity;
  for (let i = 1; i < nilePts.length; i++) {
    const d = segDist(x, z, nilePts[i - 1][0], nilePts[i - 1][1], nilePts[i][0], nilePts[i][1]);
    if (d < best) best = d;
  }
  return best;
}

// islands (Gezira / Roda) as soft land patches in the river
{
  const islMat = new THREE.MeshStandardMaterial({ color: 0x6f7d52, roughness: 0.95, metalness: 0.0 });
  const spots = [[-1250, -600, 520, 1750], [-980, 1500, 320, 700]];
  for (const [x, z, rx, rz] of spots) {
    const g = new THREE.CircleGeometry(1, 26);
    g.rotateX(-Math.PI / 2);
    g.scale(rx, 1, rz);
    g.translate(x, -0.55, z);
    const m = new THREE.Mesh(g, islMat);
    m.receiveShadow = Q.shadow > 0;
    scene.add(m);
  }
}

/* ---------------- landmarks ---------------- */
const LANDMARK_MAT = new THREE.MeshStandardMaterial({ color: 0xb9b3a6, roughness: 0.8, metalness: 0.05 });
const LANDMARK_MAT2 = new THREE.MeshStandardMaterial({ color: 0xd8cdb8, roughness: 0.7, metalness: 0.05 });
const GOLD = new THREE.MeshStandardMaterial({ color: 0xd8b25a, roughness: 0.35, metalness: 0.8 });

function addTower(x, z) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(9, 13, 120, 14), LANDMARK_MAT);
  shaft.position.y = 60;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(15, 11, 16, 14), GOLD);
  crown.position.y = 126;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(2, 8, 26, 10), LANDMARK_MAT2);
  top.position.y = 146;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(13, 1.1, 6, 22), GOLD);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 100;
  g.add(shaft, crown, top, ring);
  g.position.set(x, 0, z);
  g.traverse((o) => { if (o.isMesh) o.castShadow = Q.shadow > 0; });
  scene.add(g);
}

function addMosque(x, z, s = 1) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(54 * s, 20 * s, 44 * s), LANDMARK_MAT2);
  base.position.y = 10 * s;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(17 * s, 20, 12, 0, TAU, 0, Math.PI / 2), LANDMARK_MAT2);
  dome.position.y = 20 * s;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(17 * s, 17 * s, 5 * s, 18), LANDMARK_MAT);
  drum.position.y = 20 * s;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2 * s, 9 * s, 8), GOLD);
  spire.position.y = 37 * s;
  g.add(base, dome, drum, spire);
  for (const sx of [-1, 1]) {
    const minaret = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6 * s, 3.2 * s, 46 * s, 10), LANDMARK_MAT2);
    shaft.position.y = 23 * s;
    const balcony = new THREE.Mesh(new THREE.CylinderGeometry(4.4 * s, 4.4 * s, 2.4 * s, 10), LANDMARK_MAT);
    balcony.position.y = 40 * s;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.2 * s, 12 * s, 8), GOLD);
    cap.position.y = 51 * s;
    minaret.add(shaft, balcony, cap);
    minaret.position.set(sx * 22 * s, 0, 16 * s);
    g.add(minaret);
  }
  g.position.set(x, 0, z);
  g.traverse((o) => { if (o.isMesh) o.castShadow = Q.shadow > 0; });
  scene.add(g);
}

function addPyramids(x, z) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 0.9, metalness: 0.02, flatShading: true });
  const spec = [[0, 0, 150, 230], [-260, 120, 140, 215], [200, 190, 60, 95]];
  for (const [px, pz, h, w] of spec) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(w / 2, h, 4, 1), mat);
    m.position.set(px, h / 2, pz);
    m.rotation.y = Math.PI / 4;
    g.add(m);
  }
  g.position.set(x, 0, z);
  scene.add(g);
}

function addBlockTower(x, z, w, h, d, color) {
  const mat = new THREE.MeshStandardMaterial({
    color: color || 0x9aa2ad, roughness: 0.75, metalness: 0.12,
    map: TEX.windows, emissive: 0xffffff, emissiveMap: TEX.windowsLit, emissiveIntensity: 0.0,
  });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, h / 2, z);
  m.castShadow = Q.shadow > 0;
  scene.add(m);
  litMaterials.push(mat);
  return m;
}

const litMaterials = [];
addTower(-1099, 0);                                   // Cairo Tower (Gezira)
addMosque(2580, 40, 1.15);                            // old Cairo mosque
addMosque(3120, -1250, 0.9);
addMosque(-620, 2450, 0.85);
addPyramids(-9785, 7375);                             // Giza pyramids on the horizon
addBlockTower(-360, -790, 120, 58, 60, 0xa8a89e);     // Maspero-ish block
addBlockTower(1450, 900, 46, 150, 46, 0x8f98a8);      // Nile City towers
addBlockTower(1520, 980, 42, 128, 42, 0x97a0b0);
addBlockTower(-1560, -1450, 40, 110, 40, 0x8b93a4);

/* ---------------- street signs on the real named roads ---------------- */
{
  const signNames = ['كورنيش النيل', 'الطريق الدائري', 'صلاح سالم', 'كوبري ٦ أكتوبر', 'محور ٢٦ يوليو'];
  let placed = 0;
  for (const r of mainRoads) {
    if (placed >= signNames.length) break;
    const nm = r.n || '';
    const idx = signNames.findIndex((s) => nm.includes(s.replace(' ٢٦', ' 26')) || nm.includes(s));
    if (idx < 0) continue;
    const pts = r.pts;
    const mid = Math.floor(pts.length / 2);
    const p = pts[mid], q = pts[Math.min(pts.length - 1, mid + 1)];
    const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
    const tex = signTexture(signNames[idx]);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 6.5),
      new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.45, side: THREE.DoubleSide, roughness: 0.7 })
    );
    sign.position.set(p[0], 8.4, p[1]);
    sign.rotation.y = yaw;
    scene.add(sign);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 8.4, 0.5), new THREE.MeshStandardMaterial({ color: 0x555b66, metalness: 0.7, roughness: 0.4 }));
      leg.position.set(p[0] + Math.cos(yaw) * 13 * s, 4.2, p[1] - Math.sin(yaw) * 13 * s);
      scene.add(leg);
    }
    placed++;
  }
}

/* ---------------- water mask (fast rejection for props) ---------------- */
const waterMask = new Uint8Array(MASK2.n * MASK2.n);
for (const w of WATER) {
  const pts = parsePts(w.p);
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const pad = 215;
    const c0 = Math.floor((Math.min(ax, bx) - pad - MASK2.min) / MASK2.cell);
    const c1 = Math.floor((Math.max(ax, bx) + pad - MASK2.min) / MASK2.cell);
    const r0 = Math.floor((Math.min(az, bz) - pad - MASK2.min) / MASK2.cell);
    const r1 = Math.floor((Math.max(az, bz) + pad - MASK2.min) / MASK2.cell);
    for (let r = Math.max(0, r0); r <= Math.min(MASK2.n - 1, r1); r++) {
      const cz = MASK2.min + (r + 0.5) * MASK2.cell;
      for (let c = Math.max(0, c0); c <= Math.min(MASK2.n - 1, c1); c++) {
        const cx = MASK2.min + (c + 0.5) * MASK2.cell;
        if (segDist(cx, cz, ax, az, bx, bz) <= pad) waterMask[r * MASK2.n + c] = 1;
      }
    }
  }
}
function isWater(x, z) {
  const i = mIdx(x, z);
  return i >= 0 && waterMask[i] === 1;
}

/* ---------------- city buildings ---------------- */
const UP = new THREE.Vector3(0, 1, 0);
let buildingMesh = null;
{
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({
    map: TEX.windows, emissive: 0xffffff, emissiveMap: TEX.windowsLit, emissiveIntensity: 0.0,
    roughness: 0.88, metalness: 0.05, color: 0xb7ada0,
  });
  litMaterials.push(mat);
  const MAXB = Math.round(4400 * Q.buildings);
  const inst = new THREE.InstancedMesh(geo, mat, MAXB);
  inst.castShadow = false;
  inst.receiveShadow = false;
  const cand = [];
  for (const r of mainRoads) {
    let run = 0;
    for (let i = 1; i < r.pts.length; i++) {
      const ax = r.pts[i - 1][0], az = r.pts[i - 1][1];
      const bx = r.pts[i][0], bz = r.pts[i][1];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 1) continue;
      const dx = (bx - ax) / segLen, dz = (bz - az) / segLen;
      const rx = -dz, rz = dx;
      while (run < segLen) {
        const px = ax + dx * run, pz = az + dz * run;
        for (const side of [-1, 1]) {
          if (Math.random() > 0.8) continue;
          const off = r.w / 2 + rand(15, 42);
          const x = px + rx * off * side, z = pz + rz * off * side;
          const rr = Math.hypot(x, z);
          if (rr > 8600) continue;
          cand.push([x, z, rr]);
        }
        run += rand(26, 44);
      }
      run -= segLen;
    }
  }
  for (let gx = -8600; gx <= 8600; gx += 78) {
    for (let gz = -8600; gz <= 8600; gz += 62) {
      const x = gx + rand(-24, 24), z = gz + rand(-24, 24);
      const r = Math.hypot(x, z);
      if (r > 8600) continue;
      const density = r < 3000 ? 0.6 : r < 6000 ? 0.45 : 0.25;
      if (Math.random() > density) continue;
      cand.push([x, z, r]);
    }
  }
  for (let i = cand.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = cand[i]; cand[i] = cand[j]; cand[j] = t;
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const palette = [0xd8cfc0, 0xc9bda9, 0xb9b3a6, 0xcfc6b6, 0xa9a49a, 0xded6c6, 0xc2b6a2];
  const col = new THREE.Color();
  inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXB * 3), 3);
  let n = 0;
  for (const [x, z, r] of cand) {
    if (n >= MAXB) break;
    const w = rand(16, 34), d = rand(16, 34);
    const hw = w / 2 + 2, hd = d / 2 + 2;
    let blocked = false;
    for (const [ox, oz] of [[0, 0], [hw, hd], [-hw, hd], [hw, -hd], [-hw, -hd]]) {
      if (isRoad(x + ox, z + oz) || isWater(x + ox, z + oz)) { blocked = true; break; }
    }
    if (blocked) continue;
    const tall = Math.random() < 0.06;
    const h = (r < 2600 ? rand(16, 48) : rand(12, 34)) * (tall ? 2.6 : 1);
    p.set(x, h / 2, z);
    q.setFromAxisAngle(UP, Math.random() < 0.5 ? 0 : Math.PI / 2);
    sc.set(w, h, d);
    m.compose(p, q, sc);
    inst.setMatrixAt(n, m);
    col.setHex(palette[n % palette.length]).multiplyScalar(rand(0.85, 1.1));
    inst.setColorAt(n, col);
    n++;
  }
  inst.count = n;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
  buildingMesh = inst;
}

/* ---------------- street lamps along the main roads ---------------- */
const lampGlow = { points: null, mat: null };
if (Q.lamps) {
  const poleGeo = new THREE.CylinderGeometry(0.16, 0.22, 9, 5);
  poleGeo.translate(0, 4.5, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x5d636d, roughness: 0.5, metalness: 0.6 });
  const maxLamps = 900;
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, maxLamps);
  const lampPos = new Float32Array(maxLamps * 3);
  const m = new THREE.Matrix4();
  let n = 0;
  for (const r of mainRoads) {
    if (n >= maxLamps) break;
    if (r.w < 12) continue;
    const step = 70;
    let run = 0;
    for (let i = 1; i < r.pts.length && n < maxLamps; i++) {
      const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
      const segLen = Math.hypot(bx - ax, bz - az);
      if (segLen < 1) continue;
      const dx = (bx - ax) / segLen, dz = (bz - az) / segLen;
      const rx = -dz, rz = dx;
      while (run < segLen && n < maxLamps) {
        const px = ax + dx * run, pz = az + dz * run;
        const side = n % 2 === 0 ? 1 : -1;
        const off = r.w / 2 + 2.6;
        m.makeTranslation(px + rx * off * side, 0, pz + rz * off * side);
        poles.setMatrixAt(n, m);
        lampPos[n * 3] = px + rx * (off - 1.6) * side;
        lampPos[n * 3 + 1] = 8.8;
        lampPos[n * 3 + 2] = pz + rz * (off - 1.6) * side;
        n++;
        run += step;
      }
      run -= segLen;
    }
  }
  poles.count = n;
  poles.instanceMatrix.needsUpdate = true;
  scene.add(poles);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(lampPos.slice(0, n * 3), 3));
  const mat = new THREE.PointsMaterial({
    size: 7, map: TEX.glow, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, color: 0xffd9a8, sizeAttenuation: true, opacity: 0.0,
  });
  lampGlow.mat = mat;
  lampGlow.points = new THREE.Points(g, mat);
  scene.add(lampGlow.points);
}

/* ---------------- traffic ---------------- */
const traffic = { mesh: null, cars: [] };
{
  const body = new THREE.BoxGeometry(1.85, 0.75, 4.3);
  body.translate(0, 0.62, 0);
  const cabin = new THREE.BoxGeometry(1.6, 0.6, 2.1);
  cabin.translate(0, 1.25, -0.15);
  const wheelG = new THREE.BoxGeometry(0.3, 0.66, 0.66);
  const wheels = [];
  for (const [x, z] of [[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.4], [0.92, -1.4]]) {
    const w = wheelG.clone();
    w.translate(x, 0.33, z);
    wheels.push(w);
  }
  const geo = mergeGeos([body, cabin, ...wheels]);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.55, color: 0xffffff, vertexColors: false });
  const count = Q.traffic;
  const inst = new THREE.InstancedMesh(geo, mat, count);
  inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  inst.castShadow = Q.shadow > 0;
  const palette = [0x2b2f36, 0xb8352f, 0xdfe3e8, 0x1f4f8a, 0x8d9299, 0x2f6a4a, 0xd8b45a, 0x6b4a8a];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3(1, 1, 1);
  const central = mainRoads.filter((r) => {
    const m = r.pts[Math.floor(r.pts.length * 0.45)];
    return r.w >= 12 && Math.hypot(m[0], m[1]) < 2600;
  });
  for (let i = 0; i < count; i++) {
    const road = (i < count * 0.6 && central.length)
      ? central[i % central.length]
      : mainRoads[Math.floor(Math.random() * mainRoads.length)];
    const dir = Math.random() < 0.5 ? 1 : -1;
    const car = {
      road, t: (i < count * 0.6) ? (0.1 + Math.random() * 0.8) : Math.random(), dir,
      speed: rand(11, 22),
      lane: (dir > 0 ? -1 : 1) * (road.w * 0.25),
    };
    traffic.cars.push(car);
    const c = new THREE.Color(palette[i % palette.length]);
    inst.setColorAt(i, c);
    m.compose(p.set(0, -50, 0), q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  scene.add(inst);
  traffic.mesh = inst;
}

function roadPointAt(road, t) {
  const pts = road.pts;
  let total = 0;
  const lens = [];
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    lens.push(d);
    total += d;
  }
  let target = t * total;
  for (let i = 0; i < lens.length; i++) {
    if (target <= lens[i] || i === lens.length - 1) {
      const f = lens[i] > 0 ? target / lens[i] : 0;
      const ax = pts[i][0], az = pts[i][1], bx = pts[i + 1][0], bz = pts[i + 1][1];
      const dx = bx - ax, dz = bz - az;
      const L = Math.hypot(dx, dz) || 1;
      return {
        x: ax + dx * f, z: az + dz * f,
        h: Math.atan2(dx / L, dz / L),
        rx: -dz / L, rz: dx / L,
      };
    }
    target -= lens[i];
  }
  return { x: pts[0][0], z: pts[0][1], h: 0, rx: 1, rz: 0 };
}

let trafficTimer = 0;
function recycleTraffic(dt) {
  trafficTimer += dt;
  if (trafficTimer < 1.2) return;
  trafficTimer = 0;
  const px = S.pos.x, pz = S.pos.y;
  for (const car of traffic.cars) {
    const pt = roadPointAt(car.road, car.t);
    const d = Math.hypot(pt.x - px, pt.z - pz);
    if (d < 320) continue;
    // move it onto a road near the player
    for (let attempt = 0; attempt < 12; attempt++) {
      const r = mainRoads[Math.floor(Math.random() * mainRoads.length)];
      const m = r.pts[Math.floor(Math.random() * r.pts.length)];
      if (Math.hypot(m[0] - px, m[1] - pz) > 260) continue;
      car.road = r;
      car.t = Math.random();
      car.lane = (car.dir > 0 ? -1 : 1) * (r.w * 0.25);
      break;
    }
  }
}

function updateTraffic(dt) {
  const inst = traffic.mesh;
  if (!inst) return;
  recycleTraffic(dt);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < traffic.cars.length; i++) {
    const car = traffic.cars[i];
    car.t += (car.speed / Math.max(60, car.road.w * 20)) * dt * car.dir;
    if (car.t > 1) car.t -= 1;
    if (car.t < 0) car.t += 1;
    const pt = roadPointAt(car.road, car.t);
    p.set(pt.x + pt.rx * car.lane, 0, pt.z + pt.rz * car.lane);
    q.setFromAxisAngle(UP, pt.h + (car.dir < 0 ? Math.PI : 0));
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
}

/* ---------------- the player's car ---------------- */
function roundedBox(w, h, d, r, seg = 4) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const pos = g.attributes.position;
  const hx = Math.max(0.001, w / 2 - r), hy = Math.max(0.001, h / 2 - r), hz = Math.max(0.001, d / 2 - r);
  const v = new THREE.Vector3(), c = new THREE.Vector3(), dir = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(clamp(v.x, -hx, hx), clamp(v.y, -hy, hy), clamp(v.z, -hz, hz));
    dir.subVectors(v, c);
    const len = dir.length();
    if (len > 1e-5) { dir.multiplyScalar(r / len); v.copy(c).add(dir); }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

const car = new THREE.Group();
const carBody = new THREE.Group();
car.add(carBody);
scene.add(car);

const paintMat = new THREE.MeshPhysicalMaterial({
  color: 0xe9ecf2, metalness: 0.42, roughness: 0.18,
  clearcoat: 1.0, clearcoatRoughness: 0.06, envMapIntensity: 1.5,
});
const trimMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.45, metalness: 0.55 });
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x0d1a26, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.66,
  envMapIntensity: 1.9, clearcoat: 1.0,
});
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd3dae4, roughness: 0.14, metalness: 1.0 });
const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6e2, emissive: 0xfff0cc, emissiveIntensity: 2.4, roughness: 0.25 });
const tailMat = new THREE.MeshStandardMaterial({ color: 0x4a070c, emissive: 0xff2536, emissiveIntensity: 1.3, roughness: 0.35 });

function part(geo, mat, x, y, z, parent = carBody) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = Q.shadow > 0;
  parent.add(m);
  return m;
}

// body shell
part(roundedBox(1.86, 0.46, 4.36, 0.16, 4), paintMat, 0, 0.56, 0);
part(roundedBox(1.74, 0.14, 1.55, 0.06, 3), paintMat, 0, 0.80, 1.32);   // bonnet
part(roundedBox(1.74, 0.12, 1.05, 0.05, 3), paintMat, 0, 0.82, -1.52);  // boot lid
part(roundedBox(1.88, 0.13, 3.6, 0.05, 3), trimMat, 0, 0.36, 0);        // rocker / sill
// greenhouse
part(roundedBox(1.56, 0.50, 2.06, 0.16, 4), glassMat, 0, 1.02, -0.08);
part(roundedBox(1.42, 0.10, 1.44, 0.05, 3), paintMat, 0, 1.29, -0.12);  // roof
// pillars
part(roundedBox(0.09, 0.5, 0.12, 0.03, 2), trimMat, -0.72, 1.04, 0.92);
part(roundedBox(0.09, 0.5, 0.12, 0.03, 2), trimMat, 0.72, 1.04, 0.92);
part(roundedBox(0.09, 0.5, 0.14, 0.03, 2), trimMat, -0.72, 1.04, -1.02);
part(roundedBox(0.09, 0.5, 0.14, 0.03, 2), trimMat, 0.72, 1.04, -1.02);
// mirrors
part(roundedBox(0.20, 0.09, 0.11, 0.03, 2), trimMat, -1.0, 1.0, 0.72);
part(roundedBox(0.20, 0.09, 0.11, 0.03, 2), trimMat, 1.0, 1.0, 0.72);
// bumpers
part(roundedBox(1.84, 0.24, 0.34, 0.08, 3), trimMat, 0, 0.44, 2.14);
part(roundedBox(1.84, 0.24, 0.34, 0.08, 3), trimMat, 0, 0.44, -2.14);
// grille + chrome strip
part(new THREE.BoxGeometry(1.05, 0.13, 0.06), trimMat, 0, 0.64, 2.29);
part(new THREE.BoxGeometry(1.24, 0.035, 0.05), chromeMat, 0, 0.73, 2.29);
// lights
part(roundedBox(0.52, 0.11, 0.09, 0.03, 2), headMat, -0.58, 0.76, 2.26);
part(roundedBox(0.52, 0.11, 0.09, 0.03, 2), headMat, 0.58, 0.76, 2.26);
part(roundedBox(1.42, 0.10, 0.07, 0.03, 2), tailMat, 0, 0.80, -2.26);
part(new THREE.BoxGeometry(0.42, 0.12, 0.03), chromeMat, 0, 0.55, -2.29);  // plate
// side crease
part(new THREE.BoxGeometry(1.90, 0.025, 3.5), chromeMat, 0, 0.66, 0);
// exhausts
part(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8), chromeMat, -0.45, 0.34, -2.26).rotation.x = Math.PI / 2;
part(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 8), chromeMat, 0.45, 0.34, -2.26).rotation.x = Math.PI / 2;

// headlight glow + light pool on the road
const glowSprite = (color, size, op) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: op }));
  s.scale.set(size, size, 1);
  return s;
};
const headGlowL = glowSprite(0xffe9c2, 2.0, 0.8);
const headGlowR = glowSprite(0xffe9c2, 2.0, 0.8);
headGlowL.position.set(-0.58, 0.76, 2.34);
headGlowR.position.set(0.58, 0.76, 2.34);
carBody.add(headGlowL, headGlowR);
const tailGlow = glowSprite(0xff3344, 2.4, 0.6);
tailGlow.position.set(0, 0.8, -2.34);
carBody.add(tailGlow);

let headLight = null;
let lightPool = null;
{
  const c = makeCanvas(128, 256), g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 40, 4, 64, 118, 124);
  grd.addColorStop(0, 'rgba(255,244,220,0.95)');
  grd.addColorStop(0.28, 'rgba(255,230,180,0.40)');
  grd.addColorStop(0.65, 'rgba(255,208,150,0.12)');
  grd.addColorStop(1, 'rgba(255,198,140,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  lightPool = new THREE.Mesh(
    new THREE.PlaneGeometry(11, 22),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.25 })
  );
  lightPool.rotation.x = -Math.PI / 2;
  lightPool.position.set(0, 0.08, 11);
  car.add(lightPool);

  headLight = new THREE.SpotLight(0xfff4dc, 0, 95, 0.46, 0.65, 1.2);
  headLight.position.set(0, 0.85, 2.1);
  headLight.target.position.set(0, -1.1, 30);
  carBody.add(headLight);
  carBody.add(headLight.target);
}

// wheels
const tyreMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.95, metalness: 0.0 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xc8d0dc, roughness: 0.22, metalness: 0.95 });
const WHEEL_R = 0.34;
const wheels = [];
const steerGroups = [];
for (const [x, z, front] of [[-0.86, 1.40, 1], [0.86, 1.40, 1], [-0.88, -1.42, 0], [0.88, -1.42, 0]]) {
  const holder = new THREE.Group();
  holder.position.set(x, WHEEL_R, z);
  const spin = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.26, 16), tyreMat);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = Q.shadow > 0;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R * 0.62, WHEEL_R * 0.62, 0.28, 10), rimMat);
  rim.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R * 0.2, WHEEL_R * 0.2, 0.30, 8), trimMat);
  hub.rotation.z = Math.PI / 2;
  spin.add(tyre, rim, hub);
  holder.add(spin);
  carBody.add(holder);
  wheels.push(spin);
  if (front) steerGroups.push(holder);
}

// soft contact shadow
{
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,0.5)');
  grd.addColorStop(0.6, 'rgba(0,0,0,0.18)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 5.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.8 })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.015;
  car.add(blob);
}

/* ---------------- building colliders ---------------- */
const colliders = [];
const colHash = new Map();
{
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (let i = 0; i < buildingMesh.count; i++) {
    buildingMesh.getMatrixAt(i, m);
    m.decompose(p, q, s);
    const hw = Math.max(s.x, s.z) / 2 + 0.5;
    const b = { x: p.x, z: p.z, hw };
    colliders.push(b);
    const key = Math.floor(p.x / 80) + ',' + Math.floor(p.z / 80);
    let arr = colHash.get(key);
    if (!arr) { arr = []; colHash.set(key, arr); }
    arr.push(b);
  }
}
function collide(x, z, r) {
  const cx = Math.floor(x / 80), cz = Math.floor(z / 80);
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      const arr = colHash.get((cx + i) + ',' + (cz + j));
      if (!arr) continue;
      for (const b of arr) {
        const dx = x - b.x, dz = z - b.z;
        const ox = b.hw + r - Math.abs(dx);
        const oz = b.hw + r - Math.abs(dz);
        if (ox > 0 && oz > 0) {
          return ox < oz
            ? { nx: Math.sign(dx) || 1, nz: 0, depth: ox }
            : { nx: 0, nz: Math.sign(dz) || 1, depth: oz };
        }
      }
    }
  }
  return null;
}

/* ---------------- state ---------------- */
const MAXV = 63;
function pickSpawn() {
  let pref = mainRoads[0], bestD = Infinity;
  for (const r of mainRoads) {
    if (r.w < 12) continue;
    const mid = r.pts[Math.floor(r.pts.length * 0.45)];
    const d = Math.hypot(mid[0], mid[1]);
    if (d < bestD) { bestD = d; pref = r; }
  }
  const pts = pref.pts;
  const start = Math.max(1, Math.floor(pts.length * 0.45));
  for (let k = 0; k < pts.length - 1; k++) {
    const i = ((start + k) % (pts.length - 1)) + 1;
    const a = pts[i - 1], b = pts[i];
    if (!collide(a[0], a[1], 9)) {
      return { x: a[0], z: a[1], h: Math.atan2(b[0] - a[0], b[1] - a[1]) };
    }
  }
  const a = pts[start - 1], b = pts[start];
  return { x: a[0], z: a[1], h: Math.atan2(b[0] - a[0], b[1] - a[1]) };
}
const SPAWN = pickSpawn();
const S = {
  pos: new THREE.Vector2(SPAWN.x, SPAWN.z), vel: new THREE.Vector2(0, 0), heading: SPAWN.h,
  along: 0, steer: 0, steerIn: 0, throttle: 0, brake: 0, offroad: false,
  running: false, clock: 0, topSpeed: 0, hour: 10.0,
};

function resetCar() {
  S.pos.set(SPAWN.x, SPAWN.z);
  S.vel.set(0, 0);
  S.heading = SPAWN.h;
  S.along = 0; S.steer = 0; S.steerIn = 0; S.offroad = false;
  S.clock = 0; S.topSpeed = 0;
}

/* ---------------- input ---------------- */
const keys = { left: false, right: false, gas: false, brake: false };
const touch = { left: false, right: false, gas: false, brake: false };
let debugInput = null;

function readInput() {
  S.steerIn = ((keys.right || touch.right) ? 1 : 0) - ((keys.left || touch.left) ? 1 : 0);
  S.throttle = (keys.gas || touch.gas) ? 1 : 0;
  S.brake = (keys.brake || touch.brake) ? 1 : 0;
  if (debugInput) {
    S.steerIn = clamp(debugInput.steer || 0, -1, 1);
    S.throttle = debugInput.gas ? 1 : 0;
    S.brake = debugInput.brake ? 1 : 0;
  }
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'a'].includes(k)) keys.left = true;
  else if (['arrowright', 'd'].includes(k)) keys.right = true;
  else if (['arrowup', 'w'].includes(k)) keys.gas = true;
  else if (['arrowdown', 's', ' '].includes(k)) keys.brake = true;
  else if (k === 'r') resetCar();
  else if (k === 'm') toggleMute();
  else if (k === 'n') S.hour = (S.hour + 2) % 24;
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
}, { passive: false });
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'a'].includes(k)) keys.left = false;
  else if (['arrowright', 'd'].includes(k)) keys.right = false;
  else if (['arrowup', 'w'].includes(k)) keys.gas = false;
  else if (['arrowdown', 's', ' '].includes(k)) keys.brake = false;
});

function bindBtn(id, prop) {
  const el = document.getElementById(id);
  if (!el) return;
  const on = (e) => { e.preventDefault(); touch[prop] = true; el.classList.add('active'); };
  const off = (e) => { e.preventDefault(); touch[prop] = false; el.classList.remove('active'); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
bindBtn('btnLeft', 'left');
bindBtn('btnRight', 'right');
bindBtn('btnGas', 'gas');
bindBtn('btnBrake', 'brake');

let dragStart = null;
canvas.addEventListener('pointerdown', (e) => { dragStart = { x: e.clientX }; });
canvas.addEventListener('pointermove', (e) => {
  if (!dragStart) return;
  const dx = e.clientX - dragStart.x;
  if (Math.abs(dx) > 16) { touch.left = dx < 0; touch.right = dx > 0; }
});
canvas.addEventListener('pointerup', () => { dragStart = null; touch.left = touch.right = false; });
canvas.addEventListener('pointercancel', () => { dragStart = null; touch.left = touch.right = false; });

/* ---------------- engine sound ---------------- */
let audio = null, muted = false;
function initAudio() {
  if (audio) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    const ctx = new AC();
    const master = ctx.createGain(); master.gain.value = 0.0001; master.connect(ctx.destination);
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth';
    const o2 = ctx.createOscillator(); o2.type = 'square';
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900; filt.Q.value = 5;
    const gain = ctx.createGain(); gain.gain.value = 0.05;
    o1.connect(filt); o2.connect(filt); filt.connect(gain); gain.connect(master);
    o1.start(); o2.start();
    audio = { ctx, master, o1, o2, filt };
  } catch (e) { audio = null; }
}
function toggleMute() {
  muted = !muted;
  if (audio) audio.master.gain.setTargetAtTime(muted ? 0.0001 : 0.5, audio.ctx.currentTime, 0.08);
}
function updateAudio() {
  if (!audio) return;
  const r = clamp(Math.abs(S.along) / MAXV, 0, 1);
  const t = audio.ctx.currentTime;
  audio.o1.frequency.setTargetAtTime(50 + r * 200, t, 0.06);
  audio.o2.frequency.setTargetAtTime(25 + r * 100, t, 0.06);
  audio.filt.frequency.setTargetAtTime(400 + r * 2400, t, 0.08);
  audio.master.gain.setTargetAtTime(muted ? 0.0001 : (S.running ? 0.4 : 0.06), t, 0.15);
}

/* ---------------- physics ---------------- */
const dir2 = new THREE.Vector2();
const right2 = new THREE.Vector2();
let shake = 0;

function stepPhysics(dt) {
  const h0 = S.heading;
  dir2.set(Math.sin(h0), Math.cos(h0));
  right2.set(-Math.cos(h0), Math.sin(h0));
  let along = S.vel.dot(dir2);
  let lat = S.vel.dot(right2);

  const onRoad = isRoad(S.pos.x, S.pos.y);
  S.offroad = !onRoad;

  const taper = 1 - clamp(along / MAXV, 0, 1) * 0.82;
  if (S.throttle) along += 24 * taper * dt * (onRoad ? 1 : 0.55);
  if (S.brake) { if (along > 0.6) along -= 42 * dt; else along -= 9 * dt; }
  along -= along * (0.28 + (onRoad ? 0 : 1.9)) * dt;
  along = clamp(along, -12, MAXV * (onRoad ? 1 : 0.5));

  const grip = onRoad ? 10.5 : 4.6;
  const steerRate = 1.9 / (1 + Math.abs(along) * 0.055);
  S.heading -= S.steer * steerRate * dt * (along < -0.6 ? -1 : 1);

  dir2.set(Math.sin(S.heading), Math.cos(S.heading));
  right2.set(-Math.cos(S.heading), Math.sin(S.heading));
  lat *= Math.exp(-grip * dt);
  lat = clamp(lat, -16, 16);
  S.vel.copy(dir2).multiplyScalar(along).addScaledVector(right2, lat);
  S.pos.addScaledVector(S.vel, dt);
  S.along = along;

  // building collision
  const hit = collide(S.pos.x, S.pos.y, 1.15);
  if (hit) {
    S.pos.x -= hit.nx * hit.depth;
    S.pos.y -= hit.nz * hit.depth;
    const vn = S.vel.x * hit.nx + S.vel.y * hit.nz;
    if (vn > 0) { S.vel.x -= hit.nx * vn * 1.05; S.vel.y -= hit.nz * vn * 1.05; }
    S.vel.multiplyScalar(0.9);
    S.along = S.vel.dot(dir2);
    shake = Math.min(1, shake + 0.5);
  }
  // keep inside the data area
  const lim = 11000;
  if (Math.abs(S.pos.x) > lim) { S.pos.x = Math.sign(S.pos.x) * lim; S.vel.x *= -0.3; }
  if (Math.abs(S.pos.y) > lim) { S.pos.y = Math.sign(S.pos.y) * lim; S.vel.y *= -0.3; }

  S.topSpeed = Math.max(S.topSpeed, Math.abs(S.along) * 3.6);
}

/* ---------------- camera ---------------- */
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
let bodyRoll = 0, bodyPitch = 0;

function setFov() {
  const aspect = window.innerWidth / window.innerHeight;
  const sp = clamp(Math.abs(S.along) / MAXV, 0, 1);
  const targetH = (aspect < 1 ? 62 : 74) + sp * 10;
  const v = 2 * Math.atan(Math.tan((targetH * Math.PI) / 360) / aspect) * (180 / Math.PI);
  camera.fov = lerp(camera.fov, clamp(v, 40, 86), 0.1);
  camera.updateProjectionMatrix();
}

function updateCamera(dt) {
  const dx = Math.sin(S.heading), dz = Math.cos(S.heading);
  const sp = clamp(Math.abs(S.along) / MAXV, 0, 1);
  const back = 5.1 + sp * 1.4;
  const height = 2.3 + sp * 0.24;
  const k = 1 - Math.exp(-8 * dt);
  camPos.x = lerp(camPos.x, S.pos.x - dx * back, k);
  camPos.y = lerp(camPos.y, height, k);
  camPos.z = lerp(camPos.z, S.pos.y - dz * back, k);
  shake = Math.max(0, shake - dt * 2.2);
  const jitter = (S.offroad ? 0.07 : 0.015) * (0.4 + sp) + shake * 0.2;
  camera.position.set(
    camPos.x + Math.sin(S.clock * 41) * jitter,
    camPos.y + Math.sin(S.clock * 33) * jitter * 0.6,
    camPos.z + Math.cos(S.clock * 37) * jitter
  );
  const kl = 1 - Math.exp(-10 * dt);
  camLook.x = lerp(camLook.x, S.pos.x + dx * 10, kl);
  camLook.y = lerp(camLook.y, 1.05, kl);
  camLook.z = lerp(camLook.z, S.pos.y + dz * 10, kl);
  camera.lookAt(camLook);
  camera.rotateZ(-S.steer * 0.015 - bodyRoll * 0.45);
  setFov();
}

/* ---------------- car visuals ---------------- */
function updateCarVisual(dt) {
  car.position.set(S.pos.x, 0, S.pos.y);
  car.rotation.y = S.heading;
  const sp = clamp(Math.abs(S.along) / MAXV, 0, 1);
  bodyRoll = lerp(bodyRoll, -S.steer * sp * 0.05, 1 - Math.exp(-6 * dt));
  bodyPitch = lerp(bodyPitch, S.throttle ? -0.02 : (S.brake ? 0.03 : 0), 1 - Math.exp(-5 * dt));
  carBody.rotation.z = bodyRoll;
  carBody.rotation.x = bodyPitch;
  carBody.position.y = Math.sin(S.clock * 13) * 0.007 * (0.3 + sp) + (S.offroad ? Math.sin(S.clock * 47) * 0.01 : 0);
  for (const w of wheels) w.rotation.x -= (S.along / WHEEL_R) * dt;
  for (const g of steerGroups) g.rotation.y = -S.steer * 0.38;
  const braking = S.brake > 0 && S.along > 1;
  tailMat.emissiveIntensity = braking ? 4.0 : 1.2;
  tailGlow.material.opacity = braking ? 0.95 : 0.45;
  tailGlow.scale.setScalar(braking ? 3.2 : 2.2);
}

/* ---------------- day / night ---------------- */
const DAY = { top: new THREE.Color('#2f74d8'), mid: new THREE.Color('#8cc0f0'), hor: new THREE.Color('#dceaf8'), gnd: new THREE.Color('#8f949a') };
const DUSK = { top: new THREE.Color('#1a2350'), mid: new THREE.Color('#8a5a86'), hor: new THREE.Color('#ff9a5c'), gnd: new THREE.Color('#5c4a44') };
const NIGHT = { top: new THREE.Color('#04060f'), mid: new THREE.Color('#0a1024'), hor: new THREE.Color('#1b2340'), gnd: new THREE.Color('#0d1119') };
const tmpC = new THREE.Color();

function updateDayNight(dt) {
  S.hour = (S.hour + dt * (24 / 420)) % 24;   // full cycle every 7 minutes
  const t = S.hour;
  const el = Math.sin(((t - 6) / 24) * TAU) * 0.95;         // sun elevation (-1..1)
  const az = ((t - 6) / 24) * TAU;
  const elevation = Math.asin(clamp(el, -1, 1));
  const ce = Math.cos(elevation);
  SUN_DIR.set(ce * Math.cos(az), Math.sin(elevation), ce * Math.sin(az)).normalize();

  const dayF = clamp(el / 0.32, 0, 1);
  const duskF = clamp(1 - Math.abs(el) / 0.30, 0, 1);
  const nightF = clamp(-el / 0.22, 0, 1);

  const blend = (a, b, c, f1, f2) => tmpC.copy(a).lerp(b, f1).lerp(c, f2);
  skyMat.uniforms.uTop.value.copy(blend(NIGHT.top, DAY.top, DUSK.top, dayF, duskF * 0.8));
  skyMat.uniforms.uMid.value.copy(blend(NIGHT.mid, DAY.mid, DUSK.mid, dayF, duskF * 0.85));
  skyMat.uniforms.uHor.value.copy(blend(NIGHT.hor, DAY.hor, DUSK.hor, dayF, duskF));
  skyMat.uniforms.uGround.value.copy(blend(NIGHT.gnd, DAY.gnd, DUSK.gnd, dayF, duskF));
  skyMat.uniforms.uSun.value.copy(SUN_DIR);
  skyMat.uniforms.uSunCol.value.setHex(0xfff4d8).lerp(new THREE.Color('#ff9a52'), duskF);
  skyMat.uniforms.uSunPow.value = lerp(900, 260, duskF);

  sun.intensity = 3.3 * dayF + 2.1 * duskF + 0.08;
  sun.color.setHex(0xfff6e2).lerp(new THREE.Color('#ff8f45'), duskF);
  sun.position.set(S.pos.x + SUN_DIR.x * 140, Math.max(6, SUN_DIR.y * 140), S.pos.y + SUN_DIR.z * 140);
  sun.target.position.set(S.pos.x, 0, S.pos.y);
  sun.target.updateMatrixWorld();

  hemi.intensity = 1.45 * dayF + 1.2 * duskF + 0.95 * nightF;
  ambient.intensity = 0.34 * dayF + 0.5 * duskF + 0.62 * nightF;
  hemi.color.setHex(0xbcd4ff).lerp(new THREE.Color('#2a3a66'), nightF);
  bounce.intensity = 0.4 * dayF + 0.34 * duskF + 0.12 * nightF;
  renderer.toneMappingExposure = 1.08 + 0.12 * nightF;

  const fogCol = blend(NIGHT.hor, DAY.hor, DUSK.hor, dayF, duskF);
  scene.fog.color.copy(fogCol).multiplyScalar(0.56);
  scene.environmentIntensity = 1.05 * dayF + 0.9 * duskF + 0.6 * nightF;

  const lit = 0.05 + nightF * 1.7 + duskF * 0.5;
  for (const m of litMaterials) m.emissiveIntensity = lit;
  if (lampGlow.mat) lampGlow.mat.opacity = clamp(nightF * 1.0 + duskF * 0.5, 0, 1);
  roadMat.emissiveIntensity = 0.22 + nightF * 0.5 + duskF * 0.28;
  if (lightPool) lightPool.material.opacity = 0.22 + nightF * 0.95 + duskF * 0.55;
  if (headLight) headLight.intensity = 20 + nightF * 260 + duskF * 140;
  headMat.emissiveIntensity = 1.6 + nightF * 2.6;
  headGlowL.material.opacity = headGlowR.material.opacity = 0.35 + nightF * 0.6;

  skyDome.position.set(camera.position.x, 0, camera.position.z);
}

/* ---------------- HUD ---------------- */
const el = (id) => document.getElementById(id);
const H = {
  clock: el('lapNo'), time: el('lapTime'), top: el('bestTime'), speed: el('speedVal'),
  gauge: el('gaugeBar'), fx: el('speedfx'), map: el('map'), cd: el('countdown'),
  hint: el('hint'), hud: el('hud'), start: el('start'), finish: el('finish'),
};
const GaugeLen = 2 * Math.PI * 42;
const GaugeArc = GaugeLen * 0.75;
if (H.gauge) {
  H.gauge.style.strokeDasharray = GaugeArc + ' ' + GaugeLen;
  H.gauge.style.strokeDashoffset = String(GaugeArc);
}

function fmtClock(h) {
  const hh = Math.floor(h) % 24;
  const mm = Math.floor((h - Math.floor(h)) * 60);
  return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
}
function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

// minimap background
const mapCtx = H.map ? H.map.getContext('2d') : null;
const mapBg = document.createElement('canvas');
mapBg.width = mapBg.height = 180;
const mapScale = { s: 1 };
if (mapCtx) {
  const SZ = 160, PAD = 10;
  mapScale.s = (180 - PAD * 2) / (2 * 9000);
  const toX = (x) => 90 + x * mapScale.s;
  const toY = (z) => 90 + z * mapScale.s;
  const g = mapBg.getContext('2d');
  g.clearRect(0, 0, 180, 180);
  g.lineCap = 'round';
  for (const r of mainRoads) {
    const ring = /الدائري/.test(r.n || '');
    g.strokeStyle = ring ? 'rgba(255,176,58,0.85)' : (r.w >= 12 ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.20)');
    g.lineWidth = ring ? 2.6 : (r.w >= 12 ? 1.5 : 1);
    g.beginPath();
    for (let i = 0; i < r.pts.length; i++) {
      const x = toX(r.pts[i][0]), y = toY(r.pts[i][1]);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // Nile
  if (nilePts.length > 1) {
    g.strokeStyle = 'rgba(70,150,220,0.85)';
    g.lineWidth = 6;
    g.beginPath();
    for (let i = 0; i < nilePts.length; i++) {
      const x = toX(nilePts[i][0]), y = toY(nilePts[i][1]);
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}

function drawMap() {
  if (!mapCtx) return;
  mapCtx.clearRect(0, 0, 180, 180);
  mapCtx.drawImage(mapBg, 0, 0);
  const x = 90 + S.pos.x * mapScale.s;
  const y = 90 + S.pos.y * mapScale.s;
  mapCtx.beginPath();
  mapCtx.arc(x, y, 6, 0, TAU);
  mapCtx.fillStyle = '#52e6d3';
  mapCtx.shadowColor = 'rgba(82,230,211,0.9)';
  mapCtx.shadowBlur = 12;
  mapCtx.fill();
  mapCtx.shadowBlur = 0;
}

let hudAcc = 0, mapAcc = 0;
function updateHud(dt) {
  const sp = clamp(Math.abs(S.along) / MAXV, 0, 1);
  if (H.gauge) H.gauge.style.strokeDashoffset = String(GaugeArc * (1 - sp));
  if (H.fx) H.fx.style.opacity = S.running ? String((sp * sp * 0.45).toFixed(3)) : '0';
  hudAcc += dt; mapAcc += dt;
  if (hudAcc > 0.08) {
    hudAcc = 0;
    if (H.speed) H.speed.textContent = String(Math.round(Math.abs(S.along) * 3.6));
    if (H.clock) H.clock.textContent = fmtClock(S.hour);
    if (H.time) H.time.textContent = fmtTime(S.clock);
    if (H.top) H.top.textContent = Math.round(S.topSpeed) + ' كم/س';
  }
  if (mapAcc > 0.08) { mapAcc = 0; drawMap(); }
}

function flashCountdown(text) {
  if (!H.cd) return;
  H.cd.textContent = text;
  H.cd.classList.remove('pop');
  void H.cd.offsetWidth;
  H.cd.classList.add('pop');
}

/* ---------------- flow ---------------- */
let cdTimer = null;
function startRace() {
  resetCar();
  camPos.set(S.pos.x - Math.sin(S.heading) * 7, 2.8, S.pos.y - Math.cos(S.heading) * 7);
  camLook.set(S.pos.x + Math.sin(S.heading) * 10, 1.1, S.pos.y + Math.cos(S.heading) * 10);
  if (H.start) H.start.classList.add('hidden');
  if (H.finish) H.finish.classList.add('hidden');
  if (H.hud) H.hud.classList.remove('hidden');
  initAudio();
  if (audio && audio.ctx.state === 'suspended') audio.ctx.resume();
  const seq = ['3', '2', '1', 'انطلق'];
  let i = 0;
  clearTimeout(cdTimer);
  const next = () => {
    if (i < seq.length) {
      flashCountdown(seq[i]);
      if (i === seq.length - 1) { S.running = true; S.clock = 0; }
      i++;
      cdTimer = setTimeout(next, i === seq.length ? 700 : 600);
    }
  };
  next();
  if (H.hint) {
    H.hint.style.opacity = '1';
    setTimeout(() => { if (H.hint) H.hint.style.opacity = '0'; }, 3000);
  }
}

/* ---------------- boot + loop ---------------- */
function applyQualityLabel() {
  document.querySelectorAll('#quality button').forEach((b) => {
    b.classList.toggle('on', b.dataset.q === qualityName);
    b.addEventListener('click', () => {
      const q = b.dataset.q;
      if (q === qualityName) return;
      const url = new URL(location.href);
      url.searchParams.set('q', q);
      location.href = url.toString();
    });
  });
}
applyQualityLabel();
if (el('startBtn')) el('startBtn').addEventListener('click', startRace);
if (el('againBtn')) el('againBtn').addEventListener('click', startRace);
if (el('loading')) el('loading').textContent = IS_TOUCH ? 'لمس الشاشة للسواقة' : 'الأسهم أو WASD للسواقة';

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
onResize();

resetCar();
camPos.set(S.pos.x - Math.sin(S.heading) * 7, 2.8, S.pos.y - Math.cos(S.heading) * 7);
camLook.set(S.pos.x, 1.1, S.pos.y);
updateDayNight(0);

let paused = false;
document.addEventListener('visibilitychange', () => { paused = document.hidden; });

let last = performance.now();
let frames = 0, fpsAcc = 0;

window.__crush = {
  S, camera, renderer, scene, mainRoads, MAXV, isRoad,
  setInput: (o) => { debugInput = o; },
  freeze: (v) => { paused = !!v; },
  startRace,
  info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, buildings: buildingMesh ? buildingMesh.count : 0 }),
  sim: (sec, doRender = true) => {
    const dt = 1 / 60;
    const n = Math.max(1, Math.round(sec * 60));
    for (let i = 0; i < n; i++) {
      readInput();
      S.steer = lerp(S.steer, S.steerIn, 1 - Math.exp(-13 * dt));
      if (S.running) { S.clock += dt; stepPhysics(dt); }
      updateCarVisual(dt);
      updateDayNight(dt);
      updateTraffic(dt);
    }
    if (!doRender) return { speed: Math.abs(S.along) * 3.6, offroad: S.offroad };
    updateCamera(0.5);
    updateHud(0.08);
    renderer.render(scene, camera);
    return { speed: Math.abs(S.along) * 3.6, offroad: S.offroad };
  },
};

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.0005, (now - last) / 1000));
  last = now;
  frames++; fpsAcc += dt;
  if (fpsAcc > 1) { window.__crushFps = frames / fpsAcc; frames = 0; fpsAcc = 0; }
  if (paused) return;
  readInput();
  S.steer = lerp(S.steer, S.steerIn, 1 - Math.exp(-13 * dt));
  if (S.running) { S.clock += dt; stepPhysics(dt); }
  updateCarVisual(dt);
  updateCamera(dt);
  updateDayNight(dt);
  updateTraffic(dt);
  updateHud(dt);
  updateAudio();
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
