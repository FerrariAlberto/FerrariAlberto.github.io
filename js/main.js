import * as THREE from '../vendor/three.module.min.js';
import { EXHIBITS, PROFILE_FULL, PROFILE_SHORT } from './exhibits.js';

// ---------- budget knobs (mobile first) ----------
const MAX_PIXEL_RATIO = 1.5;     // capped; adaptive scaler may go down to 1
const RT_SIZE = 256;             // shader exhibits render to 256x256 targets
const EYE = 1.6, SPEED = 2.2;
const ROOM = { w: 12, h: 5, d: 16 };
const PILLARS = [[-3.6, 3], [3.6, 3], [-3.6, -3.5], [3.6, -3.5]];
const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);

// ---------- renderer ----------
const canvas = $('#scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
} catch (e) {
  $('#nogl').hidden = false; $('#start').hidden = true; throw e;
}
renderer.info.autoReset = false;
renderer.shadowMap.enabled = false; // no real-time shadows, ever
let pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
renderer.setPixelRatio(pixelRatio);
const gl = renderer.getContext();
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 40);
camera.rotation.order = 'YXZ';

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  const hfov = 80 * Math.PI / 180;
  const v = 2 * Math.atan(Math.tan(hfov / 2) / Math.max(camera.aspect, 1e-3));
  camera.fov = Math.min(95, Math.max(62, v * 180 / Math.PI));
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();

// ---------- architecture: one cheap unlit shader, fake glow from exhibits ----------
const glowPos = [new THREE.Vector3(-5.2, 2.4, -2), new THREE.Vector3(5.2, 2.4, -2), new THREE.Vector3(3.2, 1.7, -7.3)];
const glowCol = [new THREE.Vector3(1.0, 0.42, 0.12), new THREE.Vector3(0.1, 0.8, 0.7), new THREE.Vector3(0.9, 0.25, 0.55)];
const archUniforms = { uGlowPos: { value: glowPos }, uGlowCol: { value: glowCol }, uTime: { value: 0 } };
function archMaterial(side) {
  return new THREE.ShaderMaterial({
    side, uniforms: archUniforms,
    vertexShader: `varying vec3 vW; varying vec3 vN;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float;
      varying vec3 vW; varying vec3 vN;
      uniform vec3 uGlowPos[3]; uniform vec3 uGlowCol[3]; uniform float uTime;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        bool floorF = vW.y < 0.02;
        bool ceilF  = vW.y > ${ROOM.h.toFixed(2)} - 0.02 && abs(vN.y) > 0.5;
        vec3 base;
        if (floorF) {
          vec2 g = abs(fract(vW.xz) - 0.5);
          float line = smoothstep(0.47, 0.5, max(g.x, g.y));
          base = vec3(0.018, 0.02, 0.026) + line * vec3(0.035, 0.04, 0.05);
        } else if (ceilF) {
          float strip = smoothstep(0.16, 0.10, abs(abs(vW.x) - 1.6));
          base = vec3(0.02, 0.022, 0.03) + strip * vec3(0.55, 0.5, 0.42);
        } else {
          float v = smoothstep(0.0, ${ROOM.h.toFixed(2)}, vW.y);
          base = mix(vec3(0.05, 0.065, 0.075), vec3(0.025, 0.03, 0.04), v);
          base += 0.012 * step(0.5, fract(vW.y * 0.5));      // faint horizontal banding
        }
        vec3 glow = vec3(0.0);
        for (int i = 0; i < 3; i++) {
          vec3 d = uGlowPos[i] - vW;
          float k = 1.0 / (1.0 + dot(d, d) * 0.07);
          glow += uGlowCol[i] * k * k;
        }
        float gk = floorF ? 0.55 : (ceilF ? 0.15 : 0.42);
        vec3 col = base + glow * gk * (floorF ? 0.8 + 0.2 * sin(vW.x * 3.0 + uTime) : 1.0);
        float dist = distance(cameraPosition, vW);
        col = mix(col, vec3(0.012, 0.014, 0.02), 1.0 - exp(-dist * 0.045));
        col += (h21(gl_FragCoord.xy + uTime) - 0.5) / 160.0;  // dither
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}
const room = new THREE.Mesh(new THREE.BoxGeometry(ROOM.w, ROOM.h, ROOM.d), archMaterial(THREE.BackSide));
room.position.y = ROOM.h / 2; scene.add(room);
const pillarMat = archMaterial(THREE.FrontSide);
for (const [x, z] of PILLARS) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, ROOM.h, 0.8), pillarMat);
  m.position.set(x, ROOM.h / 2, z); scene.add(m);
}

// ---------- canvas-texture helpers (plaques, labels) ----------
function wrap(ctx, text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function plaqueTexture(W, H, draw) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#07090c'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 6; ctx.strokeRect(14, 14, W - 28, H - 28);
  draw(ctx, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const SERIF = '"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';
function addPlane(w, h, map, pos, rotY, userData) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  m.position.copy(pos); m.rotation.y = rotY; m.userData = userData || {}; scene.add(m); return m;
}
function frame(w, h, pos, rotY, color) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.16, h + 0.16), new THREE.MeshBasicMaterial({ color }));
  m.position.copy(pos); m.rotation.y = rotY;
  m.translateZ(-0.01); scene.add(m);
}
const pick = []; // raycast targets

// ---------- wall plaque (profile) ----------
const plaqueTex = plaqueTexture(1100, 680, (ctx, W, H) => {
  ctx.fillStyle = '#d9c9a3'; ctx.font = `600 26px ${MONO}`; ctx.fillText('ENTRANCE  ·  PROFILE', 60, 78);
  ctx.fillStyle = '#f2ecdc'; ctx.font = `700 76px ${SERIF}`; ctx.fillText('Alberto Ferrari', 60, 170);
  ctx.fillStyle = '#e8a35a'; ctx.font = `italic 44px ${SERIF}`; ctx.fillText('Lead Technical Artist', 60, 232);
  ctx.fillStyle = '#cfd6d8'; ctx.font = `34px ${SERIF}`;
  wrap(ctx, PROFILE_SHORT, W - 120).forEach((l, i) => ctx.fillText(l, 60, 312 + i * 46));
  ctx.fillStyle = '#7fd6c8'; ctx.font = `600 26px ${MONO}`; ctx.fillText('TAP TO READ THE FULL PLAQUE', 60, H - 56);
});
const plaque = addPlane(4.4, 2.73, plaqueTex, new THREE.Vector3(-2.6, 2.3, -7.97), 0,
  { id: 'profile', stand: [-2.6, -4.9] });
frame(4.4, 2.73, plaque.position, 0, 0x1a1d22); pick.push(plaque);

// ---------- exhibits (live GLSL -> 256px render targets) ----------
const fsScene = new THREE.Scene();
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
fsScene.add(fsMesh);
const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const wrapFrag = (user) => `varying vec2 vUv; uniform float uTime;\n${user}\nvoid main(){ gl_FragColor = mainImage(vUv, uTime); }`;
const GL_HEAD = '#version 300 es\nprecision highp float;\nin vec2 vUv; uniform float uTime; out vec4 fragColor;\n';
const GL_HEAD_LINES = GL_HEAD.split('\n').length - 1;
function checkGLSL(user) { // compile-only test on the real GL context so edits can fail safely
  const sh = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(sh, GL_HEAD + user + '\nvoid main(){ fragColor = mainImage(vUv, uTime); }');
  gl.compileShader(sh);
  const ok = gl.getShaderParameter(sh, gl.COMPILE_STATUS);
  const log = ok ? '' : gl.getShaderInfoLog(sh).replace(/ERROR: \d+:(\d+):/g, (m, n) => `line ${Math.max(1, n - GL_HEAD_LINES)}:`);
  gl.deleteShader(sh); return { ok, log };
}
function makeExhibitMaterial(src) {
  return new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: wrapFrag(src), uniforms: { uTime: { value: 0 } }, depthTest: false, depthWrite: false });
}
const layout = {
  fluid:  { pos: new THREE.Vector3(-5.97, 2.4, -2), rot: Math.PI / 2,  size: 3.0, frame: 0x3a2412, stand: [-2.8, -2] },
  sdf:    { pos: new THREE.Vector3(5.97, 2.4, -2),  rot: -Math.PI / 2, size: 3.0, frame: 0x103a36, stand: [2.8, -2] },
  portal: { pos: new THREE.Vector3(3.2, 1.75, -7.97), rot: 0,          size: 0,   frame: 0x3a1230, stand: [3.2, -4.9], w: 2.2, h: 3.5 },
};
const live = [];
EXHIBITS.forEach((ex, i) => {
  const L = layout[ex.id];
  const rt = new THREE.WebGLRenderTarget(RT_SIZE, RT_SIZE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const w = L.w || L.size, h = L.h || L.size;
  frame(w, h, L.pos, L.rot, L.frame);
  const mesh = addPlane(w, h, rt.texture, L.pos, L.rot, { id: ex.id, stand: L.stand });
  pick.push(mesh);
  if (ex.id !== 'portal') { // label plate under the exhibit
    const tex = plaqueTexture(512, 128, (ctx) => {
      ctx.fillStyle = '#d9c9a3'; ctx.font = `600 22px ${MONO}`; ctx.fillText(`EXHIBIT ${ex.no}`, 36, 50);
      ctx.fillStyle = '#f2ecdc'; ctx.font = `700 40px ${SERIF}`; ctx.fillText(ex.title, 36, 98);
    });
    const lp = L.pos.clone(); lp.y = 0.62;
    const dir = new THREE.Vector3(Math.sin(L.rot), 0, Math.cos(L.rot)).multiplyScalar(0.02); lp.add(dir);
    pick.push(addPlane(1.5, 0.375, tex, lp, L.rot, { id: ex.id, stand: L.stand }));
  } else {
    const tex = plaqueTexture(512, 128, (ctx) => {
      ctx.fillStyle = '#d9c9a3'; ctx.font = `600 22px ${MONO}`; ctx.fillText('NEXT WING', 36, 50);
      ctx.fillStyle = '#f2ecdc'; ctx.font = `700 40px ${SERIF}`; ctx.fillText('Shaders Lab  →', 36, 98);
    });
    pick.push(addPlane(1.9, 0.475, tex, new THREE.Vector3(3.2, 3.95, -7.96), 0, { id: 'portal', stand: L.stand }));
  }
  live.push({ ex, rt, mat: makeExhibitMaterial(ex.src), src: ex.src, mesh, order: i });
});
function renderExhibits(frameNo, time, camPos, camDir) {
  for (const e of live) {
    if (((frameNo + e.order) & 1) !== 0) continue; // each exhibit updates at 30 Hz
    const to = e.mesh.position.clone().sub(camPos);
    if (to.length() > 18 || to.normalize().dot(camDir) < -0.35) continue; // off-screen: skip
    e.mat.uniforms.uTime.value = time % 1000;
    fsMesh.material = e.mat;
    renderer.setRenderTarget(e.rt); renderer.render(fsScene, fsCam);
  }
  renderer.setRenderTarget(null);
}

// ---------- player / controls ----------
const player = { x: 0, z: 6.6, yaw: 0, pitch: 0 };
const input = { keys: new Set(), joy: { x: 0, y: 0 }, target: null, pending: null, lookTo: null };
const hideHint = () => { $('#hint').hidden = true; };
function cancelAuto() { hideHint(); input.target = null; input.pending = null; }

addEventListener('keydown', (e) => {
  if (panelOpen() || /input|textarea/i.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if ('wasd'.includes(k) && k.length === 1 || k.startsWith('arrow') || k === 'q' || k === 'e') { input.keys.add(k); cancelAuto(); e.preventDefault(); }
});
addEventListener('keyup', (e) => input.keys.delete(e.key.toLowerCase()));

// drag to look / tap to act (touch + mouse via pointer events)
const ptrs = new Map();
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  hideHint(); ptrs.set(e.pointerId, { sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), moved: false });
});
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
  if (!p.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) p.moved = true;
  if (p.moved) { player.yaw -= dx * 0.0052; player.pitch = Math.max(-1.1, Math.min(1.1, player.pitch - dy * 0.0046)); input.lookTo = null; }
});
const endPtr = (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
  if (e.type === 'pointerup' && !p.moved && performance.now() - p.t < 450) tap(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// virtual joystick
const joy = $('#joy'), knob = $('#knob'); let joyId = null; const JR = 46;
joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); cancelAuto(); moveJoy(e); });
joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) moveJoy(e); });
const endJoy = (e) => { if (e.pointerId !== joyId) return; joyId = null; input.joy.x = input.joy.y = 0; knob.style.transform = 'translate(-50%,-50%)'; };
joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
function moveJoy(e) {
  const r = joy.getBoundingClientRect();
  let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  const l = Math.hypot(dx, dy); if (l > JR) { dx *= JR / l; dy *= JR / l; }
  knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  const dead = 0.12; input.joy.x = Math.abs(dx / JR) < dead ? 0 : dx / JR; input.joy.y = Math.abs(dy / JR) < dead ? 0 : dy / JR;
}

// tap: exhibit/plaque -> walk there + open; floor -> walk
const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function tap(cx, cy) {
  if (panelOpen()) return;
  ndc.set(cx / innerWidth * 2 - 1, -(cy / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(pick, false)[0];
  if (hit && hit.distance < 30) {
    const o = hit.object.userData;
    if (Math.hypot(player.x - o.stand[0], player.z - o.stand[1]) < 1.3) { openFor(o.id, hit.object.position); return; }
    input.target = { x: o.stand[0], z: o.stand[1] }; input.pending = { id: o.id, at: hit.object.position.clone() }; showPing(input.target); return;
  }
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(floorPlane, p)) {
    input.pending = null; input.target = { x: clampX(p.x), z: clampZ(p.z) }; showPing(input.target);
  }
}
const clampX = (x) => Math.max(-ROOM.w / 2 + 0.5, Math.min(ROOM.w / 2 - 0.5, x));
const clampZ = (z) => Math.max(-ROOM.d / 2 + 0.5, Math.min(ROOM.d / 2 - 0.5, z));
function showPing() {}

function collide() {
  player.x = clampX(player.x); player.z = clampZ(player.z);
  for (const [px, pz] of PILLARS) {
    const dx = player.x - px, dz = player.z - pz, d = Math.hypot(dx, dz), R = 0.75;
    if (d < R && d > 1e-4) { player.x = px + dx / d * R; player.z = pz + dz / d * R; }
  }
}
function update(dt) {
  let fx = 0, fz = 0; // fz>0 forward
  const k = input.keys;
  if (k.has('w') || k.has('arrowup')) fz += 1; if (k.has('s') || k.has('arrowdown')) fz -= 1;
  if (k.has('d')) fx += 1; if (k.has('a')) fx -= 1;
  if (k.has('arrowleft') || k.has('q')) player.yaw += 1.8 * dt; if (k.has('arrowright') || k.has('e')) player.yaw -= 1.8 * dt;
  fx += input.joy.x; fz += -input.joy.y;
  const mag = Math.hypot(fx, fz);
  if (mag > 1) { fx /= mag; fz /= mag; }
  let vx, vz; const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
  if (mag > 0.01) { vx = (fx * c - fz * s); vz = (-fx * s - fz * c); vx *= SPEED; vz *= SPEED; cancelAuto(); }
  else if (input.target) {
    const dx = input.target.x - player.x, dz = input.target.z - player.z, d = Math.hypot(dx, dz);
    if (d < 0.12) {
      input.target = null;
      if (input.pending) { const p = input.pending; input.pending = null; openFor(p.id, p.at); }
      vx = vz = 0;
    } else { const sp = Math.min(SPEED * 1.15, d * 4 + 0.4); vx = dx / d * sp; vz = dz / d * sp; }
  } else vx = vz = 0;
  const bx = player.x, bz = player.z;
  player.x += vx * dt; player.z += vz * dt; collide();
  if (input.target && Math.hypot(player.x - bx, player.z - bz) < Math.hypot(vx, vz) * dt * 0.2) input.target = null; // blocked
  if (input.lookTo) { // ease the view towards an exhibit
    let dy = input.lookTo.yaw - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    player.yaw += dy * Math.min(1, dt * 5); player.pitch += (input.lookTo.pitch - player.pitch) * Math.min(1, dt * 5);
    if (Math.abs(dy) < 0.01) input.lookTo = null;
  }
  camera.position.set(player.x, EYE, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
}

// ---------- panel (DOM: readable, selectable, accessible) ----------
const panel = $('#panel'), pBody = $('#pbody');
const panelOpen = () => !panel.hidden;
function esc(s) { return s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
function openFor(id, at) {
  if (at) { const dx = at.x - player.x, dz = at.z - player.z; input.lookTo = { yaw: Math.atan2(-dx, -dz), pitch: -0.32 }; }
  document.body.classList.add('panel-open');
  panel.hidden = false; panel.classList.toggle('tall', id !== 'profile' && id !== 'portal');
  if (id === 'profile') {
    pBody.innerHTML = `<p class="kicker">Entrance · Profile</p><h2>Alberto Ferrari</h2><p class="role">Lead Technical Artist · London</p>
      <p>${esc(PROFILE_FULL)}</p>
      <p class="links"><a href="https://www.linkedin.com/in/alberto-ferrari-vr/" target="_blank" rel="noopener">LinkedIn</a> <a href="cv.html">Plain-HTML CV</a> <a href="./Alberto_Ferrari_CV.pdf" download>Download PDF</a></p>`;
  } else if (id === 'portal') {
    pBody.innerHTML = `<p class="kicker">Next wing</p><h2>Shaders Lab</h2>
      <p>The next room of the museum. There, every exhibit is a GLSL shader you can read and edit live. This prototype only has the entrance hall: try editing the two exhibits on the side walls.</p>
      <p class="links"><a href="cv.html">Plain-HTML CV</a> <a href="./Alberto_Ferrari_CV.pdf" download>Download PDF</a></p>`;
  } else {
    const e = live.find((x) => x.ex.id === id); const ex = e.ex;
    pBody.innerHTML = `<p class="kicker">Exhibit ${ex.no} · live GLSL</p><h2>${esc(ex.title)}</h2><p>${esc(ex.blurb)}</p>
      <label class="src-l" for="src">Fragment source: edit it, the exhibit recompiles live</label>
      <textarea id="src" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off"></textarea>
      <p id="status" role="status" aria-live="polite"></p>
      <p class="links"><button id="reset" type="button">Reset shader</button></p>`;
    const ta = $('#src'), st = $('#status'); ta.value = e.src;
    let t; const run = () => {
      const r = checkGLSL(ta.value);
      if (r.ok) { const old = e.mat; e.mat = makeExhibitMaterial(ta.value); e.src = ta.value; old.dispose(); st.className = 'ok'; st.textContent = 'Compiled. Live.'; }
      else { st.className = 'err'; st.textContent = r.log.split('\n').filter(Boolean).slice(0, 3).join('\n'); }
    };
    ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 350); });
    $('#reset').addEventListener('click', () => { ta.value = ex.src; run(); });
  }
  $('#close').focus({ preventScroll: true });
}
function closePanel() { panel.hidden = true; document.body.classList.remove('panel-open'); }
$('#close').addEventListener('click', closePanel);
addEventListener('keydown', (e) => { if (e.key === 'Escape') closePanel(); });

// ---------- start / loop ----------
let started = false, last = performance.now(), frameNo = 0, ema = 16, slow = 0, t0 = performance.now();
const fwd = new THREE.Vector3(); const stats = { fps: 0 };
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; frameNo++;
  renderer.info.reset();
  ema = ema * 0.95 + (dt * 1000) * 0.05;
  if (started) update(panelOpen() ? 0 : dt);
  const time = (now - t0) / 1000;
  archUniforms.uTime.value = time % 1000;
  camera.getWorldDirection(fwd);
  renderExhibits(frameNo, time, camera.position, fwd);
  renderer.render(scene, camera);
  // adaptive resolution: step the pixel ratio down on slow frames (never below 1)
  if (ema > 26 && pixelRatio > 1) { if (++slow > 45) { pixelRatio = Math.max(1, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); resize(); slow = 0; ema = 16; } } else slow = 0;
  if (params.has('debug') && frameNo % 20 === 0) {
    $('#debug').hidden = false;
    $('#debug').textContent = `${(1000 / ema).toFixed(0)} fps · pr ${pixelRatio} · ${renderer.info.render.triangles} tris · ${renderer.info.render.calls} calls`;
  }
}
requestAnimationFrame(loop);
$('#enter').addEventListener('click', () => {
  started = true; $('#start').hidden = true; document.body.classList.add('playing');
  const hint = $('#hint'); hint.hidden = false; setTimeout(() => (hint.hidden = true), 6000);
});
window.__museum = { player, input, THREE, renderer, scene, camera, live, openFor, closePanel, stats: () => ({ tris: renderer.info.render.triangles, calls: renderer.info.render.calls, pr: pixelRatio }) };
$('#start').classList.add('ready');
