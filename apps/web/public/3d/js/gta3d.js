// 3D Street 360° — GTA: Neon City (remake for clarity, ease of play)
// - Characters: 8 Blocky characters (Vuena, CC0) with original idle/walk/run/punch animations.
// - City, car: Kenney City Kit / Car Kit (CC0). Animal: Quaternius (CC0).
// - Sky: Poly Haven HDRI 360° (CC0). three.js r160 (MIT), vendored locally.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerpAngle = (a, b, t) => {
  let d = b - a; d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * t;
};

// ---------------------------------------------------------------------------
// City constant (1 Kenney tile = 9 m)
// ---------------------------------------------------------------------------
const TILE = 9, GRID = 11, HALF = 5;
const ROADS = [-36, 0, 36];
const BLOCKS = [-18, 18];
const BOUND = 46.5;
const CAR_SCALE = 1.5;
const CAR_R = 0.3 * CAR_SCALE;
const BASE_Y = 0.1;
const cellX = (i) => (i - HALF) * TILE;

const KIT_DIR = {
  roads: 'kenney_city-kit-roads',
  commercial: 'kenney_city-kit-commercial',
  suburban: 'kenney_city-kit-suburban',
  industrial: 'kenney_city-kit-industrial',
  cars: 'kenney_car-kit',
};
const kitUrl = (kit, name) =>
  encodeURI('assets/extra/kits-cc0/' + KIT_DIR[kit] + '/Models/GLB format/' + name + '.glb');

const CHARS = [
  ['blocky_01_hero', 'Warrior', '⚔️'],
  ['blocky_03_knight', 'Knight', '🛡️'],
  ['blocky_05_wizard', 'Mage', '🧙'],
  ['blocky_06_pirate', 'Pirate', '🏴‍☠️'],
  ['blocky_07_astronaut', 'Astronaut', '🚀'],
  ['blocky_08_robot', 'Robot', '🤖'],
  ['blocky_09_zombie', 'Zombie', '🧟'],
  ['blocky_19_princess', 'Princess', '👑'],
];

// [kit, model, x, z, rotY, scale, collide]
const BUILDINGS = [
  ['commercial', 'building-skyscraper-a', 17, 18, 0, 9, true],
  ['commercial', 'building-b', 9, 25, 0, 9, true],
  ['commercial', 'building-e', 25.5, 10, Math.PI / 2, 9, true],
  ['suburban', 'tree-small', 25.5, 25.5, 0, 9, false],
  ['commercial', 'building-a', 11, -12, -Math.PI / 2, 9, true],
  ['commercial', 'building-c', 23.5, -22.5, 0, 9, true],
  ['suburban', 'tree-large', 8, -25, 0, 9, false],
  ['suburban', 'tree-small', 25.5, -8, 0, 9, false],
  ['suburban', 'building-type-a', -23.5, 22.5, 0, 9, true],
  ['suburban', 'building-type-c', -11, 24, 0, 9, true],
  ['suburban', 'building-type-e', -24, 10.5, Math.PI / 2, 9, true],
  ['suburban', 'tree-large', -8, 10.5, 0, 9, false],
  ['suburban', 'tree-large', -9.5, 28, 0, 9, false],
  ['industrial', 'building-a', -16.5, -16, 0, 9, true],
  ['industrial', 'shipping-container-a', -12, -26.5, 0, 6, true],
  ['industrial', 'water-tower', -25.5, -9.5, 0, 9, true],
  ['industrial', 'shipping-container-a', -25, -26.5, 0, 6, true],
];

const PROPS = [
  ...ROADS.flatMap((cx) => ROADS.flatMap((cz) => [
    ['roads', 'traffic-light', cx + 3.9, cz + 3.9, Math.PI, 9, false],
    ['roads', 'traffic-light', cx - 3.9, cz - 3.9, 0, 9, false],
  ])),
  ...ROADS.flatMap((cx) => [-18, 18].flatMap((cz) => [
    ['roads', 'light-square', cx + 3.95, cz, Math.PI / 2, 9, false],
    ['roads', 'light-square', cx, cz + 3.95, 0, 9, false],
  ])),
  ['roads', 'dumpster', 5.3, 15, 0, 9, true],
  ['roads', 'dumpster', -5.3, -15, Math.PI, 9, true],
  ['roads', 'construction-cone', -33.2, 12, 0, 9, false],
  ['roads', 'construction-cone', -33.2, 15, 0, 9, false],
  ['roads', 'construction-cone', -33.2, 18, 0, 9, false],
  ...[-36, 0, 36].flatMap((c) => [
    ['roads', 'construction-barrier', c, -48.2, 0, 9, false],
    ['roads', 'construction-barrier', c, 48.2, 0, 9, false],
    ['roads', 'construction-barrier', -48.2, c, Math.PI / 2, 9, false],
    ['roads', 'construction-barrier', 48.2, c, Math.PI / 2, 9, false],
  ]),
];

const PARKED = [
  ['taxi', 38.2, 12, 0],
  ['hatchback-sports', 33.8, -14, Math.PI],
  ['van', 2.45, -16, 0],
  ['suv', -2.45, 21, Math.PI],
  ['police', -14, 33.8, -Math.PI / 2],
  ['delivery', 16, 38.2, Math.PI / 2],
];

// ---------------------------------------------------------------------------
// Missions (clear, sequential 4 missions)
// ---------------------------------------------------------------------------
const MISSIONS = [
  {
    title: 'Delivery', reward: 300, time: 85,
    goal: 'Drive to the pickup point (orange ring), then deliver to the drop-off.',
    steps: [
      { text: 'Drive to the pickup point', pos: [-36, 36], r: 9, done: 'Cargo picked up' },
      { text: 'Drive the delivery to the drop-off', pos: [36, 36], r: 9, done: 'Delivered' },
    ],
  },
  {
    title: 'Pick up a passenger', reward: 400, time: 95, npc: true,
    goal: 'Pick up the passenger on the sidewalk, then take them to the drop-off.',
    steps: [
      { text: 'Pick up the passenger on the sidewalk', pos: [2.4, 40.6], r: 10, done: 'Passenger on board' },
      { text: 'Take the passenger to the drop-off', pos: [-36, -36], r: 9, done: 'Passenger dropped off' },
    ],
  },
  {
    title: 'Chase', reward: 500, time: 95, chase: true, hold: 3.5, radius: 11,
    goal: 'Follow the red taxi and stay within 11 m for 3.5 seconds.',
  },
  {
    title: 'Checkpoint race', reward: 600, time: 95,
    goal: 'Drive through all 4 orange rings in map order.',
    cps: [[0, -36], [36, 0], [0, 36], [-36, 0]], r: 9,
  },
];
const SUSPECT_ROUTE = [[-36, -36], [-36, 36], [36, 36], [36, -36]];
const SUSPECT_SPEED = 7.0;

// ---------------------------------------------------------------------------
// three.js: scene, light, sky
// ---------------------------------------------------------------------------
const stage = $('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc0e8);
scene.fog = new THREE.Fog(0xa7c2df, 95, 235);

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 420);

scene.add(new THREE.HemisphereLight(0xdcecff, 0x4a5a3a, 1.0));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.3);
sun.position.set(42, 78, 26);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -62; sun.shadow.camera.right = 62;
sun.shadow.camera.top = 62; sun.shadow.camera.bottom = -62;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 200;
sun.shadow.bias = -0.0006;
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.2));

let skyReady = false;
new RGBELoader().load('assets/extra/sky/urban_street_01_1k.hdr', (tex) => {
  tex.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = tex;
  scene.environment = tex;
  scene.backgroundIntensity = 0.85;
  scene.environmentIntensity = 0.5;
  skyReady = true;
}, undefined, (e) => console.warn('sky', e));

const world = new THREE.Group();
scene.add(world);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------------------
// Game status
// ---------------------------------------------------------------------------
const loader = new GLTFLoader();
const protoCache = new Map();
const staticBoxes = [];
const keys = new Set();
const touchKeys = new Set();

const player = { mode: 'foot', x: 0, z: 3, yaw: 0, speed: 0, punchT: 0, char: null, charId: null, loading: false };
const car = { x: 0, z: 6.4, yaw: 0, speed: 0, steer: 0, wheelRot: 0, g: null, wheels: null, rests: null, obj: null };
const suspect = { x: 36, z: -36, yaw: -Math.PI / 2, ti: 0, speed: SUSPECT_SPEED, g: null, visible: false };
const game = {
  phase: 'menu', missionIdx: 0, step: 0, cp: 0, timeLeft: 0, money: 0,
  chaseT: 0, nextT: 0, autoOrbit: false, charPick: 'blocky_01_hero', worldReady: false,
  npcReady: false, animalsReady: false, natureReady: false, error: null,
};
let camYaw = Math.PI, camPitch = 0.10, camDist = 7.0, lastDragT = -99;
const npcs = { passenger: null, walkers: [] };
const animals = [];
let marker = null, markerRing = null, markerBeam = null;
let animT = 0, toastT = 0;

// ---------------------------------------------------------------------------
// Load a shared model
// ---------------------------------------------------------------------------
function getProto(kit, name) {
  const key = kit + '/' + name;
  const cur = protoCache.get(key);
  if (cur) return typeof cur.then === 'function' ? cur : Promise.resolve(cur);
  const p = loader.loadAsync(kitUrl(kit, name)).then((g) => {
    protoCache.set(key, g.scene);
    return g.scene;
  }).catch((err) => {
    console.warn('kit', key, err);
    protoCache.delete(key);
    return null;
  });
  protoCache.set(key, p);
  return p;
}

async function preloadKits() {
  const lists = {
    roads: ['road-straight', 'road-crossroad', 'traffic-light', 'light-square', 'dumpster', 'construction-cone', 'construction-barrier'],
    commercial: ['building-skyscraper-a', 'building-a', 'building-b', 'building-c', 'building-e',
      'low-detail-building-a', 'low-detail-building-b', 'low-detail-building-c', 'low-detail-building-d',
      'low-detail-building-e', 'low-detail-building-f', 'low-detail-building-g', 'low-detail-building-h',
      'low-detail-building-wide-a', 'low-detail-building-wide-b'],
    suburban: ['building-type-a', 'building-type-c', 'building-type-e', 'tree-large', 'tree-small'],
    industrial: ['building-a', 'shipping-container-a', 'water-tower'],
    cars: ['sedan', 'taxi', 'van', 'police', 'suv', 'hatchback-sports', 'delivery'],
  };
  const jobs = [];
  for (const [kit, names] of Object.entries(lists)) for (const n of names) jobs.push(getProto(kit, n));
  await Promise.all(jobs);
}

function placeProto(kit, name, x, z, rotY = 0, scale = TILE, y = 0.11, collide = false) {
  const proto = protoCache.get(kit + '/' + name);
  let src = proto;
  // protoCache saves Promise or scene
  if (src && typeof src.then === 'function') return null;
  if (!src) return null;
  const o = src.clone(true);
  o.traverse((m) => { if (m.isMesh) { m.castShadow = kit !== 'roads'; m.receiveShadow = true; } });
  o.position.set(x, y, z);
  o.rotation.y = rotY;
  o.scale.setScalar(scale);
  world.add(o);
  if (collide) {
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o);
    if (!b.isEmpty()) staticBoxes.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z });
  }
  return o;
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qw = new THREE.Quaternion();

function makeCar(name, x, z, yaw, collide = true) {
  const proto = protoCache.get('cars/' + name);
  if (!proto || typeof proto.then === 'function') return null;
  const obj = proto.clone(true);
  obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  obj.scale.setScalar(CAR_SCALE);
  obj.position.y = 0.3 * CAR_SCALE;
  const g = new THREE.Group();
  g.add(obj);
  g.position.set(x, BASE_Y, z);
  g.rotation.y = yaw;
  world.add(g);
  const wheels = {}, rests = {};
  for (const [k, wn] of [['fl', 'wheel-front-left'], ['fr', 'wheel-front-right'], ['bl', 'wheel-back-left'], ['br', 'wheel-back-right']]) {
    const w = obj.getObjectByName(wn);
    if (w) { wheels[k] = w; rests[k] = w.quaternion.clone(); }
  }
  if (collide) {
    const hw = 0.82 * CAR_SCALE, hl = 1.32 * CAR_SCALE;
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
    const hx = c * hw + s * hl, hz = s * hw + c * hl;
    staticBoxes.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz });
  }
  return { g, obj, wheels, rests };
}

async function buildWorld() {
  await preloadKits();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260),
    new THREE.MeshStandardMaterial({ color: 0x4f8b4a, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.03; ground.receiveShadow = true; world.add(ground);

  for (const bx of BLOCKS) for (const bz of BLOCKS) {
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(27, 27), new THREE.MeshStandardMaterial({ color: 0xb6bbc4, roughness: 0.95 }));
    walk.rotation.x = -Math.PI / 2; walk.position.set(bx, 0.105, bz); walk.receiveShadow = true; world.add(walk);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(21, 21), new THREE.MeshStandardMaterial({ color: 0x5b8c4c, roughness: 1 }));
    lawn.rotation.x = -Math.PI / 2; lawn.position.set(bx, 0.112, bz); lawn.receiveShadow = true; world.add(lawn);
  }

  for (let ix = 0; ix < GRID; ix++) for (let iz = 0; iz < GRID; iz++) {
    const rx = ix === 1 || ix === 5 || ix === 9;
    const rz = iz === 1 || iz === 5 || iz === 9;
    if (!rx && !rz) continue;
    const x = cellX(ix), z = cellX(iz);
    if (rx && rz) placeProto('roads', 'road-crossroad', x, z, 0, TILE, 0.1, false);
    else if (rz) placeProto('roads', 'road-straight', x, z, 0, TILE, 0.1, false);
    else placeProto('roads', 'road-straight', x, z, Math.PI / 2, TILE, 0.1, false);
  }

  for (const [kit, name, x, z, rot, scale, collide] of BUILDINGS) placeProto(kit, name, x, z, rot, scale, 0.11, collide);
  for (const [kit, name, x, z, rot, scale, collide] of PROPS) placeProto(kit, name, x, z, rot, scale, 0.11, collide);

  const lowNames = ['low-detail-building-a', 'low-detail-building-b', 'low-detail-building-c', 'low-detail-building-d',
    'low-detail-building-e', 'low-detail-building-f', 'low-detail-building-g', 'low-detail-building-h',
    'low-detail-building-wide-a', 'low-detail-building-wide-b'];
  for (let ix = 0; ix < GRID; ix++) for (let iz = 0; iz < GRID; iz++) {
    const rx = ix === 1 || ix === 5 || ix === 9;
    const rz = iz === 1 || iz === 5 || iz === 9;
    if (rx || rz) continue;
    if (!(ix === 0 || ix === 10 || iz === 0 || iz === 10)) continue;
    const n = lowNames[(ix * 7 + iz * 13) % lowNames.length];
    const rot = (((ix * 5 + iz * 3) % 4) * Math.PI) / 2;
    placeProto('commercial', n, cellX(ix), cellX(iz), rot, 8, 0.11, true);
  }

  for (const [name, x, z, yaw] of PARKED) makeCar(name, x, z, yaw, true);
  const pc = makeCar('sedan', car.x, car.z, car.yaw, false);
  if (pc) { car.g = pc.g; car.wheels = pc.wheels; car.rests = pc.rests; car.obj = pc.obj; }
  const sc = makeCar('taxi', suspect.x, suspect.z, suspect.yaw, false);
  if (sc) { suspect.g = sc.g; suspect.g.visible = false; }

  // target marking ring
  marker = new THREE.Group();
  markerRing = new THREE.Mesh(new THREE.RingGeometry(4.3, 5.1, 48),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  markerRing.rotation.x = -Math.PI / 2; markerRing.position.y = 0.14;
  markerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 18, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  markerBeam.position.y = 9;
  marker.add(markerRing, markerBeam);
  marker.visible = false;
  world.add(marker);
  buildMapBg();
}

function buildMapBg() {
  const W = $('map').width, H = $('map').height;
  mapScale = W / (2 * 54);
  const g = mapBg.getContext('2d');
  const mx = (x) => W / 2 + x * mapScale, mz = (z) => H / 2 + z * mapScale;
  g.fillStyle = '#1b2238'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2c4633';
  for (const bx of BLOCKS) for (const bz of BLOCKS) g.fillRect(mx(bx - 13.5), mz(bz - 13.5), 27 * mapScale, 27 * mapScale);
  g.strokeStyle = '#565f7c'; g.lineWidth = 7.6 * mapScale; g.lineCap = 'square';
  for (const r of ROADS) {
    g.beginPath(); g.moveTo(mx(r), mz(-54)); g.lineTo(mx(r), mz(54)); g.stroke();
    g.beginPath(); g.moveTo(mx(-54), mz(r)); g.lineTo(mx(54), mz(r)); g.stroke();
  }
  g.strokeStyle = '#8b95b8'; g.lineWidth = Math.max(1, 0.3 * mapScale); g.setLineDash([5, 6]);
  for (const r of ROADS) {
    g.beginPath(); g.moveTo(mx(r), mz(-54)); g.lineTo(mx(r), mz(54)); g.stroke();
    g.beginPath(); g.moveTo(mx(-54), mz(r)); g.lineTo(mx(54), mz(r)); g.stroke();
  }
  g.setLineDash([]);
  g.fillStyle = '#646f9e';
  for (const b of staticBoxes) g.fillRect(mx(b.minX), mz(b.minZ), (b.maxX - b.minX) * mapScale, (b.maxZ - b.minZ) * mapScale);
}
const mapBg = document.createElement('canvas');
mapBg.width = 344; mapBg.height = 344;
let mapScale = 1;
const mapCtx = $('map').getContext('2d');

function drawMap() {
  const W = mapBg.width, H = mapBg.height;
  const mx = (x) => W / 2 + x * mapScale, mz = (z) => H / 2 + z * mapScale;
  mapCtx.drawImage(mapBg, 0, 0);
  const t = markerTarget();
  if (t && game.phase === 'play') {
    mapCtx.strokeStyle = '#ffb347'; mapCtx.lineWidth = 3;
    mapCtx.beginPath(); mapCtx.arc(mx(t[0]), mz(t[1]), 7 + 2 * Math.sin(animT * 5), 0, Math.PI * 2); mapCtx.stroke();
    mapCtx.fillStyle = '#ffb347';
    mapCtx.beginPath(); mapCtx.arc(mx(t[0]), mz(t[1]), 3.5, 0, Math.PI * 2); mapCtx.fill();
  }
  if (suspect.visible) {
    mapCtx.fillStyle = '#ff4d4d';
    mapCtx.beginPath(); mapCtx.arc(mx(suspect.x), mz(suspect.z), 4.5, 0, Math.PI * 2); mapCtx.fill();
  }
  if (player.mode === 'car') {
    mapCtx.save(); mapCtx.translate(mx(car.x), mz(car.z)); mapCtx.rotate(Math.PI + car.yaw);
    mapCtx.fillStyle = '#5fd3ff';
    mapCtx.beginPath(); mapCtx.moveTo(0, -7); mapCtx.lineTo(4.5, 5); mapCtx.lineTo(-4.5, 5); mapCtx.closePath(); mapCtx.fill();
    mapCtx.restore();
  } else {
    mapCtx.fillStyle = '#ffe066'; mapCtx.strokeStyle = '#141828'; mapCtx.lineWidth = 2;
    mapCtx.beginPath(); mapCtx.arc(mx(player.x), mz(player.z), 5, 0, Math.PI * 2); mapCtx.fill(); mapCtx.stroke();
  }
}

// ---------------------------------------------------------------------------
// Blocky character (original animation: idle, walk, run, punch, wave...)
// ---------------------------------------------------------------------------
async function loadBlocky(id) {
  const gltf = await loader.loadAsync('assets/models/blocky/' + id + '.glb');
  const root = new THREE.Group();
  const inner = gltf.scene;
  inner.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const h = Math.max(0.2, box.max.y - box.min.y);
  const sc = 1.7 / h;
  inner.scale.setScalar(sc);
  inner.position.y = -box.min.y * sc;
  root.add(inner);
  const mixer = new THREE.AnimationMixer(inner);
  const actions = {};
  for (const clip of gltf.animations || []) actions[clip.name] = mixer.clipAction(clip);
  const ch = { root, mixer, actions, cur: '', oneShot: 0 };
  playAnim(ch, 'idle');
  return ch;
}

function playAnim(ch, name, { once = false, speed = 1 } = {}) {
  if (!ch || !ch.actions) return;
  const next = ch.actions[name] || ch.actions.idle;
  if (!next) return;
  if (once) {
    const a = next;
    a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.timeScale = speed; a.play();
    ch.cur = name; ch.oneShot = 0.55;
    return;
  }
  if (ch.cur === name) { next.timeScale = speed; return; }
  next.reset(); next.timeScale = speed; next.setLoop(THREE.LoopRepeat, Infinity); next.play();
  const prev = ch.actions[ch.cur];
  if (prev && prev !== next) next.crossFadeFrom(prev, 0.15, false);
  ch.cur = name;
}

function updateChar(ch, dt) {
  if (!ch) return;
  ch.mixer.update(dt);
  if (ch.oneShot > 0) {
    ch.oneShot -= dt;
    if (ch.oneShot <= 0) {
      ch.cur = '';
      const prev = ch.actions.punch;
      playAnim(ch, 'idle');
      const idle = ch.actions.idle;
      if (prev && idle && prev !== idle) { idle.crossFadeFrom(prev, 0.12, false); }
      ch.cur = 'idle';
    }
  }
}

async function setPlayerCharacter(id) {
  if (player.loading) return;
  player.loading = true;
  try {
    const ch = await loadBlocky(id);
    if (player.char) world.remove(player.char.root);
    player.char = ch;
    player.charId = id;
    ch.root.position.set(player.x, BASE_Y, player.z);
    ch.root.rotation.y = player.yaw;
    ch.root.visible = player.mode === 'foot';
    world.add(ch.root);
  } finally {
    player.loading = false;
  }
}

async function loadNpcs() {
  try {
    const [a, b, c] = await Promise.all([loadBlocky('blocky_03_knight'), loadBlocky('blocky_19_princess'), loadBlocky('blocky_05_wizard')]);
    a.root.position.set(3.9, BASE_Y, -22); a.root.rotation.y = 0;
    b.root.position.set(-3.9, BASE_Y, 16); b.root.rotation.y = Math.PI;
    world.add(a.root, b.root);
    playAnim(a, 'walk', { speed: 1.1 });
    playAnim(b, 'walk', { speed: 1.1 });
    npcs.walkers = [
      { ch: a, x: 3.9, min: -32, max: 32, z: -22, axis: 'z', dir: 1, speed: 1.8, yaw: 0 },
      { ch: b, x: -3.9, min: -32, max: 32, z: 16, axis: 'z', dir: -1, speed: 1.7, yaw: Math.PI },
    ];
    // guest mission 2
    c.root.position.set(2.6, BASE_Y, 41);
    c.root.rotation.y = Math.PI;
    c.root.visible = false;
    world.add(c.root);
    playAnim(c, 'wave', { speed: 1.2 });
    npcs.passenger = c;
    game.npcReady = true;
  } catch (e) { console.warn('npc', e); }
}

// Animals walking around the street (Quaternius CC0)
const ANIMAL_FILES = ['Horse', 'Cow', 'Deer', 'Wolf', 'Fox', 'Sheep', 'Pig', 'ShibaInu', 'Husky'];
const ANIMAL_SPOTS = [[-46, -46], [-45, 45], [46, -45], [44, 44], [0, 46], [46, 0], [-46, 0], [0, -46], [18, 46]];
async function loadAnimals() {
  const mixers = [];
  for (let i = 0; i < ANIMAL_SPOTS.length; i++) {
    const name = ANIMAL_FILES[i % ANIMAL_FILES.length];
    try {
      const gltf = await loader.loadAsync('assets/extra/animals/' + name + '.glb');
      const root = gltf.scene;
      root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const h = Math.max(0.3, box.max.y - box.min.y);
      const sc = clamp(1.5 / h, 0.5, 2.6);
      root.scale.setScalar(sc);
      root.position.set(ANIMAL_SPOTS[i][0], 0.11 - box.min.y * sc, ANIMAL_SPOTS[i][1]);
      root.rotation.y = (i * 1.7) % (Math.PI * 2);
      world.add(root);
      if (gltf.animations && gltf.animations.length) {
        const mixer = new THREE.AnimationMixer(root);
        const clip = gltf.animations.find((cl) => /idle/i.test(cl.name)) || gltf.animations[0];
        mixer.clipAction(clip).play();
        mixers.push(mixer);
      }
      animals.push({ root, x: ANIMAL_SPOTS[i][0], z: ANIMAL_SPOTS[i][1], yaw: root.rotation.y, t: Math.random() * 10 });
    } catch (e) { console.warn('animal', name, e); }
  }
  game.animalsReady = true;
  return mixers;
}
let animalMixers = [];

// Trees, bushes, rocks, rocky mountains: 3D CC0 model available (Quaternius stylized nature) in public/3d/assets/extra/nature
const NATURE_FILES = ['CommonTree_Dead_1', 'BirchTree_Dead_1', 'Willow_Dead_1', 'Bush_1', 'BushBerries_1', 'Rock_Moss_1', 'Rock_Moss_3', 'Rock_Moss_5', 'Rock_1', 'Rock_2'];
let natureCount = 0;
async function loadNature() {
  const protos = [];
  for (const f of NATURE_FILES) {
    try { const g = await loader.loadAsync('assets/extra/nature/' + f + '.glb'); protos.push(g.scene); }
    catch (e) { console.warn('nature', f, e); protos.push(null); }
  }
  const valid = protos.filter(Boolean);
  if (!valid.length) { game.natureReady = true; return; }
  const place = (proto, x, z, targetH, rotY) => {
    const o = proto.clone(true);
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o);
    const hh = Math.max(0.1, b.max.y - b.min.y);
    const sc = targetH / hh;
    o.scale.setScalar(sc);
    o.position.set(x, 0.11 - b.min.y * sc, z);
    o.rotation.y = rotY;
    world.add(o);
    natureCount++;
    return o;
  };
  // 1) Ring of trees/bushes/rocks around the city (outside the fence)
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2 + 0.17;
    const rr = 51 + ((i * 7) % 10);
    const pi = i % 10;
    const proto = protos[pi] || valid[pi % valid.length];
    const isTree = pi <= 2;
    const isBush = pi >= 3 && pi <= 4;
    const hgt = isTree ? 10 + (i % 3) * 2 : isBush ? 4.5 + (i % 2) : 3.5 + (i % 3) * 1.2;
    place(proto, Math.cos(a) * rr, Math.sin(a) * rr, hgt, i * 1.7);
  }
  // 2) Distant rocky mountains (enlarged rock model) as the horizon
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.35;
    const rr = 72 + ((i * 11) % 18);
    const proto = protos[5 + (i % 5)] || valid[i % valid.length];
    place(proto, Math.cos(a) * rr, Math.sin(a) * rr, 20 + (i % 4) * 6, i * 1.3);
  }
  game.natureReady = true;
}

function updateAnimals(dt) {
  for (const m of animalMixers) m.update(dt);
  for (const a of animals) {
    a.t += dt;
    a.root.position.x = a.x + Math.cos(a.t * 0.22) * 1.5;
    a.root.position.z = a.z + Math.sin(a.t * 0.18) * 1.5;
    a.root.rotation.y = a.yaw + Math.sin(a.t * 0.3) * 0.7;
  }
}

// ---------------------------------------------------------------------------
// Collide
// ---------------------------------------------------------------------------
function resolveCircle(pt, r, boxes) {
  let hit = false;
  for (const b of boxes) {
    if (pt.x < b.minX - r || pt.x > b.maxX + r || pt.z < b.minZ - r || pt.z > b.maxZ + r) continue;
    const nx = clamp(pt.x, b.minX, b.maxX), nz = clamp(pt.z, b.minZ, b.maxZ);
    const dx = pt.x - nx, dz = pt.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2), push = r - d;
      pt.x += (dx / d) * push; pt.z += (dz / d) * push;
    } else {
      const l = pt.x - b.minX, rr = b.maxX - pt.x, t = pt.z - b.minZ, bb = b.maxZ - pt.z;
      const m = Math.min(l, rr, t, bb);
      if (m === l) pt.x = b.minX - r;
      else if (m === rr) pt.x = b.maxX + r;
      else if (m === t) pt.z = b.minZ - r;
      else pt.z = b.maxZ + r;
    }
    hit = true;
  }
  return hit;
}

function toggleCar() {
  if (game.phase !== 'play') return;
  if (player.mode === 'foot') {
    if (Math.hypot(player.x - car.x, player.z - car.z) < 5.5) {
      player.mode = 'car';
      if (player.char) player.char.root.visible = false;
      toast('In the car — W/S gas & brake, A/D steer, E exit', 2);
    } else {
      toast('Move near the car (within 5 m) then press E', 1.4);
    }
  } else {
    player.x = clamp(car.x + Math.cos(car.yaw) * 2.2, -BOUND, BOUND);
    player.z = clamp(car.z - Math.sin(car.yaw) * 2.2, -BOUND, BOUND);
    const p = { x: player.x, z: player.z };
    resolveCircle(p, 0.5, staticBoxes);
    player.x = p.x; player.z = p.z;
    player.mode = 'foot';
    player.yaw = car.yaw;
    car.speed *= 0.4;
    if (player.char) player.char.root.visible = true;
    toast('Exited the car', 1);
  }
}

function resetToRoad() {
  if (game.phase !== 'play') return;
  const obj = player.mode === 'car' ? car : player;
  const nx = ROADS.reduce((a, b) => (Math.abs(b - obj.x) < Math.abs(a - obj.x) ? b : a), ROADS[0]);
  const nz = ROADS.reduce((a, b) => (Math.abs(b - obj.z) < Math.abs(a - obj.z) ? b : a), ROADS[0]);
  if (Math.abs(obj.x - nx) <= Math.abs(obj.z - nz)) { obj.x = nx; obj.z = clamp(obj.z, -BOUND, BOUND); }
  else { obj.z = nz; obj.x = clamp(obj.x, -BOUND, BOUND); }
  if (player.mode === 'car') {
    car.speed = 0; car.steer = 0;
    player.x = car.x; player.z = car.z;
    if (car.g) { car.g.position.set(car.x, BASE_Y, car.z); car.g.rotation.y = car.yaw; }
    camYaw = car.yaw + Math.PI;
  } else if (player.char) {
    player.char.root.position.set(player.x, BASE_Y, player.z);
  }
  toast('Returned to the nearest road', 1.2);
}

function punch() {
  if (game.phase !== 'play' || player.mode !== 'foot' || !player.char) return;
  if (player.punchT > 0) return;
  player.punchT = 0.55;
  playAnim(player.char, 'punch', { once: true, speed: 1.6 });
}

// ---------------------------------------------------------------------------
// Player/vehicle updates
// ---------------------------------------------------------------------------
function updateFoot(dt) {
  const K = new Set([...keys, ...touchKeys]);
  let ix = 0, iz = 0;
  if (K.has('w') || K.has('arrowup')) iz += 1;
  if (K.has('s') || K.has('arrowdown')) iz -= 1;
  if (K.has('a') || K.has('arrowleft')) ix -= 1;
  if (K.has('d') || K.has('arrowright')) ix += 1;
  const run = K.has('shift');
  let moving = false, sp = 0;
  if ((ix || iz) && player.punchT <= 0.25) {
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
    const l = Math.hypot(dx, dz);
    if (l > 1e-4) {
      dx /= l; dz /= l; moving = true;
      sp = run ? 8.4 : 4.8;
      player.x += dx * sp * dt; player.z += dz * sp * dt;
      player.yaw = lerpAngle(player.yaw, Math.atan2(dx, dz), Math.min(1, dt * 14));
      if (player.char) player.char.root.rotation.y = player.yaw;
    }
  }
  player.speed = sp;
  if (player.punchT > 0) player.punchT = Math.max(0, player.punchT - dt);
  const pt = { x: player.x, z: player.z };
  resolveCircle(pt, 0.5, staticBoxes);
  player.x = pt.x; player.z = pt.z;
  // Does not penetrate the vehicle
  if (car.g) {
    const dx = player.x - car.x, dz = player.z - car.z, d = Math.hypot(dx, dz);
    if (d < 1.9 && d > 1e-4) { player.x += (dx / d) * (1.9 - d); player.z += (dz / d) * (1.9 - d); }
  }
  player.x = clamp(player.x, -BOUND, BOUND);
  player.z = clamp(player.z, -BOUND, BOUND);
  if (player.char) {
    player.char.root.position.set(player.x, BASE_Y, player.z);
    if (player.punchT <= 0.1) {
      if (moving) playAnim(player.char, run ? 'run' : 'walk', { speed: run ? 1.45 : 1.25 });
      else playAnim(player.char, 'idle');
    }
    updateChar(player.char, dt);
  }
}

function updateCar(dt) {
  const inCar = player.mode === 'car';
  const K = new Set([...keys, ...touchKeys]);
  let thr = 0, brk = 0, st = 0, hb = false;
  if (inCar) {
    thr = (K.has('w') || K.has('arrowup')) ? 1 : 0;
    brk = (K.has('s') || K.has('arrowdown')) ? 1 : 0;
    st = ((K.has('a') || K.has('arrowleft')) ? 1 : 0) - ((K.has('d') || K.has('arrowright')) ? 1 : 0);
    hb = K.has(' ');
  }
  const MAXF = 19, MAXR = 8;
  car.steer += (st - car.steer) * Math.min(1, dt * 10);
  let accel = 0;
  if (thr > 0) accel += car.speed < -0.5 ? 20 : 13 * Math.max(0.15, 1 - car.speed / MAXF);
  if (brk > 0) accel -= car.speed > 0.6 ? 22 : 8 * Math.max(0.2, 1 + car.speed / MAXR);
  car.speed += accel * dt;
  const drag = 1.0 + 0.022 * car.speed * car.speed + (hb ? 12 : 0);
  if (accel === 0 || Math.sign(accel) !== Math.sign(car.speed) || hb) {
    const dv = drag * dt;
    if (Math.abs(car.speed) <= dv) car.speed = 0;
    else car.speed -= Math.sign(car.speed) * dv;
  }
  car.speed = clamp(car.speed, -MAXR, MAXF);
  if (Math.abs(car.speed) > 0.02) {
    const speedDamp = Math.min(1, Math.abs(car.speed) / 4);
    const grip = hb ? 0.6 : 1;
    car.yaw += car.steer * 2.0 * grip * speedDamp * (car.speed >= 0 ? 1 : -1) * dt;
    car.x += Math.sin(car.yaw) * car.speed * dt;
    car.z += Math.cos(car.yaw) * car.speed * dt;
  }
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  const push = { x: 0, z: 0 };
  let hit = false;
  for (const off of [1.15, -1.15]) {
    const c = { x: car.x + fx * off, z: car.z + fz * off };
    const bx = c.x, bz = c.z;
    if (resolveCircle(c, 1.0, staticBoxes)) {
      car.x += c.x - bx; car.z += c.z - bz;
      push.x += c.x - bx; push.z += c.z - bz;
      hit = true;
    }
  }
  if (suspect.visible && suspect.g) {
    const dx = car.x - suspect.x, dz = car.z - suspect.z, d = Math.hypot(dx, dz);
    if (d < 2.7 && d > 1e-4) { car.x += (dx / d) * (2.7 - d); car.z += (dz / d) * (2.7 - d); hit = true; }
  }
  if (hit) {
    const along = (push.x * fx + push.z * fz) * Math.sign(car.speed || 1);
    if (along < -0.25) car.speed *= Math.max(-0.1, 1 - 9 * dt);
  }
  if (Math.abs(car.x) > BOUND) { car.x = clamp(car.x, -BOUND, BOUND); car.speed *= Math.max(0, 1 - 8 * dt); }
  if (Math.abs(car.z) > BOUND) { car.z = clamp(car.z, -BOUND, BOUND); car.speed *= Math.max(0, 1 - 8 * dt); }
  car.speed = Math.abs(car.speed) < 0.01 && accel === 0 ? 0 : car.speed;
  if (car.g) {
    car.g.position.set(car.x, BASE_Y, car.z);
    car.g.rotation.y = car.yaw;
  }
  if (car.wheels && car.obj) {
    car.wheelRot += (car.speed * dt) / CAR_R;
    for (const k of ['fl', 'fr', 'bl', 'br']) {
      const w = car.wheels[k];
      if (!w) continue;
      _euler.set(car.wheelRot, k === 'fl' || k === 'fr' ? car.steer * 0.3 : 0, 0);
      _qw.setFromEuler(_euler);
      w.quaternion.copy(car.rests[k]).multiply(_qw);
    }
  }
  if (inCar) {
    player.x = car.x; player.z = car.z; player.yaw = car.yaw;
    const now = performance.now() / 1000;
    if (game.autoOrbit) camYaw += dt * 0.65;
    else if (now - lastDragT > 1.2 && Math.abs(car.speed) > 0.6) {
      camYaw = lerpAngle(camYaw, car.yaw + Math.PI, Math.min(1, dt * 6));
    }
  }
}

// ---------------------------------------------------------------------------
// NPCs, animals, quests
// ---------------------------------------------------------------------------
function updateNpcs(dt) {
  for (const w of npcs.walkers) {
    if (w.axis === 'z') {
      w.z += w.dir * w.speed * dt;
      if (w.z > w.max) { w.z = w.max; w.dir = -1; }
      if (w.z < w.min) { w.z = w.min; w.dir = 1; }
      w.ch.root.position.set(w.x, BASE_Y, w.z);
      w.ch.root.rotation.y = w.dir > 0 ? 0 : Math.PI;
    }
    updateChar(w.ch, dt);
  }
  if (npcs.passenger) updateChar(npcs.passenger, dt);
}

function updateSuspect(dt) {
  if (!suspect.visible) return;
  const a = SUSPECT_ROUTE[suspect.ti], b = SUSPECT_ROUTE[(suspect.ti + 1) % SUSPECT_ROUTE.length];
  const dx = b[0] - suspect.x, dz = b[1] - suspect.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.6) { suspect.ti = (suspect.ti + 1) % SUSPECT_ROUTE.length; return; }
  suspect.x += (dx / d) * suspect.speed * dt;
  suspect.z += (dz / d) * suspect.speed * dt;
  suspect.yaw = Math.atan2(dx, dz);
  if (suspect.g) { suspect.g.position.set(suspect.x, BASE_Y, suspect.z); suspect.g.rotation.y = suspect.yaw; }
  void a;
}

function markerTarget() {
  const m = MISSIONS[game.missionIdx];
  if (!m) return null;
  if (game.phase !== 'play' && game.phase !== 'pause' && game.phase !== 'help') return null;
  if (m.cps) return m.cps[Math.min(game.cp, m.cps.length - 1)];
  if (m.chase) return suspect.visible ? [suspect.x, suspect.z] : null;
  const st = m.steps[Math.min(game.step, m.steps.length - 1)];
  return st ? st.pos : null;
}

function updateMarker(dt) {
  const t = markerTarget();
  if (!t || !marker) { if (marker) marker.visible = false; return; }
  marker.visible = true;
  marker.position.set(t[0], 0.12, t[1]);
  markerRing.scale.setScalar(1 + 0.06 * Math.sin(animT * 4));
  markerBeam.material.opacity = 0.2 + 0.08 * Math.sin(animT * 3);
}

function startMission(i) {
  const m = MISSIONS[i];
  game.missionIdx = i; game.step = 0; game.cp = 0; game.chaseT = 0;
  game.timeLeft = m.time; game.nextT = 0;
  if (npcs.passenger) {
    const on = !!m.npc;
    npcs.passenger.root.visible = on;
    if (on) { npcs.passenger.root.position.set(2.6, BASE_Y, 41); npcs.passenger.root.rotation.y = Math.PI; }
  }
  if (m.chase) {
    suspect.x = 36; suspect.z = -36; suspect.yaw = -Math.PI / 2; suspect.ti = 1; suspect.visible = true;
    if (suspect.g) { suspect.g.position.set(suspect.x, BASE_Y, suspect.z); suspect.g.visible = true; }
  } else {
    suspect.visible = false;
    if (suspect.g) suspect.g.visible = false;
  }
  toast('Mission ' + (i + 1) + '/' + MISSIONS.length + ': ' + m.title, 2.2);
  updateHud(true);
}

function completeMission() {
  const m = MISSIONS[game.missionIdx];
  game.money += m.reward;
  toast('✅ Completed “' + m.title + '"! +$' + m.reward, 1.8);
  game.nextT = 1.6;
}

function failMission() {
  if (game.phase !== 'play') return;
  game.phase = 'end';
  const m = MISSIONS[game.missionIdx];
  $('endTitle').textContent = '⏰ Time up!';
  $('endText').textContent = 'Mission “' + m.title + '” was not finished in time. You have $' + game.money + '.';
  $('btnRetry').textContent = 'Retry mission';
  $('btnAgain').classList.remove('hidden');
  $('endOv').classList.remove('hidden');
}

function winGame() {
  game.phase = 'end';
  $('endTitle').textContent = '🏆 All 4 missions complete!';
  $('endText').textContent = 'You earned $' + game.money + ' in Neon City 3D 360°. Play again to try another character!';
  $('btnRetry').textContent = 'Play again from the start';
  $('btnAgain').classList.add('hidden');
  $('endOv').classList.remove('hidden');
}

function updateMission(dt) {
  if (game.nextT > 0) {
    game.nextT -= dt;
    if (game.nextT <= 0) {
      const next = game.missionIdx + 1;
      if (next >= MISSIONS.length) winGame();
      else startMission(next);
    }
    return;
  }
  const m = MISSIONS[game.missionIdx];
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) { failMission(); return; }
  if (m.cps) {
    const cp = m.cps[game.cp];
    if (cp && player.mode === 'car' && Math.hypot(car.x - cp[0], car.z - cp[1]) < m.r) {
      game.cp++;
      if (game.cp >= m.cps.length) completeMission();
      else toast('Checkpoint ' + game.cp + '/' + m.cps.length + '!', 1);
    }
    return;
  }
  if (m.chase) {
    const d = Math.hypot(car.x - suspect.x, car.z - suspect.z);
    if (player.mode === 'car' && d < m.radius) game.chaseT += dt;
    else game.chaseT = Math.max(0, game.chaseT - dt * 0.5);
    if (game.chaseT >= m.hold) completeMission();
    return;
  }
  const st = m.steps[game.step];
  if (st && player.mode === 'car' && Math.hypot(car.x - st.pos[0], car.z - st.pos[1]) < st.r) {
    game.step++;
    if (m.npc && npcs.passenger) npcs.passenger.root.visible = false;
    if (game.step >= m.steps.length) { completeMission(); return; }
    toast('✅ ' + st.done + ' — keep going!', 1.6);
  }
}

// ---------------------------------------------------------------------------
// Camera
// ---------------------------------------------------------------------------
function updateCamera(dt) {
  if (game.phase === 'menu') {
    const t = performance.now() * 0.00012;
    // The camera is low to human level, rotating around the edge of the park to see the street and trees.
    camera.position.set(Math.sin(t) * 22, 3.0, Math.cos(t) * 22);
    camera.lookAt(0, 5.5, 0);
    return;
  }
  if (player.mode === 'car') {
    if (game.autoOrbit) { /* rotated in updateCar */ }
    const tx = car.x, ty = 1.35, tz = car.z;
    const cp = Math.cos(camPitch);
    camera.position.set(tx + Math.sin(camYaw) * cp * camDist, ty + Math.sin(camPitch) * camDist, tz + Math.cos(camYaw) * cp * camDist);
    camera.lookAt(tx, ty, tz);
  } else {
    if (game.autoOrbit) camYaw += dt * 0.65;
    camDist += (5.8 - camDist) * Math.min(1, dt * 3);
    const tx = player.x, ty = 1.55, tz = player.z;
    const cp = Math.cos(camPitch);
    camera.position.set(tx + Math.sin(camYaw) * cp * camDist, ty + Math.sin(camPitch) * camDist, tz + Math.cos(camYaw) * cp * camDist);
    camera.lookAt(tx, ty, tz);
  }
}

// ---------------------------------------------------------------------------
// HUD + instructions
// ---------------------------------------------------------------------------
function toast(msg, dur = 1.8) {
  const t = $('toast');
  t.textContent = msg; t.style.opacity = '1';
  toastT = dur;
}

function updateHud(force = false) {
  const m = MISSIONS[game.missionIdx];
  if (!m) return;
  let title = 'Mission ' + (game.missionIdx + 1) + '/4 · ' + m.title;
  let obj = '', sub = '';
  if (game.nextT > 0) {
    obj = '✅ Complete! +$' + m.reward;
    sub = 'Get ready for the next mission…';
  } else if (m.chase) {
    obj = 'Follow the red taxi: ' + Math.max(0, m.hold - game.chaseT).toFixed(1) + 's / ' + m.hold + 's';
    sub = 'Keep the car within 11 m of the taxi (orange ring)';
  } else if (m.cps) {
    obj = 'Race through checkpoint ' + Math.min(game.cp + 1, m.cps.length) + '/' + m.cps.length;
    sub = 'Drive through the orange rings in map order';
  } else {
    const st = m.steps[Math.min(game.step, m.steps.length - 1)];
    obj = 'Step ' + (game.step + 1) + '/' + m.steps.length + ': ' + st.text;
    sub = m.goal;
  }
  if (player.mode === 'foot' && !m.chase) sub = 'You are on foot — walk to the car and press E to get in';
  else if (player.mode === 'foot' && m.chase) sub = 'You must be in the car to chase (press E near the car)';
  $('mName').textContent = title;
  $('mObj').textContent = obj;
  $('mSub').textContent = sub;
  $('money').textContent = '$' + game.money;
  const tl = Math.max(0, game.timeLeft);
  $('mTime').textContent = '⏱ ' + Math.ceil(tl) + 's';
  $('mTime').classList.toggle('low', tl < 10);

  // Arrow indicates target direction
  const t = markerTarget();
  const arrow = $('arrow');
  if (t && game.phase === 'play') {
    const px = player.mode === 'car' ? car.x : player.x;
    const pz = player.mode === 'car' ? car.z : player.z;
    const dx = t[0] - px, dz = t[1] - pz;
    const dist = Math.hypot(dx, dz);
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const dotF = dx * fx + dz * fz, dotR = dx * rx + dz * rz;
    const ang = Math.atan2(dotR, dotF) * 180 / Math.PI;
    arrow.style.display = 'flex';
    $('arrowIcon').style.transform = 'rotate(' + ang.toFixed(0) + 'deg)';
    $('arrowTxt').textContent = 'Time left ' + Math.round(dist) + ' m';
  } else {
    arrow.style.display = 'none';
  }
  if (force) drawMap();
  void toastT;
}

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
function update(dt) {
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('toast').style.opacity = '0'; }
  if (game.phase !== 'play') return;
  animT += dt;
  updateAnimals(dt);
  updateNpcs(dt);
  if (player.mode === 'foot') updateFoot(dt); else updateCar(dt);
  updateSuspect(dt);
  updateMission(dt);
  if (game.phase !== 'play') { updateCamera(dt); return; }
  updateCamera(dt);
  updateMarker(dt);
  updateHud();
  drawMap();
}

// ---------------------------------------------------------------------------
// Data entry
// ---------------------------------------------------------------------------
function openHelp() {
  if (game.phase === 'play') { game.phase = 'help'; $('helpOv').classList.remove('hidden'); }
}
function closeHelp() {
  if (game.phase === 'help') { game.phase = 'play'; $('helpOv').classList.add('hidden'); }
}
function togglePause() {
  if (game.phase === 'play') { game.phase = 'pause'; $('pauseOv').classList.remove('hidden'); }
  else if (game.phase === 'pause') { game.phase = 'play'; $('pauseOv').classList.add('hidden'); }
}

window.addEventListener('keydown', (e) => {
  if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'escape' && game.phase === 'help') { closeHelp(); return; }
  if (k === 'h') { if (game.phase === 'play') openHelp(); else if (game.phase === 'help') closeHelp(); return; }
  if (k === 'p' || k === 'escape') { togglePause(); return; }
  if (game.phase === 'menu') { if (k === 'enter' && !$('btnStart').disabled) startGame(); return; }
  if (game.phase !== 'play') return;
  keys.add(k);
  if (k === 'e' && !e.repeat) toggleCar();
  if (k === 'r' && !e.repeat) resetToRoad();
  if (k === 'f' && !e.repeat) punch();
  if (k === 'c' && !e.repeat) { game.autoOrbit = !game.autoOrbit; toast(game.autoOrbit ? '360° rotating camera: ON' : '360° rotating camera: OFF', 1.2); }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

let dragging = false, lastPX = 0, lastPY = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true; lastPX = e.clientX; lastPY = e.clientY;
  try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
  lastPX = e.clientX; lastPY = e.clientY;
  camYaw -= dx * 0.0065;
  camPitch = clamp(camPitch + dy * 0.004, 0.02, 1.0);
  lastDragT = performance.now() / 1000;
});
const endDrag = () => { dragging = false; };
renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  camDist = clamp(camDist * (1 + Math.sign(e.deltaY) * 0.09), 4.5, 22);
}, { passive: false });

// touch button
const tBind = (id, key) => {
  const el = $(id);
  if (!el) return;
  const on = (e) => { e.preventDefault(); touchKeys.add(key); };
  const off = (e) => { e.preventDefault(); touchKeys.delete(key); };
  el.addEventListener('pointerdown', on);
  el.addEventListener('pointerup', off);
  el.addEventListener('pointercancel', off);
  el.addEventListener('pointerleave', off);
};
tBind('tUp', 'w'); tBind('tDown', 's'); tBind('tLeft', 'a'); tBind('tRight', 'd');
$('tE').addEventListener('click', () => toggleCar());
$('tF').addEventListener('click', () => punch());
$('tCam').addEventListener('click', () => { game.autoOrbit = !game.autoOrbit; });

$('btnHelp').addEventListener('click', openHelp);
$('btnHelpClose').addEventListener('click', closeHelp);
$('btnPause').addEventListener('click', togglePause);
$('btnResume').addEventListener('click', togglePause);
$('btnPauseHelp').addEventListener('click', () => { $('pauseOv').classList.add('hidden'); game.phase = 'play'; openHelp(); });
$('btnRestart').addEventListener('click', () => { $('pauseOv').classList.add('hidden'); game.phase = 'play'; resetGame(); });
$('btnPauseBack').addEventListener('click', () => { location.href = './index.html'; });

// ---------------------------------------------------------------------------
// Select character + start
// ---------------------------------------------------------------------------
function renderChars() {
  const grid = $('chars');
  grid.innerHTML = '';
  for (const [id, name, emoji] of CHARS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'charCard' + (id === game.charPick ? ' active' : '');
    b.innerHTML = '<span class="ce">' + emoji + '</span><span>' + name + '</span>';
    b.addEventListener('click', () => {
      game.charPick = id;
      for (const el of document.querySelectorAll('.charCard')) el.classList.toggle('active', el === b);
    });
    grid.appendChild(b);
  }
}

function resetGame(startIdx = 0) {
  game.money = 0;
  player.mode = 'foot'; player.x = 0; player.z = 3; player.yaw = 0; player.punchT = 0;
  if (player.char) {
    player.char.root.visible = true;
    player.char.root.position.set(player.x, BASE_Y, player.z);
    player.char.root.rotation.y = player.yaw;
  }
  car.x = 0; car.z = 6.4; car.yaw = 0; car.speed = 0; car.steer = 0;
  if (car.g) { car.g.position.set(car.x, BASE_Y, car.z); car.g.rotation.y = car.yaw; }
  camYaw = Math.PI; camPitch = 0.10; camDist = 6.0;
  $('endOv').classList.add('hidden');
  startMission(startIdx);
}

async function startGame() {
  if (game.phase === 'loading' || game.phase === 'play') return;
  if (!game.worldReady || player.loading) return;
  game.phase = 'loading';
  const msg = $('loadMsg');
  try {
    if (player.charId !== game.charPick) {
      msg.textContent = 'Loading character…';
      await setPlayerCharacter(game.charPick);
    }
    resetGame();
    $('overlay').classList.add('hidden');
    $('hud').classList.remove('hidden');
    game.phase = 'play';
    if (skyReady) scene.environment = scene.background;
  } catch (err) {
    console.error(err);
    game.error = String((err && err.message) || err);
    msg.textContent = 'Character load error: ' + game.error;
    game.phase = 'menu';
  }
}

// ---------------------------------------------------------------------------
// Start up
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, clock.getDelta());
  update(dt);
  renderer.render(scene, camera);
}

renderChars();
$('btnStart').addEventListener('click', startGame);
const retryFromEnd = () => {
  if (!game.worldReady || player.loading) return;
  const retryMission = $('endTitle').textContent.includes('Time up') ? game.missionIdx : 0;
  game.phase = 'play';
  resetGame(retryMission);
};
$('btnRetry').addEventListener('click', retryFromEnd);
$('btnAgain').addEventListener('click', retryFromEnd);

(async function boot() {
  try {
    tick();
    const msg = $('loadMsg');
    msg.textContent = 'Loading city…';
    await buildWorld();
    msg.textContent = 'Loading character and car…';
    await setPlayerCharacter(game.charPick);
    game.worldReady = true;
    await Promise.all([loadNpcs(), loadAnimals().then((m) => { animalMixers = m; }), loadNature()]);
    msg.textContent = 'Ready! Pick a character then press Start.';
    $('btnStart').disabled = false;

    window.__gta = {
      get state() {
        const m = MISSIONS[game.missionIdx];
        return {
          phase: game.phase, worldReady: game.worldReady, npcReady: game.npcReady, animalsReady: game.animalsReady,
          skyReady, charPick: game.charPick, charId: player.charId,
          mode: player.mode, px: +player.x.toFixed(2), pz: +player.z.toFixed(2), yaw: +player.yaw.toFixed(2),
          carX: +car.x.toFixed(2), carZ: +car.z.toFixed(2), carSpeed: +car.speed.toFixed(1),
          missionIdx: game.missionIdx, step: game.step, cp: game.cp, timeLeft: +game.timeLeft.toFixed(1),
          money: game.money, chaseT: +game.chaseT.toFixed(1), nextT: +game.nextT.toFixed(2),
          suspect: { x: +suspect.x.toFixed(1), z: +suspect.z.toFixed(1), visible: suspect.visible },
          marker: marker ? [Math.round(marker.position.x), Math.round(marker.position.z), marker.visible] : null,
          anim: player.char ? { cur: player.char.cur, clips: Object.keys(player.char.actions) } : null,
          npcs: npcs.walkers.length, animals: animals.length, nature: natureCount, natureReady: game.natureReady, error: game.error || null,
        };
      },
      start: startGame,
      pick(id) { game.charPick = id; renderChars(); return true; },
      step(dt, n = 1) { for (let i = 0; i < n; i++) update(dt); },
      keys, touchKeys,
      teleport(mode, x, z, yaw = 0) {
        if (mode === 'car') {
          player.mode = 'car';
          if (player.char) player.char.root.visible = false;
          car.x = x; car.z = z; car.yaw = yaw; car.speed = 0;
          if (car.g) { car.g.position.set(x, BASE_Y, z); car.g.rotation.y = yaw; }
          camYaw = yaw + Math.PI;
        } else {
          player.mode = 'foot'; player.x = x; player.z = z; player.yaw = yaw;
          if (player.char) { player.char.root.visible = true; player.char.root.position.set(x, BASE_Y, z); }
        }
        updateCamera(1);
      },
      startMission,
      setMoney(v) { game.money = v; },
      openHelp, closeHelp, togglePause, resetToRoad,
    };
  } catch (err) {
    console.error(err);
    game.error = String((err && err.message) || err);
    $('loadMsg').textContent = 'Load error: ' + game.error;
  }
})();
