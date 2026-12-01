import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const $ = s => document.querySelector(s);
const canvas = $('#gl'), story = $('#story'), loader = $('#load'), steps = [...document.querySelectorAll('.step')];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fail = e => { console.warn(e); loader.remove(); $('#poster').hidden = false; canvas.hidden = true; };

/* Кадры по шагам: угол вокруг машины, высота, расстояние, точка взгляда;
   h капот, d двери, b багажник, r крыша и стекло, w колёса, br тормоз (колесо в сторону), x «рентген»,
   on подсветка, scan диагностика, go поездка */
const K = [
  {a: .72, e: .15, d: 9.4, t: [0, .5, 0]},
  {a: 1.57, e: .1, d: 8.4, t: [0, .5, 0], x: .8, scan: 1},
  {a: 3.85, e: .42, d: 10.2, t: [0, .75, 0], h: 1, d_: 1, b: 1, r: 1, w: 1},
  {a: 5.25, e: .16, d: 4.2, t: [-1.75, .42, 1.48], w: 1, on: 'wheel'},
  {a: 5.02, e: .1, d: 2.9, t: [-.95, .4, 1.47], w: 1, br: 1, on: 'brake'},
  {a: 6.55, e: .17, d: 5.2, t: [0, .55, 1.9], on: 'light'},
  {a: 7.1, e: .62, d: 4.3, t: [0, .62, 1.85], h: 1, on: 'engine'},
  {a: 7.85, e: .05, d: 6.4, t: [0, .4, 0], x: .96, on: 'axle'},
  {a: 8.75, e: 1.02, d: 7.6, t: [0, .5, -.1], d_: 1, r: 2.1},
  {a: 10.25, e: .2, d: 8.0, t: [0, .5, 0]},
  {a: 11.7, e: .14, d: 8.2, t: [0, .5, 0]},
  {a: 13.3, e: .13, d: 8.2, t: [0, .5, 0], go: 1}
];

let renderer;
try {
  renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
} catch (e) { fail(e); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
const cam = new THREE.PerspectiveCamera(30, 1, .05, 100);
const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(4, 6, 3); scene.add(key);
const rim = new THREE.DirectionalLight(0x35d6ff, 1.1); rim.position.set(-5, 2, -4); scene.add(rim);

/* подиум: тень, кольцо, разметка дороги, луч сканера */
function radial(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(s => gr.addColorStop(s[0], s[1])); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const flat = (w, h, mat, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; scene.add(m); return m; };
flat(4.2, 6.4, new THREE.MeshBasicMaterial({map: radial([[0, 'rgba(0,0,0,.85)'], [.55, 'rgba(0,0,0,.55)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false}), -.145);
const ring = new THREE.Mesh(new THREE.RingGeometry(3.15, 3.19, 128), new THREE.MeshBasicMaterial({color: 0xff7a1a, transparent: true, opacity: .55, side: THREE.DoubleSide}));
ring.rotation.x = -Math.PI / 2; ring.position.y = -.15; scene.add(ring);
const lanes = [];
for (const x of [-2.2, 2.2]) for (let i = 0; i < 9; i++) {
  const m = flat(.09, .8, new THREE.MeshBasicMaterial({color: 0x9fb3cf, transparent: true, opacity: 0}), -.14);
  m.position.x = x; m.userData.z = i * 1.6 - 7; lanes.push(m);
}
const scan = new THREE.Group();
scan.add(new THREE.Mesh(new THREE.PlaneGeometry(3, 1.9), new THREE.MeshBasicMaterial({color: 0x35d6ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending})));
const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(3, 1.9)), new THREE.LineBasicMaterial({color: 0x35d6ff, transparent: true, opacity: 0}));
scan.add(frame); scan.position.y = .65; scene.add(scan);
const lamps = [-.68, .68].map(x => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: radial([[0, 'rgba(255,248,220,1)'], [.25, 'rgba(255,240,190,.55)'], [1, 'rgba(255,230,160,0)']]), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending}));
  s.position.set(x, .66, 2.3); s.scale.setScalar(.95); scene.add(s); return s;
});

const bar = $('#load i');
const gl = new GLTFLoader()
  .setDRACOLoader(new DRACOLoader().setDecoderPath('lib/addons/libs/draco/gltf/'))
  .setKTX2Loader(new KTX2Loader().setTranscoderPath('lib/addons/libs/basis/').detectSupport(renderer));

gl.load('model/CarConcept.gltf', g => start(g).catch(fail), p => { bar.style.width = Math.min(100, p.loaded / (p.total || 220000) * 100) + '%'; }, fail);

async function start(g) {
  const car = g.scene; scene.add(car);
  const node = n => { const o = car.getObjectByName(n); if (!o) console.warn('нет детали', n); return o || new THREE.Object3D(); };
  const meshes = o => { const a = []; o.traverse(m => m.isMesh && a.push(m)); return a; };

  /* логотипы автора модели убираем: лицензия на них не распространяется */
  const clean = m => {
    if (m.name !== 'Dashboard' && m.emissiveMap) { m.emissiveMap = null; m.emissive.set(0); }
    if (m.name === 'License') { m.map = null; m.color.set(0x11151c); }
    if (m.name === 'Tireside') { m.map = null; m.normalMap = null; m.color.set(0x0c0d10); m.roughness = .85; m.metalness = 0; }
    if (m.name === 'Glass') { m.transmission = 0; m.transparent = true; m.opacity = .32; m.color.set(0x0d1a24); m.depthWrite = false; }
    m.needsUpdate = true; return m;
  };

  /* варианты окраски из модели */
  const def = g.parser.json.extensions.KHR_materials_variants.variants;
  const variants = def.map(() => new Map()), jobs = [];
  car.traverse(o => {
    if (!o.isMesh) return;
    const ext = o.userData.gltfExtensions && o.userData.gltfExtensions.KHR_materials_variants;
    const base = clean(o.material);
    variants.forEach(v => v.set(o, base));
    if (ext) for (const map of ext.mappings) jobs.push(g.parser.getDependency('material', map.material).then(m => {
      g.parser.assignFinalMaterial && (o.material = m, g.parser.assignFinalMaterial(o), m = o.material, o.material = base);
      map.variants.forEach(i => variants[i].set(o, clean(m)));
    }));
  });
  await Promise.all(jobs);

  /* подсветка и «рентген»: у этих групп свои копии материалов */
  const own = o => meshes(o).map(m => { m.material = m.material.clone(); variants.forEach(v => v.set(m, m.material)); return m.material; });
  const wheels = ['FrontL', 'FrontR', 'RearL', 'RearR'].map(n => {
    const w = node('Wheel' + n); w.rotation.set(0, 0, 0);
    const side = n.endsWith('L') ? 1 : -1, outer = w.children.filter(c => !/Brake/.test(c.name));
    return {name: n, side, w, outer, inner: w.children.filter(c => /Brake/.test(c.name)), home: w.children.map(c => c.position.clone()), spin: w.children.filter(c => !/BrakePad/.test(c.name))};
  });
  const fr = wheels[1];
  const glow = {engine: own(node('Engine')), axle: own(node('Axles')), brake: fr.inner.flatMap(own), wheel: fr.outer.flatMap(own),
    light: own(node('BodyHeadlights'))};
  const hot = new Set(Object.values(glow).flat());
  const solid = /^(Mechanical|Tire|Rim|Disc|Brake)/;

  const move = (name, fn) => { const o = node(name), p = o.position.clone(), q = o.rotation.clone(); return k => { o.position.copy(p); o.rotation.copy(q); fn(o, k); }; };
  const hood = move('BodyHood', (o, k) => { o.position.y += 1.05 * k; o.position.z += .3 * k; o.rotation.x += .22 * k; });
  const doors = [['BodyDoorLColor1', 1], ['BodyDoorRColor1', -1]].map(([n, s]) => move(n, (o, k) => { o.position.x += .22 * s * k; o.rotation.y -= 1.05 * s * k; }));
  const hatch = move('BodyRearPanelsColor1', (o, k) => { o.position.y += .85 * k; o.position.z -= .55 * k; });
  const top = [['BodyRoofPanel', 1.25, 0], ['BodyPillars', .78, 0], ['BodyWindshield', .55, .35], ['BodyWindshieldGasket', .55, .35], ['BodyWindshieldWipers', .62, .45], ['BodyWindshieldWipersBase', .62, .45]]
    .map(([n, y, z]) => move(n, (o, k) => { o.position.y += y * k; o.position.z += z * k; }));

  /* цвета */
  let paint = 0;
  const setPaint = i => { paint = i; variants[i].forEach((m, o) => { o.material = m; }); document.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('sel', +b.dataset.c === i)); dirty = true; };
  document.querySelectorAll('[data-c]').forEach(b => b.addEventListener('click', () => setPaint(+b.dataset.c)));

  /* номера с надписью: спереди и сзади */
  const PLATE = 'ТУТ МОЖЕТ БЫТЬ ВАШЕ ИМЯ';
  await Promise.race([document.fonts.load('800 60px M', PLATE), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  const pc = document.createElement('canvas'); pc.width = 1024; pc.height = 224;
  const c2 = pc.getContext('2d');
  c2.fillStyle = '#10141b'; c2.beginPath(); c2.rect(0, 0, 1024, 224); c2.fill();
  c2.fillStyle = '#f4f6f8'; c2.fillRect(10, 10, 1004, 204);
  c2.fillStyle = '#ff7a1a'; c2.fillRect(10, 10, 34, 204);
  c2.fillStyle = '#10141b'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
  let px = 90; do { c2.font = '800 ' + px + 'px M, sans-serif'; px -= 2; } while (c2.measureText(PLATE).width > 920);
  c2.fillText(PLATE, 534, 116);
  const plateMap = new THREE.CanvasTexture(pc); plateMap.colorSpace = THREE.SRGBColorSpace; plateMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const plateMat = new THREE.MeshBasicMaterial({map: plateMap, transparent: true, color: 0xdddddd});
  car.updateMatrixWorld(true);
  const old = node('License_Plate'), box = new THREE.Box3().setFromObject(old);
  const body = []; car.traverse(o => { if (o.isMesh && !/^Wheel/.test(o.parent.name)) body.push(o); });
  const ray = new THREE.Raycaster();
  const plates = [[-1, box.getCenter(new THREE.Vector3()).y], [1, .27]].map(([dir, y]) => {
    let z = -Infinity;                       /* самая выступающая точка бампера под всей табличкой */
    for (const x of [-.3, -.15, 0, .15, .3]) for (const dy of [-.06, 0, .06]) {
      ray.set(new THREE.Vector3(x, y + dy, dir * 6), new THREE.Vector3(0, 0, -dir));
      const hit = ray.intersectObjects(body, false)[0];
      if (hit) z = Math.max(z, hit.point.z * dir);
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.68, .149), plateMat);
    m.position.set(0, y, dir * (z + .012)); if (dir < 0) m.rotation.y = Math.PI;
    car.add(m); car.updateMatrixWorld(true);
    if (dir < 0) old.parent.attach(m);       /* задний номер уезжает вместе со своей панелью */
    return m;
  });
  old.visible = false;

  /* повернуть пальцем или мышью */
  let drag = 0, grab = null, dirty = true;
  story.addEventListener('pointerdown', e => { if (!e.target.closest('.box')) grab = e.clientX; });
  addEventListener('pointermove', e => { if (grab !== null) { drag -= (e.clientX - grab) * .008; grab = e.clientX; } });
  ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { grab = null; }));

  let W = 0, H = 0;
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight; const phone = W <= 860;
    renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.6 : 1.75)); renderer.setSize(W, H, false);
    cam.aspect = W / H;
    cam.setViewOffset(W, H, phone ? 0 : -W * .2, phone ? H * .23 : -H * .03, W, H);
  }
  addEventListener('resize', size); size();

  const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const read = () => Math.max(0, Math.min(K.length - 1, -story.getBoundingClientRect().top / steps[0].offsetHeight));
  let cur = read(), last = 0, t0 = null, roll = 0;
  const target = new THREE.Vector3();

  function draw(now) {
    requestAnimationFrame(draw);
    const dt = Math.min(50, now - last || 16); last = now;
    if (story.getBoundingClientRect().bottom < 0) return;
    if (t0 === null) t0 = now;
    const intro = still || cur > .5 ? 1 : Math.min(1, (now - t0) / 2200), q = 1 - Math.pow(1 - intro, 3);
    const goal = read();
    cur = still ? goal : cur + (goal - cur) * Math.min(1, dt / 130);
    if (grab === null) drag *= Math.pow(.5, dt / 900);
    const i = Math.min(K.length - 2, Math.floor(cur)), f = cur - i, t = ease((f - .08) / .84), A = K[i], B = K[i + 1];
    const v = k => (A[k] || 0) + ((B[k] || 0) - (A[k] || 0)) * t;

    const x = v('x'), w = v('w'), br = v('br'), go = v('go');
    hood(v('h')); doors.forEach(fn => fn(v('d_'))); hatch(v('b')); top.forEach(fn => fn(v('r')));
    if (!still) roll += go * dt * .011;
    const turn = roll + (1 - q) * -14;
    wheels.forEach(o => {
      o.w.children.forEach((c, n) => {
        c.position.copy(o.home[n]);
        if (o.outer.includes(c)) { c.position.x += o.side * .85 * w; if (o === fr) { c.position.z += 1.5 * br; c.position.x -= .5 * br; } }
        if (o.spin.includes(c)) c.rotation.x = turn;
      });
    });
    car.position.set(0, go && !still ? Math.sin(now / 70) * .004 * go : 0, (1 - q) * -5);

    plateMat.opacity = 1 - .9 * x;
    car.traverse(o => {
      if (!o.isMesh || plates.includes(o)) return;
      const m = o.material, glass = m.name === 'Glass';
      if (solid.test(m.name) || hot.has(m)) return;
      const need = x > .01 || glass;
      if (m.transparent !== need) { m.transparent = need; m.needsUpdate = true; }
      m.opacity = (glass ? .32 : 1) * (1 - .9 * x); m.depthWrite = !need;
    });
    const on = (t < .5 ? A.on : B.on), s = Math.abs(t - .5) * 2, pulse = still ? .5 : .5 + .5 * Math.sin(now / 260);
    for (const n in glow) for (const m of glow[n]) {
      const lit = n === on;
      if (!m.userData.e) m.userData.e = {c: m.emissive.clone(), i: m.emissiveIntensity, map: m.emissiveMap};
      const e = m.userData.e;
      if (lit && n !== 'light') { m.emissive.set(0xff6a00); m.emissiveIntensity = s * ({wheel: .008, engine: .012, brake: .16, axle: .8}[n]) * (.45 + pulse); }
      else { m.emissive.copy(e.c); m.emissiveIntensity = lit ? e.i * (1 + 3 * s * pulse) : e.i; }
    }
    lamps.forEach(l => { l.material.opacity = on === 'light' ? s * (.55 + .45 * pulse) : (go ? go * .8 : (cur < .4 ? .35 * q : 0)); });

    const sc = (A.scan ? 1 - t : 0) + (B.scan ? t : 0);
    scan.position.z = still ? 0 : Math.sin(now / 800) * 2.3;
    scan.children[0].material.opacity = .16 * sc; frame.material.opacity = .95 * sc;
    lanes.forEach(l => { l.material.opacity = .55 * go; l.position.z = ((l.userData.z - roll * .38 + 7.2) % 14.4 + 14.4) % 14.4 - 7.2; });
    ring.material.opacity = .55 * (1 - go); ring.visible = go < .99;

    const aspect = W / H, d0 = v('d'), fit = Math.max(1, (d0 > 6 ? 1.18 : .82) / aspect);
    const a = A.a + (B.a - A.a) * t + drag + (cur < .3 && !still ? Math.sin(now / 2600) * .12 : 0) - (1 - q) * 1.4;
    const e = v('e'), d = d0 * fit;
    target.set(...[0, 1, 2].map(k => A.t[k] + (B.t[k] - A.t[k]) * t));
    cam.position.set(target.x + Math.sin(a) * Math.cos(e) * d, target.y + Math.sin(e) * d, target.z + Math.cos(a) * Math.cos(e) * d);
    cam.lookAt(target);
    renderer.render(scene, cam);
  }
  loader.classList.add('done'); setTimeout(() => loader.remove(), 700);
  setPaint(0);
  requestAnimationFrame(draw);
  window.carReady = true;
  window.plateInfo = plates.map(m => m.position.toArray().map(v => +v.toFixed(2)));
}
