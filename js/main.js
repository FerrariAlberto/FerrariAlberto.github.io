import * as THREE from '../vendor/three.module.min.js';
import { EXHIBITS, PROFILE_FULL, PROFILE_SHORT } from './exhibits.js';

const MAX_PR = 1.5;
const LIM = 35 * Math.PI / 180;
const STEP = 4.8;
const WALL_X = 2.18;
const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DOLLY = reduce ? 0.01 : 1.2;

const works = await fetch(new URL('./works.json', import.meta.url)).then((r) => r.json());

const canvas = $('#scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
} catch (e) {
  $('#nogl').hidden = false;
  $('#enter').hidden = true;
  throw e;
}
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x07060a, 1);
let pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PR);
renderer.setPixelRatio(pixelRatio);
const gl = renderer.getContext();

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x1a0d08, 0.062);
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 48);

const skyC = document.createElement('canvas');
skyC.width = 4; skyC.height = 128;
const skyCtx = skyC.getContext('2d');
const skyTex = new THREE.CanvasTexture(skyC);
skyTex.colorSpace = THREE.SRGBColorSpace;
skyTex.magFilter = THREE.LinearFilter;
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(18, 18, 10),
  new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, depthWrite: false }),
);
scene.add(sky);

const unit = new THREE.PlaneGeometry(1, 1);
const boxG = new THREE.BoxGeometry(1, 1, 1);
function colorMat(hex, extra) {
  return new THREE.MeshBasicMaterial(Object.assign({ color: new THREE.Color(hex) }, extra || {}));
}
function slab(w, h, d, hex, x, y, z) {
  const m = new THREE.Mesh(boxG, colorMat(hex));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  scene.add(m);
  return m;
}
function plane(w, h, map, x, y, z, extra) {
  const m = new THREE.Mesh(unit, new THREE.MeshBasicMaterial(Object.assign({ map, side: THREE.DoubleSide }, extra || {})));
  m.scale.set(w, h, 1);
  m.position.set(x, y, z);
  m.rotation.y = -Math.PI / 2;
  scene.add(m);
  return m;
}
function colorPlane(w, h, hex, x, y, z) {
  const m = new THREE.Mesh(unit, colorMat(hex, { side: THREE.DoubleSide }));
  m.scale.set(w, h, 1);
  m.position.set(x, y, z);
  m.rotation.y = -Math.PI / 2;
  scene.add(m);
  return m;
}
function canvasTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function textTex(text, color, italic) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 256);
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  let size = italic ? 132 : 186;
  const font = (px) => `${italic ? 'italic ' : ''}700 ${px}px Georgia, Palatino, "Palatino Linotype", serif`;
  g.font = font(size);
  while (g.measureText(text).width > 980 && size > 42) { size -= 6; g.font = font(size); }
  g.fillText(text, 512, 136);
  return canvasTex(c);
}
function titleCard(project) {
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 720;
  const g = c.getContext('2d');
  g.fillStyle = project.palette.wall;
  g.fillRect(0, 0, 1280, 720);
  g.fillStyle = project.palette.accent;
  g.fillRect(0, 0, 26, 720);
  g.fillRect(0, 630, 1280, 90);
  g.fillStyle = project.palette.wall;
  g.font = '600 30px ui-monospace, Menlo, Consolas, monospace';
  g.fillText(String(project.wallCaption || project.studio).toUpperCase(), 52, 684);
  g.fillStyle = project.palette.ink;
  g.font = '700 84px Georgia, Palatino, serif';
  const words = project.short.split(' ');
  const lines = words.length > 2
    ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')]
    : [project.short];
  lines.forEach((ln, i) => {
    let size = 84;
    g.font = `700 ${size}px Georgia, Palatino, serif`;
    while (g.measureText(ln).width > 1160 && size > 40) { size -= 4; g.font = `700 ${size}px Georgia, Palatino, serif`; }
    g.fillText(ln, 64, 250 + i * 120);
  });
  g.fillStyle = project.palette.paper;
  g.font = 'italic 40px Georgia, Palatino, serif';
  g.fillText(project.studio, 64, 540);
  return canvasTex(c);
}
function motifTex(kind, color) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 768;
  const g = c.getContext('2d');
  g.fillStyle = color;
  const rect = (x, y, w, h) => g.fillRect(x, y, w, h);
  if (kind === 'pke') {
    g.beginPath(); g.arc(256, 280, 168, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(256, 280, 108, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = color;
    rect(234, 48, 44, 100);
    g.beginPath(); g.moveTo(150, 140); g.lineTo(362, 140); g.lineTo(256, 24); g.closePath(); g.fill();
    rect(210, 450, 92, 250);
  } else if (kind === 'digits') {
    g.font = '700 240px Georgia, serif'; g.textAlign = 'center';
    g.fillText('27', 256, 280); g.fillText('4', 256, 540);
  } else if (kind === 'redacted') {
    for (let i = 0; i < 7; i++) rect(48, 70 + i * 98, 416, 40);
  } else if (kind === 'blocks') {
    [[60, 70], [280, 70], [60, 290], [280, 290], [170, 500]].forEach(([x, y]) => rect(x, y, 160, 160));
  } else if (kind === 'diamond') {
    g.beginPath(); g.moveTo(256, 36); g.lineTo(470, 384); g.lineTo(256, 730); g.lineTo(42, 384); g.closePath(); g.fill();
  } else if (kind === 'sword') {
    rect(226, 36, 60, 470); rect(110, 470, 292, 40); rect(226, 510, 60, 190);
  } else if (kind === 'headset') {
    g.beginPath(); g.arc(256, 340, 150, 0, Math.PI * 2); g.fill();
    rect(30, 290, 90, 110); rect(392, 290, 90, 110);
  } else if (kind === 'tank') {
    rect(40, 340, 432, 130); rect(150, 210, 230, 140);
    g.beginPath(); g.arc(130, 500, 64, 0, 7); g.fill();
    g.beginPath(); g.arc(380, 500, 64, 0, 7); g.fill();
  } else if (kind === 'fence') {
    for (let i = 0; i < 6; i++) rect(46 + i * 76, 60, 30, 640);
    rect(36, 170, 440, 28); rect(36, 430, 440, 28);
  } else if (kind === 'tower') {
    rect(150, 240, 212, 480);
    g.beginPath(); g.moveTo(110, 250); g.lineTo(256, 40); g.lineTo(402, 250); g.closePath(); g.fill();
  } else if (kind === 'film') {
    rect(76, 70, 360, 620);
    g.globalCompositeOperation = 'destination-out';
    rect(130, 140, 252, 190); rect(130, 400, 252, 190);
  } else if (kind === 'name') {
    g.beginPath(); g.moveTo(256, 20); g.lineTo(480, 740); g.lineTo(32, 740); g.closePath(); g.fill();
  } else {
    g.beginPath(); g.moveTo(80, 40); g.lineTo(460, 180); g.lineTo(400, 720); g.lineTo(40, 560); g.closePath(); g.fill();
  }
  return canvasTex(c);
}

const fsScene = new THREE.Scene();
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
fsScene.add(fsMesh);
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const wrapFrag = (user) => `varying vec2 vUv; uniform float uTime;\n${user}\nvoid main(){ gl_FragColor = mainImage(vUv, uTime); }`;
const GL_HEAD = '#version 300 es\nprecision highp float;\nin vec2 vUv; uniform float uTime; out vec4 fragColor;\n';
const GL_HEAD_LINES = GL_HEAD.split('\n').length - 1;
function checkGLSL(user) {
  const sh = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(sh, GL_HEAD + user + '\nvoid main(){ fragColor = mainImage(vUv, uTime); }');
  gl.compileShader(sh);
  const ok = gl.getShaderParameter(sh, gl.COMPILE_STATUS);
  const log = ok ? '' : gl.getShaderInfoLog(sh).replace(/ERROR: \d+:(\d+):/g, (m, n) => `line ${Math.max(1, n - GL_HEAD_LINES)}:`);
  gl.deleteShader(sh);
  return { ok, log };
}
function makeMaterial(src) {
  return new THREE.ShaderMaterial({
    vertexShader: QUAD_VS,
    fragmentShader: wrapFrag(src),
    uniforms: { uTime: { value: 0 } },
    depthTest: false,
    depthWrite: false,
  });
}
const VAT = `float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
vec4 mainImage(vec2 uv, float t) {
  vec2 g = uv * vec2(10.0, 6.0);
  vec2 id = floor(g);
  float n = hash(id);
  vec2 f = fract(g) - 0.5;
  f += (n - 0.5) * vec2(0.28, 0.4) * sin(t * 0.7 + n * 6.0);
  float d = max(abs(f.x), abs(f.y));
  float shard = smoothstep(0.5, 0.34, d);
  vec3 col = mix(vec3(0.04, 0.0, 0.01), vec3(0.9, 0.07, 0.09), shard);
  col *= 0.4 + 0.75 * n;
  col *= mix(0.12, 1.0, step(0.38, abs(fract(uv.y * 12.0) - 0.5)));
  col += (1.0 - smoothstep(0.0, 0.12, abs(d - 0.34))) * vec3(1.0, 0.3, 0.22) * 0.45;
  return vec4(col, 1.0);
}`;
const screenById = {};
const screens = [];
function makeScreen(id, src, w, h) {
  const rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  rt.texture.minFilter = THREE.LinearFilter;
  rt.texture.magFilter = THREE.LinearFilter;
  const rec = { id, src0: src, src, mat: makeMaterial(src), rt, zs: [] };
  screenById[id] = rec;
  screens.push(rec);
  return rec;
}
EXHIBITS.forEach((ex) => makeScreen(ex.id, ex.src, 384, 384));
makeScreen('vat', VAT, 512, 288);

let bloomOn = !params.has('nobloom');
const passScene = new THREE.Scene();
const passCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const passQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
passScene.add(passQuad);
const extractMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.84 } },
  vertexShader: QUAD_VS,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uThreshold;
    void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      gl_FragColor = vec4(c * smoothstep(uThreshold, 1.0, l), 1.0); }`,
});
const blurMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false,
  uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1, 0) }, uRes: { value: new THREE.Vector2(8, 8) } },
  vertexShader: QUAD_VS,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uDir; uniform vec2 uRes;
    void main(){ vec2 px = uDir / uRes; vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227;
      c += texture2D(tDiffuse, vUv + px * 1.4).rgb * 0.316; c += texture2D(tDiffuse, vUv - px * 1.4).rgb * 0.316;
      c += texture2D(tDiffuse, vUv + px * 3.2).rgb * 0.07; c += texture2D(tDiffuse, vUv - px * 3.2).rgb * 0.07;
      gl_FragColor = vec4(c, 1.0); }`,
});
const addMat = new THREE.ShaderMaterial({
  depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending,
  uniforms: { tDiffuse: { value: null }, uStrength: { value: 0.65 } },
  vertexShader: QUAD_VS,
  fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uStrength;
    void main(){ gl_FragColor = vec4(texture2D(tDiffuse, vUv).rgb * uStrength, 1.0); }`,
});
let halfA, halfB, halfS;
function allocHalf() {
  const w = Math.max(2, Math.floor(renderer.domElement.width / 2));
  const h = Math.max(2, Math.floor(renderer.domElement.height / 2));
  if (halfA && halfA.width === w && halfA.height === h) return;
  halfA?.dispose(); halfB?.dispose(); halfS?.dispose();
  const opt = { depthBuffer: false };
  halfS = new THREE.WebGLRenderTarget(w, h, opt);
  halfA = new THREE.WebGLRenderTarget(w, h, opt);
  halfB = new THREE.WebGLRenderTarget(w, h, opt);
  blurMat.uniforms.uRes.value.set(w, h);
}
function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
  camera.fov = camera.aspect < 0.85 ? 50 : 42;
  camera.updateProjectionMatrix();
  allocHalf();
}
addEventListener('resize', resize);
resize();

const stops = [];
const posters = [];
const pick = [];
let cursor = 0;
function pushStop(spec) {
  const dist = spec.dist || 2.2;
  spec.pos = new THREE.Vector3(WALL_X - dist, 1.58, spec.z);
  spec.look = new THREE.Vector3(WALL_X - 0.2, spec.lookY ?? 1.62, spec.z);
  spec.focus = spec.focus || {
    pos: new THREE.Vector3(WALL_X - 1.2, 1.5, spec.z),
    look: new THREE.Vector3(WALL_X - 0.15, spec.lookY ?? 1.5, spec.z),
  };
  stops.push(spec);
}
function bayShell(z, pal, len) {
  slab(0.12, 3.5, len, pal.wall, WALL_X + 0.1, 1.7, z);
  slab(0.08, 0.1, len, pal.accent, WALL_X + 0.02, 0.1, z);
  slab(0.28, 2.8, 0.18, pal.paper, 1.15, 1.4, z - len * 0.38);
  slab(0.18, 1.9, 0.18, pal.accent, 1.35, 0.95, z + len * 0.4);
}
function tag(mesh, data) {
  mesh.userData = data;
  pick.push(mesh);
  return mesh;
}

{
  const z = cursor; cursor += STEP + 0.4;
  const pal = { fog: '#1a0d08', wall: '#2a160e', accent: '#ffb15a', ink: '#fff8ee', paper: '#f3d8b4' };
  bayShell(z, pal, 3.8);
  plane(1.35, 2.3, motifTex('name', pal.accent), WALL_X - 0.02, 1.55, z, { alphaTest: 0.2 });
  tag(plane(0.9, 0.38, textTex('ALBERTO', pal.ink), WALL_X - 0.1, 2.32, z, { alphaTest: 0.18 }), { kind: 'profile', stop: stops.length });
  tag(plane(0.94, 0.42, textTex('FERRARI', pal.ink), WALL_X - 0.12, 1.86, z, { alphaTest: 0.18 }), { kind: 'profile', stop: stops.length });
  tag(plane(0.82, 0.16, textTex('LEAD TECHNICAL ARTIST', pal.paper, true), WALL_X - 0.1, 1.5, z, { alphaTest: 0.18 }), { kind: 'profile', stop: stops.length });
  pushStop({ id: 'atrium', room: 'Atrium', name: 'Alberto Ferrari', kind: 'profile', z, pal, dist: 2.08, lookY: 1.78 });
}

works.forEach((project) => {
  const hero = !!project.hero;
  const z = cursor; cursor += hero ? STEP + 0.7 : STEP;
  const pal = project.palette;
  const idx = stops.length;
  bayShell(z, pal, hero ? 4.1 : 3.55);
  plane(hero ? 1.5 : 1.2, hero ? 2.4 : 2.05, motifTex(project.motif, pal.accent), WALL_X - 0.02, 1.5, z, { alphaTest: 0.2 });
  const titleY = 2.18;
  tag(plane(0.9, project.short.length > 14 ? 0.34 : 0.3, textTex(project.short, pal.ink), WALL_X - 0.1, titleY, z, { alphaTest: 0.15 }), { kind: 'work', stop: idx });
  const fw = hero ? 1.05 : 0.9;
  const fh = fw * 9 / 16;
  const frameY = 1.62;
  colorPlane(fw + 0.06, fh + 0.06, pal.accent, WALL_X - 0.06, frameY, z);
  let frame;
  if (project.id === 'unannounced') {
    frame = plane(fw, fh, screenById.vat.rt.texture, WALL_X - 0.12, frameY, z);
    screenById.vat.zs.push(z);
  } else {
    frame = plane(fw, fh, titleCard(project), WALL_X - 0.12, frameY, z);
    if (project.media[0]) posters.push({ stop: idx, url: project.media[0].poster, mesh: frame });
  }
  tag(frame, { kind: 'work', stop: idx });
  if (project.id === 'ghostbusters') {
    const mz = z - 0.78;
    colorPlane(0.34, 1.05, pal.ink, 1.55, 1.45, mz);
    const meter = plane(0.28, 0.92, screenById.sdf.rt.texture, 1.48, 1.45, mz);
    screenById.sdf.zs.push(z);
    tag(meter, { kind: 'work', stop: idx });
  }
  tag(plane(0.86, 0.13, textTex(project.wallCaption || project.studio, pal.paper, true), WALL_X - 0.1, frameY - fh / 2 - 0.14, z, { alphaTest: 0.15 }), { kind: 'work', stop: idx });
  pushStop({ id: project.id, room: 'Works Hall', name: project.short, kind: 'work', project, z, pal, dist: hero ? 1.95 : 2.1, lookY: 1.55 });
});

EXHIBITS.forEach((ex, n) => {
  const z = cursor; cursor += STEP;
  const pal = { fog: '#120a1c', wall: '#1c1030', accent: '#d2b4ff', ink: '#f6eeff', paper: '#e6d6ff' };
  const idx = stops.length;
  bayShell(z, pal, 3.6);
  tag(plane(0.9, 0.32, textTex(ex.title.toUpperCase(), pal.ink), WALL_X - 0.1, 2.2, z, { alphaTest: 0.15 }), { kind: 'shader', stop: idx, exhibit: ex.id });
  colorPlane(1.55, 1.55, pal.accent, WALL_X - 0.06, 1.35, z);
  const rec = screenById[ex.id];
  const frame = plane(1.42, 1.42, rec.rt.texture, WALL_X - 0.12, 1.35, z);
  rec.zs.push(z);
  tag(frame, { kind: 'shader', stop: idx, exhibit: ex.id });
  pushStop({ id: 'sh-' + ex.id, room: 'Shaders Lab', name: ex.title, kind: 'shader', exhibit: ex.id, z, pal, dist: 2.25, lookY: 1.62 });
});

{
  const z = cursor; cursor += STEP + 0.8;
  const pal = { fog: '#061412', wall: '#08241f', accent: '#5dffe1', ink: '#e9fff8', paper: '#c8fff0' };
  const idx = stops.length;
  bayShell(z, pal, 4.2);
  const flows = [
    { name: 'VAT', nodes: ['Maya', 'Houdini', 'VAT', 'Unreal'] },
    { name: 'FIGMA', nodes: ['Figma', 'Unity'] },
    { name: 'AGENTS', nodes: ['Request', 'Checks', 'Review', 'Release'] },
  ];
  flows.forEach((flow, fi) => {
    const zz = z + (fi - 1) * 0.4;
    tag(plane(0.38, 0.14, textTex(flow.name, pal.accent), WALL_X - 0.1, 2.28, zz, { alphaTest: 0.15 }), { kind: 'pipes', stop: idx });
    flow.nodes.forEach((name, ni) => {
      const y = 1.95 - ni * 0.42;
      colorPlane(0.4, 0.26, ni % 2 ? pal.accent : pal.paper, WALL_X - 0.06, y, zz);
      tag(plane(0.36, 0.18, textTex(name.toUpperCase(), '#10221c'), WALL_X - 0.12, y, zz, { alphaTest: 0.1 }), { kind: 'pipes', stop: idx });
      if (ni < flow.nodes.length - 1) slab(0.04, 0.12, 0.04, pal.accent, WALL_X - 0.16, y - 0.21, zz);
    });
  });
  pushStop({ id: 'pipes', room: 'Pipelines & AI', name: 'Pipelines & AI', kind: 'pipes', z, pal, dist: 3.15, lookY: 1.45 });
}

{
  const z = cursor; cursor += STEP;
  const pal = { fog: '#12121a', wall: '#1c1c28', accent: '#f0e2c4', ink: '#f7f1e4', paper: '#e6dcc4' };
  const idx = stops.length;
  bayShell(z, pal, 3.6);
  plane(1.1, 2.2, motifTex('tower', pal.accent), WALL_X - 0.02, 1.5, z, { alphaTest: 0.2 });
  const lines = [
    ['2018', 'Master VR · Caisteal'],
    ['2018', 'Master CG · Dolce Vita'],
    ['2019', 'Autodesk Maya'],
    ['2020', 'GGJ Best Game'],
  ];
  lines.forEach((ln, i) => {
    const y = 2.15 - i * 0.42;
    tag(plane(0.86, 0.34, textTex(ln[0] + '  ' + ln[1], pal.ink), WALL_X - 0.1, y, z, { alphaTest: 0.12 }), { kind: 'edu', stop: idx });
  });
  pushStop({ id: 'edu', room: 'Education & Awards', name: 'Education & Awards', kind: 'edu', z, pal, dist: 2.15, lookY: 1.55 });
}

{
  const z = cursor; cursor += STEP;
  const pal = { fog: '#0e0e10', wall: '#16161c', accent: '#f4efe4', ink: '#f4efe4', paper: '#d9d3c6' };
  const idx = stops.length;
  bayShell(z, pal, 3.8);
  ['CV', 'PDF', 'LINKEDIN'].forEach((word, i) => {
    const y = 2.15 - i * 0.55;
    colorPlane(0.96, 0.42, i === 1 ? pal.accent : '#2a2a30', WALL_X - 0.06, y, z);
    tag(plane(0.84, 0.3, textTex(word, i === 1 ? '#14120e' : pal.ink), WALL_X - 0.12, y, z, { alphaTest: 0.1 }), { kind: 'exit', stop: idx });
  });
  pushStop({ id: 'exit', room: 'Exit', name: 'CV, PDF, LinkedIn', kind: 'exit', z, pal, dist: 2.15, lookY: 1.6 });
}

slab(10, 0.06, cursor + 8, '#07060a', 1, -0.03, cursor * 0.45);
{
  const N = 480;
  const arr = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    arr[i * 3] = 0.55 + Math.random() * 1.15;
    arr[i * 3 + 1] = Math.random() * 3.2;
    arr[i * 3 + 2] = Math.random() * (cursor + 2) - 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const dust = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffe2c2, size: 0.028, transparent: true, opacity: 0.5, depthWrite: false, sizeAttenuation: true,
  }));
  scene.add(dust);
  scene.userData.dust = (dt) => {
    const p = geo.attributes.position;
    for (let i = 0; i < N; i++) {
      let y = p.getY(i) + dt * (0.04 + (i % 7) * 0.008);
      if (y > 3.3) y = 0.05;
      p.setY(i, y);
    }
    p.needsUpdate = true;
  };
}

const cA = new THREE.Color();
const cB = new THREE.Color();
const cTop = new THREE.Color();
const cBot = new THREE.Color();
function applyGrade(f) {
  const n = stops.length;
  const i = Math.max(0, Math.min(n - 1, Math.floor(f)));
  const t = i >= n - 1 ? 0 : Math.min(1, f - i);
  const j = Math.min(n - 1, i + 1);
  cA.set(stops[i].pal.fog); cB.set(stops[j].pal.fog);
  scene.fog.color.copy(cA).lerp(cB, t);
  cTop.set(stops[i].pal.accent).lerp(cB.set(stops[j].pal.accent), t);
  cBot.copy(scene.fog.color);
  const g = skyCtx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, cTop.getStyle());
  g.addColorStop(0.45, cBot.getStyle());
  g.addColorStop(1, '#07060a');
  skyCtx.fillStyle = g;
  skyCtx.fillRect(0, 0, 4, 128);
  skyTex.needsUpdate = true;
  renderer.setClearColor(scene.fog.color, 1);
}

function catmull(p0, p1, p2, p3, t, out) {
  const t2 = t * t; const t3 = t2 * t;
  out.set(
    0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    0.5 * ((2 * p1.z) + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3),
  );
  return out;
}
const samp = new THREE.Vector3();
function pointAt(key, f, out) {
  const n = stops.length;
  let i = Math.floor(f);
  let t = f - i;
  if (i >= n - 1) { i = n - 2; t = 1; }
  if (i < 0) { i = 0; t = 0; }
  const g = (k) => stops[Math.max(0, Math.min(n - 1, k))][key];
  return catmull(g(i - 1), g(i), g(i + 1), g(i + 2), t, out);
}

let index = 0;
let indexF = 0;
let mode = 'stop';
let moveU = 1;
let moveDur = DOLLY;
let fromF = 0;
let toF = 0;
const camPos = new THREE.Vector3();
const lookAtV = new THREE.Vector3();
const fromPos = new THREE.Vector3();
const fromLook = new THREE.Vector3();
const toPos = new THREE.Vector3();
const toLook = new THREE.Vector3();
let lookYaw = 0;
let lookPitch = 0;
let yawV = 0;
let pitchV = 0;
let draggingLook = false;
let started = false;
const up = new THREE.Vector3(0, 1, 0);
const dir = new THREE.Vector3();
const right = new THREE.Vector3();
const qYaw = new THREE.Quaternion();
const qPitch = new THREE.Quaternion();

function place(f) {
  pointAt('pos', f, camPos);
  pointAt('look', f, lookAtV);
}
place(0);
applyGrade(0);

function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2; }
function applyView() {
  camera.position.copy(camPos);
  dir.subVectors(lookAtV, camPos);
  if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
  dir.normalize();
  qYaw.setFromAxisAngle(up, lookYaw);
  dir.applyQuaternion(qYaw);
  right.crossVectors(dir, up);
  if (right.lengthSq() < 1e-6) right.set(0, 0, 1);
  right.normalize();
  qPitch.setFromAxisAngle(right, lookPitch);
  dir.applyQuaternion(qPitch);
  camera.up.copy(up);
  camera.lookAt(camPos.x + dir.x, camPos.y + dir.y, camPos.z + dir.z);
  sky.position.copy(camera.position);
}
function springLook(dt) {
  if (draggingLook) return;
  yawV += (-lookYaw * 90 - yawV * 11) * dt;
  pitchV += (-lookPitch * 90 - pitchV * 11) * dt;
  lookYaw = Math.max(-LIM, Math.min(LIM, lookYaw + yawV * dt));
  lookPitch = Math.max(-LIM, Math.min(LIM, lookPitch + pitchV * dt));
}
function syncHud() {
  const s = stops[index];
  $('#room').textContent = s.room;
  $('#stopname').textContent = s.name;
  $('#dots').querySelectorAll('button').forEach((b, i) => {
    b.classList.toggle('on', i === index);
    b.setAttribute('aria-current', i === index ? 'true' : 'false');
  });
}
const texLoader = new THREE.TextureLoader();
const asked = new Set();
function preload() {
  posters.forEach((rec) => {
    if (Math.abs(rec.stop - index) > 1 || asked.has(rec.url)) return;
    asked.add(rec.url);
    texLoader.load(rec.url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      rec.mesh.material.map = tex;
      rec.mesh.material.needsUpdate = true;
    });
  });
}
function jump(i) {
  index = Math.max(0, Math.min(stops.length - 1, i | 0));
  indexF = fromF = toF = index;
  mode = 'stop';
  moveU = 1;
  place(index);
  applyGrade(index);
  syncHud();
  preload();
}
function goto(i) {
  const dest = Math.max(0, Math.min(stops.length - 1, i | 0));
  if (mode === 'focus' || mode === 'focusmove' || mode === 'return') {
    hidePanel();
    mode = 'stop';
    place(index);
  }
  if (dest === index && mode === 'stop') return;
  fromF = indexF;
  toF = dest;
  moveU = 0;
  const hops = Math.abs(toF - fromF);
  moveDur = hops <= 1 ? DOLLY : Math.min(2.2, DOLLY * Math.min(hops, 2));
  mode = 'move';
  draggingLook = false;
  lookYaw = lookPitch = yawV = pitchV = 0;
}
function beginFocus(pose) {
  fromPos.copy(camPos);
  fromLook.copy(lookAtV);
  toPos.copy(pose.pos);
  toLook.copy(pose.look);
  moveU = 0;
  moveDur = reduce ? 0.01 : 0.85;
  mode = 'focusmove';
}
function endFocus() {
  fromPos.copy(camPos);
  fromLook.copy(lookAtV);
  pointAt('pos', index, toPos);
  pointAt('look', index, toLook);
  moveU = 0;
  moveDur = reduce ? 0.01 : 0.7;
  mode = 'return';
}

const dots = $('#dots');
stops.forEach((s, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.title = s.name;
  b.setAttribute('aria-label', s.room + ', ' + s.name);
  b.addEventListener('click', () => { closeMap(); goto(i); });
  dots.appendChild(b);
});
const mapList = $('#maplist');
let lastRoom = '';
let list;
stops.forEach((s, i) => {
  if (s.room !== lastRoom) {
    const h = document.createElement('h3');
    h.textContent = s.room;
    mapList.appendChild(h);
    list = document.createElement('ol');
    mapList.appendChild(list);
    lastRoom = s.room;
  }
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'jump';
  b.textContent = s.name;
  b.addEventListener('click', () => { closeMap(); goto(i); });
  li.appendChild(b);
  list.appendChild(li);
});
function refreshMap() {
  mapList.querySelectorAll('button.jump').forEach((b, i) => b.classList.toggle('on', i === index));
}
syncHud();
preload();

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
let gallery = [];
let gIndex = 0;
function slideHTML() {
  const m = gallery[gIndex];
  const playLabel = m.youtube ? '▶ Play trailer' : '▶ Play';
  const play = m.youtube || m.vimeo;
  return `${m.label ? `<p class="kicker">${esc(m.label)}</p>` : ''}
    <div class="stage" id="stage"><img src="${esc(m.src)}" alt="${esc(m.alt || '')}">${play ? `<button class="play" type="button" id="playbtn">${playLabel}</button>` : ''}</div>
    <p class="credit">${esc(m.credit || '')}</p>
    <p class="gcount">${gIndex + 1} / ${gallery.length}</p>
    <p class="links">
      ${gallery.length > 1 ? '<button type="button" class="gbtn" id="gprev">Previous</button><button type="button" class="gbtn" id="gnext">Next</button>' : ''}
      ${m.href ? `<a href="${esc(m.href)}" rel="noopener" target="_blank">${esc(m.hrefLabel || 'Open')}</a>` : ''}
    </p>`;
}
function bindGallery() {
  const shift = (d) => {
    gIndex = (gIndex + d + gallery.length) % gallery.length;
    $('#gwrap').innerHTML = slideHTML();
    bindGallery();
  };
  $('#gprev')?.addEventListener('click', () => shift(-1));
  $('#gnext')?.addEventListener('click', () => shift(1));
  $('#playbtn')?.addEventListener('click', () => {
    const m = gallery[gIndex];
    const src = m.youtube
      ? `https://www.youtube-nocookie.com/embed/${m.youtube}?rel=0&playsinline=1`
      : `https://player.vimeo.com/video/${m.vimeo}?title=0&byline=0`;
    $('#stage').innerHTML = `<iframe src="${src}" title="${esc(m.label || m.alt || 'Video')}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
  });
  const stage = $('#stage');
  if (!stage) return;
  let sx = 0; let sy = 0;
  stage.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; });
  stage.addEventListener('pointerup', (e) => {
    const dx = e.clientX - sx; const dy = e.clientY - sy;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.1) shift(dx < 0 ? 1 : -1);
  });
}
function showPanel(html) {
  $('#pbody').innerHTML = html;
  $('#panel').classList.add('open');
  $('#panel').setAttribute('aria-hidden', 'false');
  document.body.classList.add('overlay');
  bindGallery();
  $('#close').focus({ preventScroll: true });
}
function hidePanel() {
  $('#panel').classList.remove('open');
  $('#panel').setAttribute('aria-hidden', 'true');
  $('#pbody').innerHTML = '';
  gallery = [];
  if (!$('#map').classList.contains('open')) document.body.classList.remove('overlay');
}
function bullets(list) {
  return `<ul>${list.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`;
}
function linkRow(links) {
  if (!links || !links.length) return '';
  return `<p class="links">${links.map((l) => `<a href="${esc(l.href)}" rel="noopener" target="_blank">${esc(l.label)}</a>`).join('')}</p>`;
}
function openStop(i, data) {
  const stop = stops[i];
  data = data || { kind: stop.kind, exhibit: stop.exhibit };
  index = i;
  syncHud();
  refreshMap();
  if (data.kind === 'shader') {
    const ex = EXHIBITS.find((e) => e.id === (data.exhibit || stop.exhibit));
    const rec = screenById[ex.id];
    showPanel(`<p class="kicker">Shaders Lab · live GLSL</p><h2>${esc(ex.title)}</h2><p>${esc(ex.blurb)}</p>
      <label class="src-l" for="src">Fragment source. Edit it and the frame recompiles.</label>
      <textarea id="src" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>
      <p id="status" role="status" aria-live="polite"></p>
      <p class="links"><button id="reset" type="button">Reset shader</button></p>`);
    const ta = $('#src'); const st = $('#status'); ta.value = rec.src;
    const run = () => {
      const r = checkGLSL(ta.value);
      if (r.ok) {
        const old = rec.mat; rec.mat = makeMaterial(ta.value); rec.src = ta.value; old.dispose();
        st.className = 'ok'; st.textContent = 'Compiled. Live.';
      } else { st.className = 'err'; st.textContent = r.log.split('\n').filter(Boolean).slice(0, 3).join('\n'); }
    };
    let timer;
    ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 320); });
    $('#reset').addEventListener('click', () => { ta.value = rec.src0; run(); });
  } else if (data.kind === 'work') {
    const p = stop.project;
    gallery = p.media.slice();
    gIndex = 0;
    const note = p.media.length ? `<div id="gwrap">${slideHTML()}</div>` : '<p>No public images. The frame is an original shader inspired by vertex-animation textures. It is not footage from the project.</p>';
    showPanel(`<p class="kicker">Works Hall · ${esc(p.studio)}</p><h2>${esc(p.title)}</h2>
      <p class="role">${esc(p.role)}</p><p class="meta">${esc(p.years)} · ${esc(p.platform)}</p>
      ${bullets(p.bullets)}${note}${linkRow(p.links)}`);
  } else if (data.kind === 'profile') {
    showPanel(`<p class="kicker">Atrium</p><h2>Alberto Ferrari</h2><p class="role">Lead Technical Artist · London</p>
      <p>${esc(PROFILE_FULL)}</p>
      <p class="links"><a href="cv.html">Plain CV</a> <a href="./Alberto_Ferrari_CV.pdf" download>Download PDF</a>
      <a href="https://www.linkedin.com/in/alberto-ferrari-vr/" rel="noopener" target="_blank">LinkedIn</a>
      <a href="https://www.artstation.com/albertoferrari" rel="noopener" target="_blank">ArtStation</a></p>`);
  } else if (data.kind === 'pipes') {
    showPanel(`<p class="kicker">Pipelines &amp; AI</p><h2>How the work moves</h2>
      ${bullets([
        'Enemies pipeline, unannounced nDreams project: Maya to Houdini, baked to vertex animation textures, played back in Unreal on Quest.',
        'Figma to Unity: UI designs brought into Unity without manual reconstruction.',
        'Agent harness for an internal tooling factory: a request becomes code that passes automated checks and human review before release.',
        'Ghostbusters equipment and environments: Maya to Unreal, Python and Editor Utility Blueprints, Houdini for environments.',
      ])}`);
  } else if (data.kind === 'edu') {
    showPanel(`<p class="kicker">Education &amp; awards</p><h2>School and prizes</h2>
      ${bullets([
        'Master in Virtual Reality, BIGROCK, Roncade · Aug 2018 – Feb 2019. Final project: Caisteal, a multiplayer VR strategy game.',
        'Master in Computer Graphics, BIGROCK, Roncade · Mar 2018 – Jul 2018. Final project: Dolce Vita, a short film.',
        'BSc Computer Engineering, Politecnico di Torino · Sep 2014 – Mar 2018.',
        'Autodesk Certified – Maya (Feb 2019). Mentor – Limit Break Mentorship.',
        'Global Game Jam 2020 Milan – Best Game, Repair deFence: AI behaviour, UI, VFX and integration.',
      ])}`);
  } else {
    showPanel(`<p class="kicker">Exit</p><h2>Take it with you</h2>
      <p>The plain CV, the PDF, and LinkedIn. The PDF is the one with an email address.</p>
      <p class="links"><a href="cv.html">Plain CV</a> <a href="./Alberto_Ferrari_CV.pdf" download>Download PDF</a>
      <a href="https://www.linkedin.com/in/alberto-ferrari-vr/" rel="noopener" target="_blank">LinkedIn</a>
      <a href="https://www.artstation.com/albertoferrari" rel="noopener" target="_blank">ArtStation</a></p>`);
  }
  beginFocus(stop.focus);
}
function closePanel() {
  if (!$('#panel').classList.contains('open')) return;
  hidePanel();
  endFocus();
}
function openMap() {
  refreshMap();
  $('#map').classList.add('open');
  $('#map').setAttribute('aria-hidden', 'false');
  document.body.classList.add('overlay');
}
function closeMap() {
  $('#map').classList.remove('open');
  $('#map').setAttribute('aria-hidden', 'true');
  if (!$('#panel').classList.contains('open')) document.body.classList.remove('overlay');
}
$('#close').addEventListener('click', closePanel);
$('#mapbtn').addEventListener('click', openMap);
$('#mapclose').addEventListener('click', closeMap);
$('#prev').addEventListener('click', () => goto(index - 1));
$('#next').addEventListener('click', () => goto(index + 1));

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function tap(cx, cy) {
  if (!started || $('#panel').classList.contains('open') || $('#map').classList.contains('open')) return;
  ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pick, false)[0];
  if (!hit) return;
  const d = hit.object.userData;
  const i = d.stop ?? index;
  if (Math.abs((stops[i].z) - camPos.z) > 6 && i !== index) goto(i);
  openStop(i, d);
}

let ptr = null;
canvas.addEventListener('pointerdown', (e) => {
  if (!started) return;
  canvas.setPointerCapture(e.pointerId);
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), mode: '' };
});
canvas.addEventListener('pointermove', (e) => {
  if (!ptr || e.pointerId !== ptr.id) return;
  const dx = e.clientX - ptr.sx; const dy = e.clientY - ptr.sy;
  if (!ptr.mode && Math.hypot(dx, dy) > 12) ptr.mode = Math.abs(dx) > Math.abs(dy) * 1.15 ? 'swipe' : 'look';
  if (ptr.mode === 'look') {
    draggingLook = true;
    lookYaw = Math.max(-LIM, Math.min(LIM, -dx / 150 * LIM));
    lookPitch = Math.max(-LIM, Math.min(LIM, -dy / 150 * LIM));
    yawV = pitchV = 0;
  }
});
function endPtr(e) {
  if (!ptr || e.pointerId !== ptr.id) return;
  const dx = e.clientX - ptr.sx;
  const dy = e.clientY - ptr.sy;
  const was = ptr.mode;
  ptr = null;
  draggingLook = false;
  if (!started) return;
  if (was === 'swipe' && Math.abs(dx) > 48) goto(index + (dx < 0 ? 1 : -1));
  else if (!was && performance.now() - (e.timeStamp || 0) < 800) tap(e.clientX, e.clientY);
  else if (!was && Math.hypot(dx, dy) < 10) tap(e.clientX, e.clientY);
}
canvas.addEventListener('pointerup', endPtr);
canvas.addEventListener('pointercancel', (e) => { if (ptr && e.pointerId === ptr.id) { ptr = null; draggingLook = false; } });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

addEventListener('keydown', (e) => {
  if (!started) return;
  if (e.key === 'Escape') { closePanel(); closeMap(); return; }
  if ($('#panel').classList.contains('open') || $('#map').classList.contains('open')) return;
  if (/input|textarea/i.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { goto(index + 1); e.preventDefault(); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { goto(index - 1); e.preventDefault(); }
});
let wheelAt = 0;
addEventListener('wheel', (e) => {
  if (!started || $('#panel').classList.contains('open') || $('#map').classList.contains('open')) return;
  e.preventDefault();
  const now = performance.now();
  if (now - wheelAt < 450) return;
  if (Math.abs(e.deltaY) < 8 && Math.abs(e.deltaX) < 8) return;
  wheelAt = now;
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  goto(index + (d > 0 ? 1 : -1));
}, { passive: false });

let ema = 16; let slow = 0; let frameNo = 0; let last = performance.now(); const t0 = performance.now();
let sceneTris = 0;
let readyOnce = false;
let resolveReady;
const ready = new Promise((r) => { resolveReady = r; });
const fwd = new THREE.Vector3();
function renderScreens(time) {
  const cz = camera.position.z;
  for (const rec of screens) {
    if (!rec.zs.some((z) => Math.abs(z - cz) < 12)) continue;
    rec.mat.uniforms.uTime.value = time % 1000;
    fsMesh.material = rec.mat;
    renderer.setRenderTarget(rec.rt);
    renderer.render(fsScene, fsCam);
  }
  renderer.setRenderTarget(null);
}
function renderBloom() {
  renderer.setRenderTarget(halfS);
  renderer.clear();
  renderer.render(scene, camera);
  extractMat.uniforms.tDiffuse.value = halfS.texture;
  passQuad.material = extractMat;
  renderer.setRenderTarget(halfA);
  renderer.clear();
  renderer.render(passScene, passCam);
  blurMat.uniforms.tDiffuse.value = halfA.texture;
  blurMat.uniforms.uDir.value.set(1, 0);
  passQuad.material = blurMat;
  renderer.setRenderTarget(halfB);
  renderer.clear();
  renderer.render(passScene, passCam);
  blurMat.uniforms.tDiffuse.value = halfB.texture;
  blurMat.uniforms.uDir.value.set(0, 1);
  renderer.setRenderTarget(halfA);
  renderer.clear();
  renderer.render(passScene, passCam);
  renderer.setRenderTarget(null);
}
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now; frameNo++;
  renderer.info.reset();
  ema = ema * 0.94 + dt * 1000 * 0.06;
  if (started && mode === 'move') {
    moveU += dt / moveDur;
    const e = ease(Math.min(1, moveU));
    indexF = fromF + (toF - fromF) * e;
    place(indexF);
    applyGrade(indexF);
    const ni = Math.max(0, Math.min(stops.length - 1, Math.round(indexF)));
    if (ni !== index) { index = ni; syncHud(); preload(); refreshMap(); }
    if (moveU >= 1) { mode = 'stop'; indexF = toF; index = toF; place(index); applyGrade(index); syncHud(); preload(); }
  } else if (mode === 'focusmove' || mode === 'return') {
    moveU += dt / moveDur;
    const e = ease(Math.min(1, moveU));
    camPos.lerpVectors(fromPos, toPos, e);
    lookAtV.lerpVectors(fromLook, toLook, e);
    if (moveU >= 1) {
      camPos.copy(toPos); lookAtV.copy(toLook);
      mode = mode === 'focusmove' ? 'focus' : 'stop';
    }
  }
  springLook(dt);
  applyView();
  scene.userData.dust(dt);
  const time = (now - t0) / 1000;
  renderScreens(time);
  if (bloomOn) renderBloom();
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  sceneTris = renderer.info.render.triangles;
  if (bloomOn) {
    addMat.uniforms.tDiffuse.value = halfA.texture;
    passQuad.material = addMat;
    renderer.autoClear = false;
    renderer.render(passScene, passCam);
    renderer.autoClear = true;
  }
  if (ema > 30) {
    if (++slow > 28) {
      if (bloomOn) bloomOn = false;
      else if (pixelRatio > 1) {
        pixelRatio = Math.max(1, Math.round((pixelRatio - 0.25) * 100) / 100);
        renderer.setPixelRatio(pixelRatio);
        resize();
      }
      slow = 0; ema = 18;
    }
  } else slow = Math.max(0, slow - 1);
  if (params.has('debug') && frameNo % 20 === 0) {
    $('#debug').hidden = false;
    camera.getWorldDirection(fwd);
    $('#debug').textContent = `${(1000 / ema).toFixed(0)} fps · pr ${pixelRatio} · bloom ${bloomOn ? 1 : 0} · ${sceneTris} tris · stop ${index}`;
  }
  if (!readyOnce) { readyOnce = true; resolveReady(); }
}
requestAnimationFrame(loop);

function startTour(i) {
  if (started) return;
  started = true;
  document.body.classList.add('playing');
  $('#start').hidden = true;
  jump(i || 0);
  const hint = $('#hint');
  hint.hidden = false;
  setTimeout(() => { hint.hidden = true; }, 4200);
}
$('#enter').addEventListener('click', () => startTour(Number(params.get('stop') || 0)));
if (params.has('play')) startTour(Number(params.get('stop') || 0));

window.__museum = {
  ready,
  stops,
  jump,
  goto,
  open() { openStop(index, { kind: stops[index].kind, exhibit: stops[index].exhibit }); },
  openMap, closeMap, closePanel,
  get index() { return index; },
  get mode() { return mode; },
  get bloom() { return bloomOn; },
  stats() { return { tris: sceneTris, pr: pixelRatio, bloom: bloomOn, index, mode, stops: stops.length }; },
};
console.info('tour stops', stops.length);
