import * as THREE from '../vendor/three.module.min.js';

/* ============================================================
   CAIRO RUSH — stylized arcade racer (Three.js / WebGL2)
   All art is procedural: no external assets, no licensed content.
   ============================================================ */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

const IS_TOUCH = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const IS_SMALL = Math.min(window.innerWidth, window.innerHeight) < 820;

/* ---------------- quality ---------------- */
const QUALITY = {
  high:   { dpr: 2.0, shadow: 2048, aa: true,  palms: 150, rocks: 120, buildings: 90, poles: 64, blur: true },
  medium: { dpr: 1.5, shadow: 1024, aa: true,  palms: 110, rocks: 90,  buildings: 70, poles: 48, blur: true },
  fast:   { dpr: 1.0, shadow: 0,    aa: false, palms: 70,  rocks: 60,  buildings: 50, poles: 32, blur: false },
};
const urlQ = new URLSearchParams(location.search).get('q');
let qualityName = QUALITY[urlQ] ? urlQ : (IS_SMALL ? 'medium' : 'high');
let Q = QUALITY[qualityName];

/* ---------------- renderer ---------------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: Q.aa, powerPreference: 'high-performance', alpha: false, stencil: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
renderer.shadowMap.enabled = Q.shadow > 0;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.4, 1400);
camera.position.set(0, 4, 12);

const FOG_COLOR = new THREE.Color('#7d5f79');
scene.fog = new THREE.FogExp2(FOG_COLOR.getHex(), 0.0021);

/* ---------------- canvas texture helpers ---------------- */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
function texFrom(c, repeatX = 1, repeatY = 1, aniso = 4) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(aniso, renderer.capabilities.getMaxAnisotropy());
  return t;
}

function asphaltTexture() {
  const c = makeCanvas(256, 512), g = c.getContext('2d');
  g.fillStyle = '#2b2d35'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 5200; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.5 ? `rgba(255,255,255,${0.02 + Math.random() * 0.05})`
                          : `rgba(0,0,0,${0.03 + Math.random() * 0.09})`;
    const s = Math.random() * 2.6 + 0.6;
    g.fillRect(Math.random() * 256, Math.random() * 512, s, s);
  }
  // tyre wear bands
  const grad = g.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0.0, 'rgba(0,0,0,0.00)');
  grad.addColorStop(0.18, 'rgba(0,0,0,0.16)');
  grad.addColorStop(0.30, 'rgba(0,0,0,0.02)');
  grad.addColorStop(0.50, 'rgba(0,0,0,0.10)');
  grad.addColorStop(0.70, 'rgba(0,0,0,0.02)');
  grad.addColorStop(0.82, 'rgba(0,0,0,0.16)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0.00)');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 512);
  // centre dashes
  g.fillStyle = 'rgba(233,229,214,0.82)';
  g.fillRect(124, 40, 8, 150);
  // edge lines
  g.fillStyle = 'rgba(233,229,214,0.72)';
  g.fillRect(15, 0, 6, 512);
  g.fillRect(235, 0, 6, 512);
  return texFrom(c, 1, 1, 8);
}

function curbTexture() {
  const c = makeCanvas(64, 128), g = c.getContext('2d');
  g.fillStyle = '#d9d5cc'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#c8383f'; g.fillRect(0, 64, 64, 64);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.07})`;
    g.fillRect(Math.random() * 64, Math.random() * 128, 2, 2);
  }
  return texFrom(c, 1, 1, 4);
}

function sandTexture() {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#8b6f57'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.55 ? `rgba(214,186,150,${0.05 + Math.random() * 0.12})`
                           : `rgba(58,42,32,${0.04 + Math.random() * 0.1})`;
    const s = Math.random() * 3 + 0.7;
    g.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(60,44,34,${0.05 + Math.random() * 0.07})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    const y = Math.random() * 256;
    g.moveTo(0, y);
    g.bezierCurveTo(80, y + rand(-18, 18), 170, y + rand(-18, 18), 256, y + rand(-10, 10));
    g.stroke();
  }
  return texFrom(c, 120, 120, 8);
}

function windowsTexture() {
  const c = makeCanvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#12131c'; g.fillRect(0, 0, 128, 256);
  const cols = 8, rows = 16, cw = 128 / cols, ch = 256 / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const lit = Math.random();
      if (lit > 0.62) {
        const warm = Math.random() > 0.3;
        g.fillStyle = warm
          ? `rgba(255,196,120,${0.35 + Math.random() * 0.5})`
          : `rgba(150,210,255,${0.3 + Math.random() * 0.45})`;
        g.fillRect(x * cw + 3, y * ch + 3, cw - 6, ch - 7);
      } else {
        g.fillStyle = 'rgba(255,255,255,0.035)';
        g.fillRect(x * cw + 3, y * ch + 3, cw - 6, ch - 7);
      }
    }
  }
  return texFrom(c, 1, 1, 4);
}

function glowTexture() {
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,240,210,0.75)');
  grd.addColorStop(0.45, 'rgba(255,190,120,0.28)');
  grd.addColorStop(1, 'rgba(255,170,90,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bannerTexture() {
  const c = makeCanvas(1024, 192), g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 1024, 0);
  grd.addColorStop(0, '#151a2e'); grd.addColorStop(0.5, '#1f2540'); grd.addColorStop(1, '#151a2e');
  g.fillStyle = grd; g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = 'rgba(255,176,58,0.85)'; g.lineWidth = 8;
  g.strokeRect(10, 10, 1004, 172);
  g.fillStyle = '#ffb03a';
  g.font = 'bold 92px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('START  ·  CAIRO RUSH', 512, 100);
  return texFrom(c, 1, 1, 8);
}

const TEX = {
  asphalt: asphaltTexture(),
  curb: curbTexture(),
  sand: sandTexture(),
  windows: windowsTexture(),
  glow: glowTexture(),
  banner: bannerTexture(),
};

/* ---------------- sky dome + environment ---------------- */
const SUN_DIR = new THREE.Vector3(-0.55, 0.34, -0.76).normalize();

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    uTop:    { value: new THREE.Color('#111a3d') },
    uMid:    { value: new THREE.Color('#6d4a86') },
    uHor:    { value: new THREE.Color('#ff9b5a') },
    uGround: { value: new THREE.Color('#4a3a44') },
    uSunCol: { value: new THREE.Color('#ffd7a3') },
    uSun:    { value: SUN_DIR.clone() },
  },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 uTop, uMid, uHor, uGround, uSunCol, uSun;
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float h = d.y;
      vec3 col = mix(uHor, uMid, smoothstep(0.0, 0.34, h));
      col = mix(col, uTop, smoothstep(0.30, 0.95, h));
      col = mix(uGround, col, smoothstep(-0.16, 0.02, h));
      float sd = max(dot(d, normalize(uSun)), 0.0);
      col += uSunCol * pow(sd, 900.0) * 3.4;
      col += uSunCol * pow(sd, 14.0) * 0.30;
      col += uSunCol * pow(sd, 3.0) * 0.06;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), skyMat);
skyDome.frustumCulled = false;
scene.add(skyDome);

// one-off PMREM environment from the sky so paint and glass reflect the sunset
const pmrem = new THREE.PMREMGenerator(renderer);
pmrem.compileEquirectangularShader();
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), skyMat));
const envRT = pmrem.fromScene(envScene, 0.04);
scene.environment = envRT.texture;
scene.environmentIntensity = 0.85;

/* ---------------- lights ---------------- */
const sun = new THREE.DirectionalLight('#ffd8b4', 3.4);
sun.position.copy(SUN_DIR).multiplyScalar(120);
sun.castShadow = Q.shadow > 0;
if (sun.castShadow) {
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  const d = 46;
  sun.shadow.camera.left = -d; sun.shadow.camera.right = d;
  sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 320;
  sun.shadow.bias = -0.0009;
  sun.shadow.normalBias = 0.035;
}
scene.add(sun);
scene.add(sun.target);

const hemi = new THREE.HemisphereLight('#a8bcff', '#6d5540', 1.08);
scene.add(hemi);
const fill = new THREE.DirectionalLight('#8fa6ff', 0.45);
fill.position.set(60, 40, 80);
scene.add(fill);

/* ---------------- track centreline ---------------- */
const SEG = 720;
const ROAD_HALF = 8.2;
const CURB_W = 1.15;
const RAIL_OFF = ROAD_HALF + CURB_W + 2.6;

const center = [];
for (let i = 0; i < SEG; i++) {
  const t = (i / SEG) * TAU;
  const r = 196 + 76 * Math.sin(3 * t) + 33 * Math.cos(5 * t + 1.1);
  center.push(new THREE.Vector3(Math.cos(t) * r, 0, Math.sin(t) * r));
}
const right = [];
const tangent = [];
const cumLen = new Float32Array(SEG + 1);
for (let i = 0; i < SEG; i++) {
  const a = center[i], b = center[(i + 1) % SEG];
  const t = new THREE.Vector3().subVectors(b, a).normalize();
  tangent.push(t);
  right.push(new THREE.Vector3(-t.z, 0, t.x).normalize());
}
let totalLen = 0;
for (let i = 0; i <= SEG; i++) {
  cumLen[i] = totalLen;
  const a = center[i % SEG], b = center[(i + 1) % SEG];
  totalLen += a.distanceTo(b);
}

/* ---------------- road / kerb / rail geometry ---------------- */
function buildRibbon(inner, outer, y, uSpan, vScale, yInner, yOuter) {
  const pos = [], nor = [], uv = [], idx = [];
  const yI = yInner === undefined ? y : yInner;
  const yO = yOuter === undefined ? y : yOuter;
  for (let i = 0; i <= SEG; i++) {
    const k = i % SEG;
    const c = center[k], r = right[k];
    const v = cumLen[i] / vScale;
    pos.push(c.x + r.x * inner, yI, c.z + r.z * inner);
    pos.push(c.x + r.x * outer, yO, c.z + r.z * outer);
    nor.push(0, 1, 0, 0, 1, 0);
    uv.push(0, v, uSpan, v);
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2, b = a + 1, c2 = a + 2, d = a + 3;
    idx.push(a, b, c2, b, d, c2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

// road surface
const roadMat = new THREE.MeshStandardMaterial({
  map: TEX.asphalt, roughness: 0.66, metalness: 0.06, color: 0xf4f4f7,
});
const roadMesh = new THREE.Mesh(buildRibbon(-ROAD_HALF, ROAD_HALF, 0.02, 1, 22), roadMat);
roadMesh.receiveShadow = Q.shadow > 0;
scene.add(roadMesh);

// kerbs
const curbMat = new THREE.MeshStandardMaterial({ map: TEX.curb, roughness: 0.62, metalness: 0.05 });
const curbL = new THREE.Mesh(buildRibbon(-ROAD_HALF - CURB_W, -ROAD_HALF, 0.075, 1, 5.4), curbMat);
const curbR = new THREE.Mesh(buildRibbon(ROAD_HALF, ROAD_HALF + CURB_W, 0.075, 1, 5.4), curbMat);
curbL.receiveShadow = curbR.receiveShadow = Q.shadow > 0;
scene.add(curbL, curbR);

// run-off apron (darker asphalt shoulder)
const apronMat = new THREE.MeshStandardMaterial({ color: 0x4a3d33, roughness: 0.95, metalness: 0.0 });
scene.add(new THREE.Mesh(buildRibbon(-RAIL_OFF, -ROAD_HALF - CURB_W, 0.012, 1, 10), apronMat));
scene.add(new THREE.Mesh(buildRibbon(ROAD_HALF + CURB_W, RAIL_OFF, 0.012, 1, 10), apronMat));

// guard rails
const railMat = new THREE.MeshStandardMaterial({
  color: 0xb9c0cc, roughness: 0.35, metalness: 0.9, side: THREE.DoubleSide,
});
const railL = new THREE.Mesh(buildRibbon(-RAIL_OFF - 0.15, -RAIL_OFF - 0.15, 0.62, 1, 8, 0.62, 1.02), railMat);
const railR = new THREE.Mesh(buildRibbon(RAIL_OFF + 0.15, RAIL_OFF + 0.15, 0.62, 1, 8, 0.62, 1.02), railMat);
scene.add(railL, railR);

// rail posts (instanced)
{
  const postGeo = new THREE.BoxGeometry(0.16, 1.15, 0.16);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8b929e, roughness: 0.5, metalness: 0.8 });
  const count = 320;
  const inst = new THREE.InstancedMesh(postGeo, postMat, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const k = Math.floor((i / count) * SEG);
    const side = i % 2 === 0 ? 1 : -1;
    const c = center[k], r = right[k];
    m.makeTranslation(c.x + r.x * RAIL_OFF * side, 0.55, c.z + r.z * RAIL_OFF * side);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

/* ---------------- ground ---------------- */
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(2600, 2600),
  new THREE.MeshStandardMaterial({ map: TEX.sand, roughness: 1.0, metalness: 0.0, color: 0xb08d6c })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.04;
ground.receiveShadow = Q.shadow > 0;
scene.add(ground);

/* ---------------- scenery ---------------- */
// palm trees: trunk + frond crown, two instanced meshes
{
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.30, 6.4, 6, 1);
  trunkGeo.translate(0, 3.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5b4433, roughness: 0.92, metalness: 0.02 });
  const crownGeo = new THREE.ConeGeometry(2.35, 1.9, 7, 1);
  crownGeo.translate(0, 6.9, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x2f5233, roughness: 0.85, metalness: 0.02, flatShading: true });

  const n = Q.palms;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, n);
  trunks.castShadow = crowns.castShadow = Q.shadow > 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const k = Math.floor(Math.random() * SEG);
    const side = Math.random() > 0.5 ? 1 : -1;
    const off = RAIL_OFF + rand(4, 26);
    const c = center[k], r = right[k];
    p.set(c.x + r.x * off * side + rand(-3, 3), 0, c.z + r.z * off * side + rand(-3, 3));
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, TAU));
    const sc = rand(0.75, 1.5);
    s.set(sc, sc * rand(0.9, 1.25), sc);
    m.compose(p, q, s);
    trunks.setMatrixAt(i, m);
    crowns.setMatrixAt(i, m);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  scene.add(trunks, crowns);
}

// rocks
{
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x6d5b4c, roughness: 0.95, flatShading: true });
  const n = Q.rocks;
  const inst = new THREE.InstancedMesh(geo, mat, n);
  inst.castShadow = Q.shadow > 0;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const k = Math.floor(Math.random() * SEG);
    const side = Math.random() > 0.5 ? 1 : -1;
    const off = RAIL_OFF + rand(3, 60);
    const c = center[k], r = right[k];
    p.set(c.x + r.x * off * side, rand(-0.2, 0.2), c.z + r.z * off * side);
    q.setFromEuler(new THREE.Euler(rand(0, TAU), rand(0, TAU), rand(0, TAU)));
    const sc = rand(0.5, 2.6);
    s.set(sc, sc * rand(0.5, 1.0), sc);
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

// distant city blocks
{
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x2a2c3c, roughness: 0.8, metalness: 0.1,
    emissive: 0xffffff, emissiveMap: TEX.windows, emissiveIntensity: 1.25,
    map: TEX.windows,
  });
  const n = Q.buildings;
  const inst = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), rr = rand(430, 720);
    p.set(Math.cos(a) * rr, 0, Math.sin(a) * rr);
    const h = rand(24, 120), w = rand(16, 42);
    p.y = h / 2 - 1;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand(0, TAU));
    s.set(w, h, rand(16, 42));
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  scene.add(inst);
}

// light poles along the circuit + additive glow points
{
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 7.2, 5);
  poleGeo.translate(0, 3.6, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x6e7482, roughness: 0.5, metalness: 0.7 });
  const n = Q.poles;
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, n);
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  const lampPos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = Math.floor((i / n) * SEG);
    const side = i % 2 === 0 ? 1 : -1;
    const c = center[k], r = right[k];
    p.set(c.x + r.x * (RAIL_OFF + 1.6) * side, 0, c.z + r.z * (RAIL_OFF + 1.6) * side);
    m.makeTranslation(p.x, p.y, p.z);
    poles.setMatrixAt(i, m);
    lampPos[i * 3] = p.x - r.x * 2.2 * side;
    lampPos[i * 3 + 1] = 7.1;
    lampPos[i * 3 + 2] = p.z - r.z * 2.2 * side;
  }
  poles.instanceMatrix.needsUpdate = true;
  scene.add(poles);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(lampPos, 3));
  const glowMat = new THREE.PointsMaterial({
    size: 5.5, map: TEX.glow, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, color: 0xffd9a8, sizeAttenuation: true, opacity: 0.85,
  });
  scene.add(new THREE.Points(g, glowMat));
}

/* ---------------- start / finish gantry ---------------- */
{
  const gantry = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1d2130, roughness: 0.6, metalness: 0.4 });
  const legGeo = new THREE.BoxGeometry(0.7, 8.2, 0.7);
  const left = new THREE.Mesh(legGeo, legMat);
  const rightLeg = new THREE.Mesh(legGeo, legMat);
  left.position.set(0, 4.1, -RAIL_OFF - 1.2);
  rightLeg.position.set(0, 4.1, RAIL_OFF + 1.2);
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(RAIL_OFF * 2 + 2.4, 2.6),
    new THREE.MeshStandardMaterial({ map: TEX.banner, emissive: 0xffffff, emissiveMap: TEX.banner, emissiveIntensity: 0.7, roughness: 0.7, side: THREE.DoubleSide })
  );
  banner.position.set(0, 7.4, 0);
  banner.rotation.y = Math.PI / 2;
  gantry.add(left, rightLeg, banner);
  left.castShadow = rightLeg.castShadow = true;

  // align gantry across the start line
  const c0 = center[0], r0 = right[0], t0 = tangent[0];
  const yaw = Math.atan2(t0.x, t0.z);
  gantry.position.copy(c0);
  gantry.rotation.y = yaw + Math.PI / 2;
  scene.add(gantry);

  // painted start line across the road
  const lineTex = makeCanvas(64, 64);
  const lg = lineTex.getContext('2d');
  lg.fillStyle = '#efece0'; lg.fillRect(0, 0, 64, 32);
  lg.fillStyle = '#22242c'; lg.fillRect(0, 32, 64, 32);
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF * 2, 2.4),
    new THREE.MeshStandardMaterial({ map: texFrom(lineTex, 8, 1, 4), roughness: 0.8 })
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = yaw;
  startLine.position.set(c0.x, 0.035, c0.z);
  scene.add(startLine);
}

/* ---------------- car ---------------- */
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
const carBody = new THREE.Group();   // holds visual tilt
car.add(carBody);
scene.add(car);

const paintMat = new THREE.MeshPhysicalMaterial({
  color: 0x2f6fd0, metalness: 0.68, roughness: 0.20,
  clearcoat: 1.0, clearcoatRoughness: 0.10, envMapIntensity: 1.15,
});
const darkMat = new THREE.MeshStandardMaterial({ color: 0x14161d, roughness: 0.55, metalness: 0.4 });
const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x0a1524, metalness: 0.1, roughness: 0.06, transparent: true, opacity: 0.62,
  envMapIntensity: 1.6, clearcoat: 1.0,
});
const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcfd6e2, roughness: 0.18, metalness: 1.0 });

// chassis
const chassis = new THREE.Mesh(roundedBox(1.86, 0.46, 4.28, 0.20, 5), paintMat);
chassis.position.y = 0.62;
chassis.castShadow = Q.shadow > 0;
carBody.add(chassis);

// lower splitter / skirt
const skirt = new THREE.Mesh(roundedBox(1.92, 0.18, 4.0, 0.07, 3), darkMat);
skirt.position.y = 0.40;
carBody.add(skirt);

// cabin
const cabin = new THREE.Mesh(roundedBox(1.60, 0.44, 2.16, 0.20, 5), glassMat);
cabin.position.set(0, 1.02, -0.12);
carBody.add(cabin);

// roof panel
const roof = new THREE.Mesh(roundedBox(1.44, 0.10, 1.62, 0.05, 3), paintMat);
roof.position.set(0, 1.235, -0.16);
roof.castShadow = Q.shadow > 0;
carBody.add(roof);

// hood + rear deck details
const hood = new THREE.Mesh(roundedBox(1.5, 0.06, 1.15, 0.03, 3), paintMat);
hood.position.set(0, 0.87, 1.32);
carBody.add(hood);
const vent = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.03, 0.22), darkMat);
vent.position.set(0, 0.905, 1.05);
carBody.add(vent);

// rear wing
const wingMat = darkMat;
const wingPlane = new THREE.Mesh(roundedBox(1.66, 0.07, 0.42, 0.03, 3), wingMat);
wingPlane.position.set(0, 1.12, -1.86);
carBody.add(wingPlane);
const wingPostL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.12), wingMat);
const wingPostR = wingPostL.clone();
wingPostL.position.set(-0.6, 0.98, -1.86);
wingPostR.position.set(0.6, 0.98, -1.86);
carBody.add(wingPostL, wingPostR);

// lights
const headMat = new THREE.MeshStandardMaterial({
  color: 0xfff3d6, emissive: 0xfff0c8, emissiveIntensity: 2.6, roughness: 0.3,
});
const tailMat = new THREE.MeshStandardMaterial({
  color: 0x5a0a10, emissive: 0xff2233, emissiveIntensity: 1.6, roughness: 0.4,
});
const headL = new THREE.Mesh(roundedBox(0.44, 0.12, 0.10, 0.04, 2), headMat);
const headR = headL.clone();
headL.position.set(-0.58, 0.72, 2.13);
headR.position.set(0.58, 0.72, 2.13);
carBody.add(headL, headR);

const tailBar = new THREE.Mesh(roundedBox(1.30, 0.11, 0.08, 0.03, 2), tailMat);
tailBar.position.set(0, 0.78, -2.14);
carBody.add(tailBar);

// glow sprites (cheap stand-in for bloom)
function glowSprite(color, size, opacity) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: TEX.glow, color, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity,
  }));
  s.scale.set(size, size, 1);
  return s;
}
const headGlowL = glowSprite(0xffe7bd, 2.2, 0.85);
const headGlowR = glowSprite(0xffe7bd, 2.2, 0.85);
headGlowL.position.set(-0.58, 0.72, 2.22);
headGlowR.position.set(0.58, 0.72, 2.22);
carBody.add(headGlowL, headGlowR);
const tailGlow = glowSprite(0xff3b4d, 2.6, 0.7);
tailGlow.position.set(0, 0.78, -2.22);
carBody.add(tailGlow);

// wheels
const tyreMat = new THREE.MeshStandardMaterial({ color: 0x0f1114, roughness: 0.92, metalness: 0.0 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xa9b4c6, roughness: 0.28, metalness: 0.95 });
const wheels = [];
const steerGroups = [];
const WHEEL_R = 0.42;
function makeWheel() {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.32, 18, 1), tyreMat);
  tyre.rotation.z = Math.PI / 2;
  tyre.castShadow = Q.shadow > 0;
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R * 0.62, WHEEL_R * 0.62, 0.34, 12, 1), rimMat);
  rim.rotation.z = Math.PI / 2;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R * 0.16, WHEEL_R * 0.16, 0.36, 8, 1), darkMat);
  hub.rotation.z = Math.PI / 2;
  g.add(tyre, rim, hub);
  return g;
}
const wheelPos = [
  [-0.94, 0.42, 1.42], [0.94, 0.42, 1.42],
  [-0.96, 0.42, -1.46], [0.96, 0.42, -1.46],
];
wheelPos.forEach((p, i) => {
  const holder = new THREE.Group();
  holder.position.set(p[0], p[1], p[2]);
  const w = makeWheel();
  holder.add(w);
  carBody.add(holder);
  wheels.push(w);
  if (i < 2) steerGroups.push(holder);
});

// headlight pool on the tarmac (cheap stand-in for real headlights)
{
  const c = makeCanvas(128, 256), g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 46, 5, 64, 120, 126);
  grd.addColorStop(0, 'rgba(255,242,214,0.95)');
  grd.addColorStop(0.3, 'rgba(255,226,172,0.42)');
  grd.addColorStop(0.7, 'rgba(255,205,145,0.12)');
  grd.addColorStop(1, 'rgba(255,195,135,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 20),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 })
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.06, 10.5);
  car.add(pool);
}

// contact shadow blob under the car (keeps it grounded when shadows are off)
{
  const c = makeCanvas(128, 128), g2 = c.getContext('2d');
  const grd = g2.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g2.fillStyle = grd; g2.fillRect(0, 0, 128, 128);
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 5.0),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.85 })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.012;
  car.add(blob);
}

/* ---------------- state ---------------- */
const MAXV = 76;                 // m/s  (~274 km/h)
const LAPS = 3;
const S = {
  pos: new THREE.Vector2(center[0].x, center[0].z),
  vel: new THREE.Vector2(0, 0),
  heading: Math.atan2(tangent[0].x, tangent[0].z),
  along: 0, steer: 0, steerIn: 0, throttle: 0, brake: 0,
  offroad: false, idx: 0, lateral: 0, progress: 0,
  lap: 1, running: false, finished: false,
  lapStart: 0, clock: 0, best: null, total: 0,
};

function resetCar() {
  S.pos.set(center[0].x, center[0].z);
  S.vel.set(0, 0);
  S.heading = Math.atan2(tangent[0].x, tangent[0].z);
  S.along = 0; S.steer = 0; S.steerIn = 0; S.offroad = false;
  S.idx = 0; S.lateral = 0; S.progress = 0; S.lap = 1;
  S.lapStart = 0; S.clock = 0; S.total = 0; S.best = null;
  S.running = false; S.finished = false;
}

/* ---------------- input ---------------- */
const keys = { left: false, right: false, gas: false, brake: false };
const touch = { left: false, right: false, gas: false, brake: false };
let debugInput = null;

function readInput() {
  const left = keys.left || touch.left;
  const right = keys.right || touch.right;
  S.steerIn = (right ? 1 : 0) - (left ? 1 : 0);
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
  if (['arrowleft', 'a', 'q'].includes(k)) keys.left = true;
  else if (['arrowright', 'd'].includes(k)) keys.right = true;
  else if (['arrowup', 'w', 'z'].includes(k)) keys.gas = true;
  else if (['arrowdown', 's', ' '].includes(k)) keys.brake = true;
  else if (k === 'r') { if (S.running) { resetToTrack(); } }
  else if (k === 'm') toggleMute();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
}, { passive: false });
window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowleft', 'a', 'q'].includes(k)) keys.left = false;
  else if (['arrowright', 'd'].includes(k)) keys.right = false;
  else if (['arrowup', 'w', 'z'].includes(k)) keys.gas = false;
  else if (['arrowdown', 's', ' '].includes(k)) keys.brake = false;
});

function bindTouchButton(id, prop) {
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
bindTouchButton('btnLeft', 'left');
bindTouchButton('btnRight', 'right');
bindTouchButton('btnGas', 'gas');
bindTouchButton('btnBrake', 'brake');

// drag-to-steer anywhere on the canvas (thumb steering)
let dragStart = null;
canvas.addEventListener('pointerdown', (e) => { dragStart = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointermove', (e) => {
  if (!dragStart) return;
  const dx = e.clientX - dragStart.x;
  if (Math.abs(dx) > 18) { touch.left = dx < 0; touch.right = dx > 0; }
});
canvas.addEventListener('pointerup', () => { dragStart = null; touch.left = touch.right = false; });
canvas.addEventListener('pointercancel', () => { dragStart = null; touch.left = touch.right = false; });

/* ---------------- engine sound (synthesised, no audio files) ---------------- */
let audio = null, muted = false;
function initAudio() {
  if (audio) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    const ctx = new AC();
    const master = ctx.createGain(); master.gain.value = 0.0001; master.connect(ctx.destination);
    const osc1 = ctx.createOscillator(); osc1.type = 'sawtooth';
    const osc2 = ctx.createOscillator(); osc2.type = 'square';
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900; filt.Q.value = 5;
    const gain = ctx.createGain(); gain.gain.value = 0.055;
    osc1.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(master);
    osc1.start(); osc2.start();
    audio = { ctx, master, osc1, osc2, filt };
  } catch (err) { audio = null; }
}
function toggleMute() {
  muted = !muted;
  if (audio) audio.master.gain.setTargetAtTime(muted ? 0.0001 : 0.5, audio.ctx.currentTime, 0.08);
}
function updateAudio() {
  if (!audio) return;
  const r = clamp(Math.abs(S.along) / MAXV, 0, 1);
  const t = audio.ctx.currentTime;
  audio.osc1.frequency.setTargetAtTime(52 + r * 210, t, 0.06);
  audio.osc2.frequency.setTargetAtTime(26 + r * 105, t, 0.06);
  audio.filt.frequency.setTargetAtTime(420 + r * 2600, t, 0.08);
  audio.master.gain.setTargetAtTime(muted ? 0.0001 : (S.running ? 0.42 : 0.08), t, 0.15);
}

/* ---------------- physics ---------------- */
const dir2 = new THREE.Vector2();
const right2 = new THREE.Vector2();

function nearestIndex(x, z, hint) {
  let best = hint, bestD = Infinity;
  for (let o = -46; o <= 46; o++) {
    const k = (hint + o + SEG) % SEG;
    const c = center[k];
    const dx = c.x - x, dz = c.z - z;
    const d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
}

function resetToTrack() {
  const k = S.idx;
  S.pos.set(center[k].x, center[k].z);
  S.heading = Math.atan2(tangent[k].x, tangent[k].z);
  S.vel.set(0, 0); S.along = 0;
}

function stepPhysics(dt) {
  const h = S.heading;
  dir2.set(Math.sin(h), Math.cos(h));
  right2.set(-Math.cos(h), Math.sin(h));

  let along = S.vel.dot(dir2);
  let lat = S.vel.dot(right2);

  const taper = 1 - clamp(along / MAXV, 0, 1) * 0.80;
  if (S.throttle) along += 27 * taper * dt * (S.offroad ? 0.55 : 1);
  if (S.brake) {
    if (along > 0.6) along -= 48 * dt;
    else along -= 11 * dt;
  }
  along -= along * (0.30 + (S.offroad ? 1.7 : 0)) * dt;
  along = clamp(along, -13, MAXV * (S.offroad ? 0.52 : 1));

  const grip = S.offroad ? 4.4 : 9.8;
  const steerRate = 1.82 / (1 + Math.abs(along) * 0.052);
  const dirSign = along < -0.6 ? -1 : 1;
  S.heading -= S.steer * steerRate * dt * dirSign;

  const nh = S.heading;
  dir2.set(Math.sin(nh), Math.cos(nh));
  right2.set(-Math.cos(nh), Math.sin(nh));
  lat *= Math.exp(-grip * dt);
  lat = clamp(lat, -18, 18);
  S.vel.copy(dir2).multiplyScalar(along).addScaledVector(right2, lat);
  S.pos.addScaledVector(S.vel, dt);
  S.along = along;

  // track relations
  const prevIdx = S.idx;
  S.idx = nearestIndex(S.pos.x, S.pos.y, S.idx);
  const c = center[S.idx], r = right[S.idx];
  const dx = S.pos.x - c.x, dz = S.pos.y - c.z;
  S.lateral = dx * r.x + dz * r.z;
  S.offroad = Math.abs(S.lateral) > ROAD_HALF + 0.4;

  // wall: slide along the barrier instead of stopping dead
  const limit = RAIL_OFF - 0.9;
  if (Math.abs(S.lateral) > limit) {
    const sgn = Math.sign(S.lateral);
    const push = Math.abs(S.lateral) - limit;
    const nx = r.x * sgn, nz = r.z * sgn;
    S.pos.x -= nx * push;
    S.pos.y -= nz * push;
    const vn = S.vel.x * nx + S.vel.y * nz;
    if (vn > 0) { S.vel.x -= nx * vn * 1.1; S.vel.y -= nz * vn * 1.1; }
    S.vel.multiplyScalar(1 - 0.85 * dt);
    S.along = S.vel.dot(dir2);
    shake = Math.min(1, shake + 0.35);
  }

  // lap progress
  let d = S.idx - prevIdx;
  if (d > SEG / 2) d -= SEG;
  if (d < -SEG / 2) d += SEG;
  S.progress += d;
  const crossed = prevIdx > SEG * 0.82 && S.idx < SEG * 0.18;
  if (crossed && S.progress > SEG * 0.8) {
    const lapTime = S.clock - S.lapStart;
    if (S.lap >= 1) {
      if (S.best === null || lapTime < S.best) S.best = lapTime;
      S.total = S.clock;
    }
    S.progress = 0;
    S.lapStart = S.clock;
    S.lap++;
    if (S.lap > LAPS) finishRace();
    else flashCountdown(String(S.lap - 1), true);
  }
}

/* ---------------- camera ---------------- */
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
let shake = 0;
let bodyRoll = 0, bodyPitch = 0;

function setFov() {
  const aspect = window.innerWidth / window.innerHeight;
  const speed01 = clamp(Math.abs(S.along) / MAXV, 0, 1);
  const targetH = (aspect < 1 ? 60 : 74) + speed01 * 11;
  const v = 2 * Math.atan(Math.tan((targetH * Math.PI) / 360) / aspect) * (180 / Math.PI);
  camera.fov = lerp(camera.fov, clamp(v, 40, 86), 0.12);
  camera.updateProjectionMatrix();
}

function updateCamera(dt) {
  const h = S.heading;
  const dirX = Math.sin(h), dirZ = Math.cos(h);
  const speed01 = clamp(Math.abs(S.along) / MAXV, 0, 1);
  const back = 6.5 + speed01 * 1.7;
  const height = 2.85 + speed01 * 0.28;
  const wantX = S.pos.x - dirX * back;
  const wantZ = S.pos.y - dirZ * back;
  const k = 1 - Math.exp(-8.5 * dt);
  camPos.x = lerp(camPos.x, wantX, k);
  camPos.y = lerp(camPos.y, height, k);
  camPos.z = lerp(camPos.z, wantZ, k);

  shake = Math.max(0, shake - dt * 2.2);
  const jitter = (S.offroad ? 0.10 : 0.02) * (0.4 + speed01) + shake * 0.18;
  camera.position.set(
    camPos.x + Math.sin(S.clock * 41) * jitter,
    camPos.y + Math.sin(S.clock * 33) * jitter * 0.7,
    camPos.z + Math.cos(S.clock * 37) * jitter
  );
  const lookX = S.pos.x + dirX * 9.0;
  const lookZ = S.pos.y + dirZ * 9.0;
  const kl = 1 - Math.exp(-10 * dt);
  camLook.x = lerp(camLook.x, lookX, kl);
  camLook.y = lerp(camLook.y, 1.25, kl);
  camLook.z = lerp(camLook.z, lookZ, kl);
  camera.lookAt(camLook);
  camera.rotateZ(-S.steer * 0.016 - bodyRoll * 0.5);
  setFov();
}

/* ---------------- car visuals ---------------- */
function updateCarVisual(dt) {
  car.position.set(S.pos.x, 0, S.pos.y);
  car.rotation.y = S.heading;

  const speed01 = clamp(Math.abs(S.along) / MAXV, 0, 1);
  const targetRoll = -S.steer * speed01 * 0.055;
  const accel = S.throttle ? -0.022 : (S.brake ? 0.03 : 0);
  bodyRoll = lerp(bodyRoll, targetRoll, 1 - Math.exp(-6 * dt));
  bodyPitch = lerp(bodyPitch, accel, 1 - Math.exp(-5 * dt));
  carBody.rotation.z = bodyRoll;
  carBody.rotation.x = bodyPitch;
  carBody.position.y = Math.sin(S.clock * 12) * 0.008 * (0.3 + speed01) + (S.offroad ? Math.sin(S.clock * 47) * 0.012 : 0);

  for (const w of wheels) w.rotation.x -= (S.along / WHEEL_R) * dt;
  for (const g of steerGroups) g.rotation.y = -S.steer * 0.42;

  const braking = S.brake > 0 && S.along > 1;
  tailMat.emissiveIntensity = braking ? 4.2 : 1.5;
  tailGlow.material.opacity = braking ? 1.0 : 0.55;
  tailGlow.scale.setScalar(braking ? 3.4 : 2.4);

  // headlight glow tracks the sun going down
  headGlowL.material.opacity = headGlowR.material.opacity = 0.75;
}

/* ---------------- HUD ---------------- */
const el = (id) => document.getElementById(id);
const hudEls = {
  lapNo: el('lapNo'), lapTime: el('lapTime'), bestTime: el('bestTime'),
  speedVal: el('speedVal'), gauge: el('gaugeBar'), speedfx: el('speedfx'),
  map: el('map'), countdown: el('countdown'), hint: el('hint'),
  hud: el('hud'), start: el('start'), finish: el('finish'),
};
const GaugeLen = 2 * Math.PI * 42;
const GaugeArc = GaugeLen * 0.75;
if (hudEls.gauge) {
  hudEls.gauge.style.strokeDasharray = `${GaugeArc} ${GaugeLen}`;
  hudEls.gauge.style.strokeDashoffset = `${GaugeArc}`;
}

function fmtTime(t) {
  if (t === null || t === undefined || !isFinite(t)) return '--:--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

// minimap backdrop
const mapCtx = hudEls.map ? hudEls.map.getContext('2d') : null;
const mapBg = document.createElement('canvas');
mapBg.width = mapBg.height = 180;
const mapScale = { s: 1, ox: 0, oz: 0 };
if (mapCtx) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const c of center) {
    minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x);
    minZ = Math.min(minZ, c.z); maxZ = Math.max(maxZ, c.z);
  }
  const pad = 16;
  const s = Math.min((180 - pad * 2) / (maxX - minX), (180 - pad * 2) / (maxZ - minZ));
  mapScale.s = s;
  mapScale.ox = (180 - (maxX - minX) * s) / 2 - minX * s;
  mapScale.oz = (180 - (maxZ - minZ) * s) / 2 - minZ * s;
  const g = mapBg.getContext('2d');
  g.clearRect(0, 0, 180, 180);
  g.lineJoin = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.16)';
  g.lineWidth = 9;
  g.beginPath();
  for (let i = 0; i <= SEG; i += 4) {
    const c = center[i % SEG];
    const x = c.x * s + mapScale.ox, y = c.z * s + mapScale.oz;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.closePath(); g.stroke();
  g.strokeStyle = 'rgba(255,176,58,0.55)';
  g.lineWidth = 2.5;
  g.stroke();
}

function drawMap() {
  if (!mapCtx) return;
  mapCtx.clearRect(0, 0, 180, 180);
  mapCtx.drawImage(mapBg, 0, 0);
  const x = S.pos.x * mapScale.s + mapScale.ox;
  const y = S.pos.y * mapScale.s + mapScale.oz;
  mapCtx.beginPath();
  mapCtx.arc(x, y, 6.5, 0, TAU);
  mapCtx.fillStyle = '#52e6d3';
  mapCtx.shadowColor = 'rgba(82,230,211,0.9)';
  mapCtx.shadowBlur = 12;
  mapCtx.fill();
  mapCtx.shadowBlur = 0;
  const sx = center[0].x * mapScale.s + mapScale.ox;
  const sy = center[0].z * mapScale.s + mapScale.oz;
  mapCtx.fillStyle = 'rgba(255,176,58,0.95)';
  mapCtx.fillRect(sx - 4, sy - 4, 8, 8);
}

let hudAcc = 0, mapAcc = 0;
function updateHud(dt) {
  const speed01 = clamp(Math.abs(S.along) / MAXV, 0, 1);
  if (hudEls.gauge) hudEls.gauge.style.strokeDashoffset = `${GaugeArc * (1 - speed01)}`;
  if (hudEls.speedfx) hudEls.speedfx.style.opacity = S.running ? `${(speed01 * speed01 * 0.5).toFixed(3)}` : '0';

  hudAcc += dt; mapAcc += dt;
  if (hudAcc > 0.06) {
    hudAcc = 0;
    if (hudEls.speedVal) hudEls.speedVal.textContent = String(Math.round(Math.abs(S.along) * 3.6));
    if (hudEls.lapNo) hudEls.lapNo.textContent = String(Math.min(S.lap, LAPS));
    if (hudEls.lapTime) hudEls.lapTime.textContent = fmtTime(S.running ? S.clock - S.lapStart : 0);
    if (hudEls.bestTime) hudEls.bestTime.textContent = fmtTime(S.best);
  }
  if (mapAcc > 0.05) { mapAcc = 0; drawMap(); }
}

function flashCountdown(text) {
  if (!hudEls.countdown) return;
  hudEls.countdown.textContent = text;
  hudEls.countdown.classList.remove('pop');
  void hudEls.countdown.offsetWidth;
  hudEls.countdown.classList.add('pop');
}

/* ---------------- race flow ---------------- */
let cdTimer = null;
function startRace() {
  resetCar();
  camPos.set(S.pos.x - Math.sin(S.heading) * 8, 3.1, S.pos.y - Math.cos(S.heading) * 8);
  camLook.set(S.pos.x + Math.sin(S.heading) * 9, 1.2, S.pos.y + Math.cos(S.heading) * 9);
  hudEls.start.classList.add('hidden');
  hudEls.finish.classList.add('hidden');
  hudEls.hud.classList.remove('hidden');
  initAudio();
  if (audio && audio.ctx.state === 'suspended') audio.ctx.resume();
  S.clock = 0; S.lapStart = 0; S.lap = 1; S.finished = false; S.progress = 0;
  const seq = ['3', '2', '1', 'انطلق'];
  let i = 0;
  clearTimeout(cdTimer);
  const next = () => {
    if (i < seq.length) {
      flashCountdown(seq[i]);
      if (i === seq.length - 1) { S.running = true; S.clock = 0; S.lapStart = 0; }
      i++;
      cdTimer = setTimeout(next, i === seq.length ? 700 : 620);
    }
  };
  next();
  if (hudEls.hint) {
    hudEls.hint.style.opacity = '1';
    setTimeout(() => { if (hudEls.hint) hudEls.hint.style.opacity = '0'; }, 5200);
  }
}

function finishRace() {
  S.running = false;
  S.finished = true;
  S.total = S.clock;
  if (el('fBest')) el('fBest').textContent = fmtTime(S.best);
  if (el('fTotal')) el('fTotal').textContent = fmtTime(S.total);
  hudEls.finish.classList.remove('hidden');
}

/* ---------------- boot ---------------- */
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

el('startBtn').addEventListener('click', startRace);
el('againBtn').addEventListener('click', startRace);
if (el('loading')) el('loading').textContent = IS_TOUCH ? 'لمس الشاشة للسواقة' : 'الأسهم للسواقة';

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', onResize);
onResize();

let paused = false;
document.addEventListener('visibilitychange', () => { paused = document.hidden; });

resetCar();
camPos.set(center[0].x - Math.sin(S.heading) * 8, 3.1, center[0].z - Math.cos(S.heading) * 8);
camLook.set(center[0].x, 1.2, center[0].z);

let last = performance.now();
let frames = 0, fpsAcc = 0;
window.__crush = {
  S, camera, renderer, scene, center, right, SEG, ROAD_HALF, MAXV, LAPS,
  setInput: (o) => { debugInput = o; },
  freeze: (v) => { paused = !!v; },
  startRace,
  sim: (sec, doRender = true) => {
    const dt = 1 / 60;
    const n = Math.max(1, Math.round(sec * 60));
    for (let i = 0; i < n; i++) {
      readInput();
      S.steer = lerp(S.steer, S.steerIn, 1 - Math.exp(-13 * dt));
      if (S.running) { S.clock += dt; stepPhysics(dt); }
      updateCarVisual(dt);
    }
    if (!doRender) return { speed: Math.abs(S.along) * 3.6, lap: S.lap, offroad: S.offroad, best: S.best };
    updateCamera(0.5);
    updateHud(0.06);
    sun.position.set(S.pos.x + SUN_DIR.x * 95, SUN_DIR.y * 95 + 40, S.pos.y + SUN_DIR.z * 95);
    sun.target.position.set(S.pos.x, 0, S.pos.y);
    skyDome.position.set(camera.position.x, 0, camera.position.z);
    renderer.render(scene, camera);
    return { speed: Math.abs(S.along) * 3.6, lap: S.lap, offroad: S.offroad, best: S.best };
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
  updateHud(dt);
  updateAudio();

  sun.position.set(S.pos.x + SUN_DIR.x * 95, SUN_DIR.y * 95 + 40, S.pos.y + SUN_DIR.z * 95);
  sun.target.position.set(S.pos.x, 0, S.pos.y);
  sun.target.updateMatrixWorld();
  skyDome.position.set(camera.position.x, 0, camera.position.z);

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
