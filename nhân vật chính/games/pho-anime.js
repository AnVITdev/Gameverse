// games/pho-anime.js — mini GTA 3D: 1 khu phố Kenney, 1 xe sedan lái được, 4 nhiệm vụ.
// Dùng three.js r0.160.0 qua importmap. Nhân vật: 43 model anime CC0, animation retarget từ char-anim.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RetargetLibrary, CharacterRig } from './char-anim.js';

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------------------
// Hằng số thành phố
// ---------------------------------------------------------------------------
const TILE = 9;                    // 1 tile Kenney (1 đơn vị) = 9 m
const GRID = 11;                   // lưới 11×11 tile
const HALF = 5;
const ROADS = [-36, 0, 36];        // toạ độ tâm 3 đường ngang + 3 đường dọc
const BLOCKS = [-18, 18];          // tâm 4 khối nhà (mỗi khối 3×3 tile = 27 m)
const BOUND = 46.5;                // giới hạn di chuyển
const CAR_SCALE = 1.5;
const BASE_Y = 0.10;               // cao độ đặt xe/nhân vật (mặt nhựa đường ở 0.01 đơn vị × 9 = 0.09)
const CAR_WHEEL_R = 0.3 * CAR_SCALE;
const cellX = (ix) => (ix - HALF) * TILE;

const KIT_DIR = {
  roads: 'kenney_city-kit-roads',
  commercial: 'kenney_city-kit-commercial',
  suburban: 'kenney_city-kit-suburban',
  industrial: 'kenney_city-kit-industrial',
  cars: 'kenney_car-kit',
};
const kitUrl = (kit, name) =>
  encodeURI('../assets/extra/kits-cc0/' + KIT_DIR[kit] + '/Models/GLB format/' + name + '.glb');

const PREFETCH = {
  roads: ['road-straight', 'road-crossroad', 'traffic-light', 'light-square', 'dumpster', 'construction-cone', 'construction-barrier'],
  commercial: ['building-skyscraper-a', 'building-a', 'building-b', 'building-c', 'building-e',
    'low-detail-building-a', 'low-detail-building-b', 'low-detail-building-c', 'low-detail-building-d',
    'low-detail-building-e', 'low-detail-building-f', 'low-detail-building-g', 'low-detail-building-h',
    'low-detail-building-wide-a', 'low-detail-building-wide-b'],
  suburban: ['building-type-a', 'building-type-c', 'building-type-e', 'tree-large', 'tree-small'],
  industrial: ['building-a', 'shipping-container-a', 'water-tower'],
  cars: ['sedan', 'taxi', 'van', 'police', 'suv', 'hatchback-sports', 'delivery'],
};

// [kit, model, x, z, rotY, scale, collide]
const BUILDINGS = [
  // khối (+x, +z): khu thương mại
  ['commercial', 'building-skyscraper-a', 17, 18, 0, 9, true],
  ['commercial', 'building-b', 9, 25, 0, 9, true],
  ['commercial', 'building-e', 25.5, 10, Math.PI / 2, 9, true],
  ['suburban', 'tree-small', 25.5, 25.5, 0, 9, false],
  // khối (+x, -z)
  ['commercial', 'building-a', 11, -12, -Math.PI / 2, 9, true],
  ['commercial', 'building-c', 23.5, -22.5, 0, 9, true],
  ['suburban', 'tree-large', 8, -25, 0, 9, false],
  ['suburban', 'tree-small', 25.5, -8, 0, 9, false],
  // khối (-x, +z): khu nhà ở
  ['suburban', 'building-type-a', -23.5, 22.5, 0, 9, true],
  ['suburban', 'building-type-c', -11, 24, 0, 9, true],
  ['suburban', 'building-type-e', -24, 10.5, Math.PI / 2, 9, true],
  ['suburban', 'tree-large', -8, 10.5, 0, 9, false],
  ['suburban', 'tree-large', -9.5, 28, 0, 9, false],
  // khối (-x, -z): khu công nghiệp
  ['industrial', 'building-a', -16.5, -16, 0, 9, true],
  ['industrial', 'shipping-container-a', -12, -26.5, 0, 6, true],
  ['industrial', 'water-tower', -25.5, -9.5, 0, 9, true],
  ['industrial', 'shipping-container-a', -25, -26.5, 0, 6, true],
];

const PROPS = [
  // đèn giao thông ở 9 giao lộ (2 cột mỗi giao lộ)
  ...ROADS.flatMap((cx) => ROADS.flatMap((cz) => [
    ['roads', 'traffic-light', cx + 3.9, cz + 3.9, Math.PI, 9, false],
    ['roads', 'traffic-light', cx - 3.9, cz - 3.9, 0, 9, false],
  ])),
  // đèn đường dọc các tuyến
  ...ROADS.flatMap((cx) => [-18, 18].flatMap((cz) => [
    ['roads', 'light-square', cx + 3.95, cz, Math.PI / 2, 9, false],
    ['roads', 'light-square', cx, cz + 3.95, 0, 9, false],
  ])),
  // thùng rác, nón, rào chắn
  ['roads', 'dumpster', 5.3, 15, 0, 9, true],
  ['roads', 'dumpster', -5.3, -15, Math.PI, 9, true],
  ['roads', 'construction-cone', -33.2, 12, 0, 9, false],
  ['roads', 'construction-cone', -33.2, 15, 0, 9, false],
  ['roads', 'construction-cone', -33.2, 18, 0, 9, false],
  // rào chắn ở đầu các con đường (chỉ trang trí, ngoài giới hạn chạy)
  ...[-36, 0, 36].flatMap((c) => [
    ['roads', 'construction-barrier', c, -48.2, 0, 9, false],
    ['roads', 'construction-barrier', c, 48.2, 0, 9, false],
    ['roads', 'construction-barrier', -48.2, c, Math.PI / 2, 9, false],
    ['roads', 'construction-barrier', 48.2, c, Math.PI / 2, 9, false],
  ]),
];

// xe đỗ sẵn (vật cản tĩnh): [model, x, z, yaw]
const PARKED = [
  ['taxi', 38.2, 12, 0],
  ['hatchback-sports', 33.8, -14, Math.PI],
  ['van', 2.45, -16, 0],
  ['suv', -2.45, 21, Math.PI],
  ['police', -14, 33.8, -Math.PI / 2],
  ['delivery', 16, 38.2, Math.PI / 2],
];

// ---------------------------------------------------------------------------
// Nhiệm vụ
// ---------------------------------------------------------------------------
const MISSIONS = [
  {
    title: 'Giao hàng', money: 300, time: 50,
    steps: [
      { text: 'Lái xe tới điểm nhận hàng (chấm cam)', pos: [-36, 36], r: 6.5, done: 'Đã nhận hàng' },
      { text: 'Giao hàng tới điểm hẹn', pos: [36, 36], r: 6.5, done: 'Đã giao hàng' },
    ],
  },
  {
    title: 'Đón khách', money: 400, time: 60, npc: true,
    steps: [
      { text: 'Đón vị khách đang đứng ở vỉa hè', pos: [2, 40], r: 8, done: 'Khách đã lên xe' },
      { text: 'Đưa khách tới điểm hẹn', pos: [-36, -36], r: 6.5, done: 'Đã đưa khách tới nơi' },
    ],
  },
  { title: 'Truy đuổi', money: 500, time: 70, chase: true, hold: 4, radius: 8.5 },
  { title: 'Đua trạm', money: 600, time: 55, cps: [[0, -36], [36, 0], [0, 36], [-36, 0]], r: 6.5 },
];

const SUSPECT_ROUTE = [[-36, -36], [-36, 36], [36, 36], [36, -36]];
const SUSPECT_SPEED = 8.5;

// ---------------------------------------------------------------------------
// DOM
// ---------------------------------------------------------------------------
const els = {
  stage: $('stage'), hud: $('hud'), mName: $('mName'), mObj: $('mObj'), money: $('money'), mTime: $('mTime'),
  map: $('map'), speedo: $('speedo'), hint: $('hint'), toast: $('toast'),
  overlay: $('overlay'), charSearch: $('charSearch'), charList: $('charList'), loadMsg: $('loadMsg'), btnStart: $('btnStart'),
  endOv: $('endOv'), endTitle: $('endTitle'), endText: $('endText'), btnRetry: $('btnRetry'), btnAgain: $('btnAgain'),
};
const mapCtx = els.map.getContext('2d');

// ---------------------------------------------------------------------------
// three.js cơ bản
// ---------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb6e6);
scene.fog = new THREE.Fog(0x8fb6e6, 85, 205);

const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
els.stage.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xdcecff, 0x4a5a3a, 1.05));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.3);
sun.position.set(42, 78, 26);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -62; sun.shadow.camera.right = 62;
sun.shadow.camera.top = 62; sun.shadow.camera.bottom = -62;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 190;
sun.shadow.bias = -0.0006;
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.18));

const world = new THREE.Group();
scene.add(world);

function resize() {
  const w = window.innerWidth || 1280, h = window.innerHeight || 720;
  renderer.setSize(w, h, false);
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------------------
// Tải kit Kenney
// ---------------------------------------------------------------------------
const loader = new GLTFLoader();
const kitCache = new Map();
function kitProto(kit, name) { return kitCache.get(kit + '/' + name) || null; }

async function loadKit(kit, name) {
  const key = kit + '/' + name;
  if (kitCache.has(key)) return kitCache.get(key);
  const p = loader.loadAsync(kitUrl(kit, name)).then((g) => g.scene).catch((err) => {
    console.warn('Không tải được kit', key, err);
    return null;
  });
  kitCache.set(key, p);
  const scene3 = await p;
  if (scene3) kitCache.set(key, scene3);
  return scene3;
}

// ---------------------------------------------------------------------------
// Trạng thái game
// ---------------------------------------------------------------------------
const state = { models: [], pick: null, worldReady: false, animReady: false, npcReady: false, bootError: null };

const player = { mode: 'foot', x: 0, z: 7.5, yaw: 0, speed: 0, attackT: 0, root: null, inner: null, rig: null, entry: null };
const car = { x: 0, z: 12, yaw: 0, speed: 0, steer: 0, wheelRot: 0, g: null, wheels: null, rests: null };
const suspect = { x: 36, z: -36, yaw: -Math.PI / 2, ti: 0, speed: SUSPECT_SPEED, g: null, visible: false };
const game = { phase: 'menu', missionIdx: 0, step: 0, cp: 0, timeLeft: 0, money: 0, totalTime: 0, chaseT: 0, nextT: 0 };
const staticBoxes = [];
let ai = null;            // ghi đè lái xe cho test: { thr, brk, steer, hb }
let camYaw = Math.PI, camPitch = 0.33, camDist = 7.5, dragOff = 0;
const keys = new Set();

const npcs = { passenger: null, walkers: [] };
const animLib = new RetargetLibrary(loader);

// ---------------------------------------------------------------------------
// Dựng thành phố
// ---------------------------------------------------------------------------
function placeProto(kit, name, x, z, rotY = 0, scale = TILE, y = 0.11, collide = false) {
  const proto = kitProto(kit, name);
  if (!proto) return null;
  const o = proto.clone(true);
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

function makeCar(name, x, z, yaw, { collide = true } = {}) {
  const proto = kitProto('cars', name);
  if (!proto) return null;
  const obj = proto.clone(true);
  obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  obj.scale.setScalar(CAR_SCALE);
  obj.position.y = 0.3 * CAR_SCALE;
  const g = new THREE.Group();
  g.add(obj);
  g.position.set(x, BASE_Y, z);
  g.rotation.y = yaw;
  world.add(g);
  const wheels = {};
  const rests = {};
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

let marker = null, markerRing = null, markerBeam = null;

async function buildWorld() {
  // tải trước mọi mẫu kit cần dùng
  const jobs = [];
  for (const [kit, names] of Object.entries(PREFETCH)) for (const n of names) jobs.push(loadKit(kit, n));
  await Promise.all(jobs);

  // mặt đất
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0x466f43, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.03;
  ground.receiveShadow = true;
  world.add(ground);

  // vỉa hè (bê tông) + thảm cỏ cho 4 khối nhà
  for (const bx of BLOCKS) for (const bz of BLOCKS) {
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(27, 27), new THREE.MeshStandardMaterial({ color: 0xb6bbc4, roughness: 0.95 }));
    walk.rotation.x = -Math.PI / 2; walk.position.set(bx, 0.105, bz); walk.receiveShadow = true; world.add(walk);
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(21, 21), new THREE.MeshStandardMaterial({ color: 0x5b8c4c, roughness: 1 }));
    lawn.rotation.x = -Math.PI / 2; lawn.position.set(bx, 0.112, bz); lawn.receiveShadow = true; world.add(lawn);
  }

  // đường: road-straight chạy dọc trục X trong kit → rot 0 cho đường ngang (theo X), rot π/2 cho đường dọc (theo Z)
  for (let ix = 0; ix < GRID; ix++) for (let iz = 0; iz < GRID; iz++) {
    const rx = ix === 1 || ix === 5 || ix === 9;
    const rz = iz === 1 || iz === 5 || iz === 9;
    if (!rx && !rz) continue;
    const x = cellX(ix), z = cellX(iz);
    if (rx && rz) placeProto('roads', 'road-crossroad', x, z, 0, TILE, 0, false);
    else if (rz) placeProto('roads', 'road-straight', x, z, 0, TILE, 0, false);
    else placeProto('roads', 'road-straight', x, z, Math.PI / 2, TILE, 0, false);
  }

  // nhà trong 4 khối
  for (const [kit, name, x, z, rot, scale, collide] of BUILDINGS) placeProto(kit, name, x, z, rot, scale, 0.11, collide);
  // đồ đạc
  for (const [kit, name, x, z, rot, scale, collide] of PROPS) placeProto(kit, name, x, z, rot, scale, 0.11, collide);

  // dãy nhà thấp bao quanh (trang trí + chặn biên)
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
    placeProto('commercial', n, cellX(ix), cellZ(iz), rot, 8, 0.11, true);
  }

  // xe đỗ sẵn
  for (const [name, x, z, yaw] of PARKED) makeCar(name, x, z, yaw, { collide: true });

  // xe của người chơi (sedan) — không phải vật cản tĩnh
  const pc = makeCar('sedan', car.x, car.z, car.yaw, { collide: false });
  if (pc) { car.g = pc.g; car.wheels = pc.wheels; car.rests = pc.rests; }

  // xe taxi của nhiệm vụ truy đuổi (ẩn khi không chơi)
  const sc = makeCar('taxi', suspect.x, suspect.z, suspect.yaw, { collide: false });
  if (sc) { suspect.g = sc.g; suspect.g.visible = false; }

  // vòng đánh dấu mục tiêu
  marker = new THREE.Group();
  markerRing = new THREE.Mesh(
    new THREE.RingGeometry(4.3, 5.1, 44),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  markerRing.rotation.x = -Math.PI / 2;
  markerRing.position.y = 0.12;
  markerBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 16, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  markerBeam.position.y = 8.1;
  marker.add(markerRing, markerBeam);
  marker.visible = false;
  world.add(marker);

  buildMapBg();
}
const cellZ = (iz) => (iz - HALF) * TILE;

// ---------------------------------------------------------------------------
// Minimap 2D
// ---------------------------------------------------------------------------
const MAP_BG = document.createElement('canvas');
MAP_BG.width = els.map.width; MAP_BG.height = els.map.height;
const MAP_RANGE = 54; // vẽ thế giới ±54 m
let mapScale = 1;

function buildMapBg() {
  const g = MAP_BG.getContext('2d');
  const W = MAP_BG.width, H = MAP_BG.height;
  mapScale = W / (MAP_RANGE * 2);
  const mx = (x) => W / 2 + x * mapScale, mz = (z) => H / 2 + z * mapScale;
  g.fillStyle = '#1b2238'; g.fillRect(0, 0, W, H);
  // khối nhà
  g.fillStyle = '#2c4633';
  for (const bx of BLOCKS) for (const bz of BLOCKS) {
    g.fillRect(mx(bx - 13.5), mz(bz - 13.5), 27 * mapScale, 27 * mapScale);
  }
  // đường
  g.strokeStyle = '#565f7c';
  g.lineWidth = 7.6 * mapScale;
  g.lineCap = 'square';
  for (const r of ROADS) {
    g.beginPath(); g.moveTo(mx(r), mz(-MAP_RANGE)); g.lineTo(mx(r), mz(MAP_RANGE)); g.stroke();
    g.beginPath(); g.moveTo(mx(-MAP_RANGE), mz(r)); g.lineTo(mx(MAP_RANGE), mz(r)); g.stroke();
  }
  // vạch giữa đường
  g.strokeStyle = '#8b95b8';
  g.lineWidth = Math.max(1, 0.3 * mapScale);
  g.setLineDash([5, 6]);
  for (const r of ROADS) {
    g.beginPath(); g.moveTo(mx(r), mz(-MAP_RANGE)); g.lineTo(mx(r), mz(MAP_RANGE)); g.stroke();
    g.beginPath(); g.moveTo(mx(-MAP_RANGE), mz(r)); g.lineTo(mx(MAP_RANGE), mz(r)); g.stroke();
  }
  g.setLineDash([]);
  // nhà (hộp va chạm)
  g.fillStyle = '#646f9e';
  for (const b of staticBoxes) {
    g.fillRect(mx(b.minX), mz(b.minZ), (b.maxX - b.minX) * mapScale, (b.maxZ - b.minZ) * mapScale);
  }
}

function drawMap() {
  const g = mapCtx, W = els.map.width, H = els.map.height;
  const mx = (x) => W / 2 + x * mapScale, mz = (z) => H / 2 + z * mapScale;
  g.drawImage(MAP_BG, 0, 0);

  // mục tiêu
  const t = markerTarget();
  if (t && game.phase === 'play') {
    g.strokeStyle = '#ffb347'; g.lineWidth = 3;
    g.beginPath(); g.arc(mx(t[0]), mz(t[1]), 7 + 2 * Math.sin(perfT * 5), 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffb347';
    g.beginPath(); g.arc(mx(t[0]), mz(t[1]), 3.5, 0, Math.PI * 2); g.fill();
  }
  // taxi bị truy đuổi
  if (suspect.visible) {
    g.fillStyle = '#ff4d4d';
    g.beginPath(); g.arc(mx(suspect.x), mz(suspect.z), 4.5, 0, Math.PI * 2); g.fill();
  }
  // xe của người chơi
  if (car.g) {
    g.save();
    g.translate(mx(car.x), mz(car.z));
    g.rotate(Math.PI + car.yaw);
    g.fillStyle = '#5fd3ff';
    g.beginPath(); g.moveTo(0, -7); g.lineTo(4.5, 5); g.lineTo(-4.5, 5); g.closePath(); g.fill();
    g.restore();
  }
  // người chơi (khi đi bộ)
  if (player.mode === 'foot') {
    g.fillStyle = '#ffe066';
    g.strokeStyle = '#141828'; g.lineWidth = 2;
    g.beginPath(); g.arc(mx(player.x), mz(player.z), 5, 0, Math.PI * 2); g.fill(); g.stroke();
  }
}

// ---------------------------------------------------------------------------
// Va chạm
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);
function lerpAngle(a, b, t) {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * t;
}

// Đẩy 1 hình tròn (pt.x, pt.z, bán kính r) ra khỏi các hộp. Trả về true nếu có chạm.
function resolveCircle(pt, r, boxes, out) {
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
      if (out) { out.x += (dx / d) * push; out.z += (dz / d) * push; }
    } else {
      const l = pt.x - b.minX, rr = b.maxX - pt.x, t = pt.z - b.minZ, bb = b.maxZ - pt.z;
      const m = Math.min(l, rr, t, bb);
      if (m === l) { pt.x = b.minX - r; if (out) out.x -= l + r; }
      else if (m === rr) { pt.x = b.maxX + r; if (out) out.x += rr + r; }
      else if (m === t) { pt.z = b.minZ - r; if (out) out.z -= t + r; }
      else { pt.z = b.maxZ + r; if (out) out.z += bb + r; }
    }
    hit = true;
  }
  return hit;
}

// ---------------------------------------------------------------------------
// Nhân vật
// ---------------------------------------------------------------------------
async function loadCharScene(entry) {
  const gltf = await loader.loadAsync(encodeURI('../' + entry.file));
  const root = gltf.scene;
  root.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
  });
  // đo bbox thật (skinned mesh của VRoid có geometry bbox nằm ở bind space)
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const sk = new THREE.Box3();
  root.traverse((o) => {
    if (o.isSkinnedMesh && o.computeBoundingBox) {
      try { o.computeBoundingBox(); sk.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } catch (e) { /* ignore */ }
    }
  });
  box.setFromObject(root);
  if (!sk.isEmpty()) box.union(sk);
  const minY = box.isEmpty() ? 0 : box.min.y;
  return { scene: root, minY, offsetY: Math.abs(minY) > 0.02 ? -minY : 0 };
}

function makeHolder(scene3, catKey, offsetY) {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  inner.rotation.y = catKey === 'vroid' ? Math.PI : 0;   // VRM 0.x hướng -Z
  inner.position.y = offsetY;
  inner.add(scene3);
  root.add(inner);
  world.add(root);
  const rig = new CharacterRig(animLib, scene3, catKey);
  return { root, inner, rig };
}

async function loadNpcs() {
  const pick = (name) => state.models.find((m) => m.name === name);
  const [rosa, aki, quark] = await Promise.all([
    loadCharScene(pick('Rosa')), loadCharScene(pick('Aki')), loadCharScene(pick('Quark')),
  ]);
  const cat = 'broad';
  // hành khách nhiệm vụ 2: đứng ở vỉa hè, quay mặt ra đường
  const p = makeHolder(rosa.scene, cat, rosa.offsetY);
  p.root.position.set(2, BASE_Y, 40);
  p.root.rotation.y = Math.PI;
  p.rig.setClip('john:idle-loop');
  npcs.passenger = p;
  // 2 người đi bộ
  const w1 = makeHolder(aki.scene, cat, aki.offsetY);
  const w2 = makeHolder(quark.scene, cat, quark.offsetY);
  w1.rig.setClip('john:walk-loop');
  w2.rig.setClip('john:walk-loop');
  npcs.walkers = [
    { ...w1, axis: 'z', fixed: 3.95, from: -33, to: 33, dir: 1, pos: -22, speed: 1.7, yaw: 0 },
    { ...w2, axis: 'x', fixed: -3.95, from: -33, to: 33, dir: 1, pos: 20, speed: 1.9, yaw: Math.PI / 2 },
  ];
}

let playerLoading = false;
async function startGame() {
  if (game.phase === 'loading' || game.phase === 'play') return;
  if (!state.worldReady || !state.pick || playerLoading) return;
  playerLoading = true;
  game.phase = 'loading';
  els.loadMsg.textContent = 'Đang tải nhân vật ' + state.pick.name + '...';
  try {
    if (player.root) {
      world.remove(player.root);
      try { player.rig.mixer.stopAllAction(); } catch (e) { /* ignore */ }
      player.root = null; player.rig = null;
    }
    const base = await loadCharScene(state.pick);
    const h = makeHolder(base.scene, state.pick.category === 'vroid' ? 'vroid' : 'broad', base.offsetY);
    player.root = h.root; player.inner = h.inner; player.rig = h.rig; player.entry = state.pick;
    player.rig.setClip('john:idle-loop');
    resetGame();
    els.overlay.classList.add('hidden');
    els.hud.classList.remove('hidden');
    game.phase = 'play';
  } catch (err) {
    console.error(err);
    window.__gtaError = String(err && err.message || err);
    els.loadMsg.textContent = 'Lỗi tải nhân vật: ' + (err && err.message || err);
    game.phase = 'menu';
  } finally {
    playerLoading = false;
    els.btnStart.disabled = false;
  }
}

// ---------------------------------------------------------------------------
// Nhiệm vụ: bắt đầu / hoàn thành / thất bại
// ---------------------------------------------------------------------------
function resetGame() {
  game.money = 0; game.totalTime = 0;
  player.mode = 'foot'; player.x = 0; player.z = 7.5; player.yaw = 0; player.speed = 0; player.attackT = 0;
  player.root.visible = true;
  car.x = 0; car.z = 12; car.yaw = 0; car.speed = 0; car.steer = 0;
  camYaw = Math.PI; dragOff = 0;
  els.endOv.classList.add('hidden');
  startMission(0);
}

function startMission(i) {
  const m = MISSIONS[i];
  game.missionIdx = i; game.step = 0; game.cp = 0; game.chaseT = 0;
  game.timeLeft = m.time; game.nextT = 0;
  if (m.npc && npcs.passenger) {
    npcs.passenger.root.visible = true;
    npcs.passenger.root.position.set(2, BASE_Y, 40);
    npcs.passenger.root.rotation.y = Math.PI;
    npcs.passenger.rig.lift = 0;
  }
  if (m.chase) {
    suspect.x = 36; suspect.z = -36; suspect.yaw = -Math.PI / 2; suspect.ti = 0; suspect.visible = true;
    if (suspect.g) { suspect.g.position.set(suspect.x, BASE_Y, suspect.z); suspect.g.rotation.y = suspect.yaw; suspect.g.visible = true; }
  } else {
    suspect.visible = false;
    if (suspect.g) suspect.g.visible = false;
  }
  toast(`Nhiệm vụ ${i + 1}/${MISSIONS.length}: ${m.title} (+$${m.money})`, 2.8);
  lastHud = '';
}

function completeMission() {
  const m = MISSIONS[game.missionIdx];
  game.money += m.money;
  toast(`Hoàn thành "${m.title}"! +$${m.money}`, 2.2);
  game.nextT = 1.3;
  suspect.visible = false;
  if (suspect.g) suspect.g.visible = false;
}

function failMission() {
  if (game.phase !== 'play') return;
  game.phase = 'end';
  const m = MISSIONS[game.missionIdx];
  els.endTitle.textContent = 'Hết giờ!';
  els.endText.textContent = `Nhiệm vụ "${m.title}" chưa kịp xong. Tiền đang có: $${game.money}.`;
  els.btnRetry.textContent = 'Làm lại nhiệm vụ';
  els.btnAgain.classList.remove('hidden');
  els.btnAgain.textContent = 'Chơi lại từ đầu';
  els.endOv.classList.remove('hidden');
}

function winGame() {
  game.phase = 'end';
  els.endTitle.textContent = 'Hoàn thành khu phố!';
  els.endText.textContent = `Bạn đã làm xong cả 4 nhiệm vụ, kiếm được $${game.money}. Chơi lại để thử nhân vật khác nhé.`;
  els.btnRetry.textContent = 'Chơi lại từ đầu';
  els.btnAgain.classList.add('hidden');
  els.endOv.classList.remove('hidden');
}

function retryMission() {
  els.endOv.classList.add('hidden');
  game.phase = 'play';
  startMission(game.missionIdx);
}
function restartGame() {
  if (!player.rig) return;
  els.endOv.classList.add('hidden');
  game.phase = 'play';
  resetGame();
}

// ---------------------------------------------------------------------------
// Toast + HUD
// ---------------------------------------------------------------------------
let toastT = 0;
function toast(msg, dur = 2.4) {
  els.toast.textContent = msg;
  els.toast.style.opacity = '1';
  toastT = dur;
}

let lastHud = '';
let perfT = 0;

function updateHUD() {
  const m = MISSIONS[game.missionIdx];
  if (!m) return;
  let obj = '', sub = '';
  if (game.nextT > 0) {
    obj = 'Hoàn thành! +$' + m.money;
  } else if (m.cps) {
    obj = `Đua qua trạm ${Math.min(game.cp + 1, m.cps.length)}/${m.cps.length}`;
    sub = 'Lái xe qua vòng cam theo thứ tự';
  } else if (m.chase) {
    obj = `Bám sát xe taxi ${Math.max(0, m.hold - game.chaseT).toFixed(1)}s`;
    sub = `Giữ khoảng cách dưới ${m.radius} m · đã bám ${Math.floor(game.chaseT)}/${m.hold} giây`;
  } else {
    const st = m.steps[Math.min(game.step, m.steps.length - 1)];
    obj = st.text;
    sub = 'Cần ngồi trong xe (bấm E khi đứng gần xe)';
  }
  if (player.mode === 'foot' && !m.chase) sub = 'Đang đi bộ — lại gần xe rồi bấm E để lên xe';
  const nameTxt = `Nhiệm vụ ${game.missionIdx + 1}/${MISSIONS.length} · ${m.title}`;
  const objTxt = obj + (sub ? '|' + sub : '') + '|' + game.money;
  if (objTxt !== lastHud) {
    lastHud = objTxt;
    els.mName.textContent = nameTxt;
    els.mObj.innerHTML = obj + (sub ? `<small>${sub}</small>` : '');
    els.money.textContent = '$ ' + game.money;
  }
  const tl = Math.max(0, game.timeLeft);
  els.mTime.textContent = Math.ceil(tl) + 's';
  els.mTime.classList.toggle('low', tl < 10);

  if (player.mode === 'car') {
    els.speedo.style.visibility = 'visible';
    els.speedo.textContent = Math.round(Math.abs(car.speed) * 3.6) + ' km/h' + (car.speed < -0.5 ? ' (lùi)' : '');
    els.hint.textContent = 'W/S ga & lùi · A/D lái · Space phanh tay · E xuống xe';
  } else {
    els.speedo.style.visibility = 'hidden';
    const near = car.g && Math.hypot(player.x - car.x, player.z - car.z) < 4.2;
    els.hint.textContent = near ? 'Bấm E để lên xe' : '';
  }
}

function markerTarget() {
  const m = MISSIONS[game.missionIdx];
  if (!m || game.phase !== 'play' || game.nextT > 0) return null;
  if (m.cps) return m.cps[Math.min(game.cp, m.cps.length - 1)];
  if (m.chase) return [suspect.x, suspect.z];
  const st = m.steps[Math.min(game.step, m.steps.length - 1)];
  return st ? st.pos : null;
}

// ---------------------------------------------------------------------------
// Cập nhật: đi bộ
// ---------------------------------------------------------------------------
function doAttack() {
  if (game.phase !== 'play' || player.mode !== 'foot' || player.attackT > 0) return;
  player.attackT = 0.85;
}

function updateFoot(dt) {
  const P = player;
  let ix = 0, iz = 0;
  if (keys.has('w') || keys.has('arrowup')) iz += 1;
  if (keys.has('s') || keys.has('arrowdown')) iz -= 1;
  if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
  if (keys.has('d') || keys.has('arrowright')) ix += 1;
  const run = keys.has('shift');
  let moving = false, sp = 0;
  if ((ix || iz) && P.attackT <= 0) {
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let dx = fx * iz + rx * ix, dz = fz * iz + rz * ix;
    const l = Math.hypot(dx, dz);
    if (l > 1e-4) {
      dx /= l; dz /= l; moving = true;
      sp = run ? 6.4 : 2.5;
      P.x += dx * sp * dt; P.z += dz * sp * dt;
      P.yaw = lerpAngle(P.yaw, Math.atan2(dx, dz), Math.min(1, dt * 12));
    }
  }
  P.speed = sp;
  if (P.attackT > 0) P.attackT = Math.max(0, P.attackT - dt);
  resolveCircle(P, 0.45, staticBoxes);
  // không đứng xuyên qua xe
  if (car.g) {
    const dx = P.x - car.x, dz = P.z - car.z, d = Math.hypot(dx, dz);
    if (d < 1.75 && d > 1e-4) { P.x += (dx / d) * (1.75 - d); P.z += (dz / d) * (1.75 - d); }
  }
  P.x = clamp(P.x, -BOUND, BOUND); P.z = clamp(P.z, -BOUND, BOUND);

  if (P.rig) {
    if (P.attackT > 0) P.rig.setClip('john:slash-loop', { once: true });
    else if (moving) P.rig.setClip(run ? 'john:run-loop' : 'john:walk-loop', { timeScale: run ? 1.3 : 1.05 });
    else P.rig.setClip('john:idle-loop');
    const lift = P.rig.update(dt);
    P.root.position.set(P.x, BASE_Y + lift, P.z);
    P.root.rotation.y = P.yaw;
  }
}

// ---------------------------------------------------------------------------
// Cập nhật: xe
// ---------------------------------------------------------------------------
function updateCar(dt) {
  const inCar = player.mode === 'car';
  let thr = 0, brk = 0, st = 0, hb = false;
  if (ai) {
    thr = ai.thr || 0; brk = ai.brk || 0; st = ai.steer || 0; hb = !!ai.hb;
  } else if (inCar) {
    thr = (keys.has('w') || keys.has('arrowup')) ? 1 : 0;
    brk = (keys.has('s') || keys.has('arrowdown')) ? 1 : 0;
    st = ((keys.has('a') || keys.has('arrowleft')) ? 1 : 0) - ((keys.has('d') || keys.has('arrowright')) ? 1 : 0);
    hb = keys.has(' ');
  }
  const MAXF = 24, MAXR = 9, STEER_MAX = 0.58;
  car.steer += (st * STEER_MAX - car.steer) * Math.min(1, dt * 8);

  let accel = 0;
  if (thr > 0) {
    if (car.speed < -0.5) accel += 18;
    else accel += 11 * Math.max(0.12, 1 - car.speed / MAXF);
  }
  if (brk > 0) {
    if (car.speed > 0.6) accel -= 20;
    else accel -= 7.5 * Math.max(0.2, 1 + car.speed / MAXR);
  }
  car.speed += accel * dt;

  const drag = 1.1 + 0.026 * car.speed * car.speed + (hb ? 12 : 0);
  if (accel === 0 || Math.sign(accel) !== Math.sign(car.speed) || hb) {
    const dv = drag * dt;
    if (Math.abs(car.speed) <= dv) car.speed = 0;
    else car.speed -= Math.sign(car.speed) * dv;
  }
  car.speed = clamp(car.speed, -MAXR, MAXF);

  if (Math.abs(car.speed) > 0.02) {
    car.yaw += (car.speed / 2.7) * Math.tan(car.steer) * dt;
    car.x += Math.sin(car.yaw) * car.speed * dt;
    car.z += Math.cos(car.yaw) * car.speed * dt;
  }

  // va chạm: 2 hình tròn (đầu + đuôi xe)
  const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
  const push = { x: 0, z: 0 };
  let hit = false;
  for (const off of [1.15, -1.15]) {
    const c = { x: car.x + fx * off, z: car.z + fz * off };
    const before = { x: c.x, z: c.z };
    if (resolveCircle(c, 1.0, staticBoxes)) {
      car.x += c.x - before.x; car.z += c.z - before.z;
      push.x += c.x - before.x; push.z += c.z - before.z;
      hit = true;
    }
  }
  // chạm taxi bị truy đuổi
  if (suspect.visible && suspect.g) {
    const dx = car.x - suspect.x, dz = car.z - suspect.z, d = Math.hypot(dx, dz);
    if (d < 2.7 && d > 1e-4) { car.x += (dx / d) * (2.7 - d); car.z += (dz / d) * (2.7 - d); hit = true; push.x += (dx / d) * (2.7 - d); }
  }
  if (hit) {
    const along = (push.x * fx + push.z * fz) * Math.sign(car.speed || 1);
    if (along < -0.25) car.speed *= Math.max(-0.1, 1 - 9 * dt);
  }
  if (Math.abs(car.x) > BOUND) { car.x = clamp(car.x, -BOUND, BOUND); car.speed *= Math.max(0, 1 - 8 * dt); }
  if (Math.abs(car.z) > BOUND) { car.z = clamp(car.z, -BOUND, BOUND); car.speed *= Math.max(0, 1 - 8 * dt); }
  car.speed = Math.abs(car.speed) < 0.01 && accel === 0 ? 0 : car.speed;

  if (inCar && ai === null) {
    // camera tự bám sau xe; kéo chuột tạo lệch tạm thời rồi tự về
    camYaw = lerpAngle(camYaw, car.yaw + Math.PI + dragOff, Math.min(1, dt * 2.8));
    if (Math.abs(car.speed) > 2) dragOff *= Math.max(0, 1 - dt * 1.2);
  }
}

function updateCarVisual(dt) {
  if (!car.g) return;
  car.g.position.set(car.x, BASE_Y, car.z);
  car.g.rotation.y = car.yaw;
  if (car.wheels) {
    car.wheelRot += (car.speed * dt) / CAR_WHEEL_R;
    for (const k of ['fl', 'fr', 'bl', 'br']) {
      const w = car.wheels[k];
      if (!w) continue;
      _euler.set(car.wheelRot, 0, 0);
      _qw.setFromEuler(_euler);
      w.quaternion.copy(car.rests[k]).multiply(_qw);
      if (k === 'fl' || k === 'fr') {
        _euler.set(car.wheelRot, car.steer, 0);
        _qw.setFromEuler(_euler);
        w.quaternion.copy(car.rests[k]).multiply(_qw);
      }
    }
  }
}

function toggleCar() {
  if (game.phase !== 'play') return;
  if (player.mode === 'foot') {
    if (!car.g) return;
    const d = Math.hypot(player.x - car.x, player.z - car.z);
    if (d < 4.2) {
      player.mode = 'car';
      player.root.visible = false;
      dragOff = 0;
      camYaw = car.yaw + Math.PI;
      toast('Lên xe: W/S ga & lùi, A/D lái, Space phanh tay, E xuống xe', 2.2);
    } else {
      toast('Lại gần xe rồi bấm E', 1.4);
    }
  } else {
    if (Math.abs(car.speed) > 3) { toast('Dừng xe rồi mới xuống được', 1.6); return; }
    car.speed = 0; car.steer = 0; car.wheelRot = 0;
    player.mode = 'foot';
    // bước ra bên trái xe
    player.x = car.x + Math.cos(car.yaw) * 2.2;
    player.z = car.z - Math.sin(car.yaw) * 2.2;
    player.yaw = car.yaw;
    resolveCircle(player, 0.45, staticBoxes);
    player.x = clamp(player.x, -BOUND, BOUND); player.z = clamp(player.z, -BOUND, BOUND);
    player.root.visible = true;
    player.root.position.set(player.x, BASE_Y, player.z);
    player.root.rotation.y = player.yaw;
    camYaw = car.yaw + Math.PI;
    dragOff = 0;
  }
}

// ---------------------------------------------------------------------------
// NPC, taxi truy đuổi, nhiệm vụ, camera, marker
// ---------------------------------------------------------------------------
function updateNpcs(dt) {
  if (npcs.passenger) {
    const p = npcs.passenger;
    p.rig.setClip('john:idle-loop');
    const lift = p.rig.update(dt);
    if (p.root.visible) p.root.position.y = BASE_Y + lift;
  }
  for (const w of npcs.walkers) {
    w.pos += w.dir * w.speed * dt;
    if (w.pos > w.to) { w.pos = w.to; w.dir = -1; }
    if (w.pos < w.from) { w.pos = w.from; w.dir = 1; }
    if (w.axis === 'z') { w.root.position.x = w.fixed; w.root.position.z = w.pos; w.yaw = w.dir > 0 ? 0 : Math.PI; }
    else { w.root.position.x = w.pos; w.root.position.z = w.fixed; w.yaw = w.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
    w.root.rotation.y = w.yaw;
    w.rig.setClip('john:walk-loop', { timeScale: w.speed / 1.6 });
    const lift = w.rig.update(dt);
    w.root.position.y = BASE_Y + lift;
  }
}

function updateSuspect(dt) {
  const active = suspect.visible && game.phase === 'play' && game.nextT <= 0;
  if (suspect.g) suspect.g.visible = active;
  if (!active) return;
  const wp = SUSPECT_ROUTE[suspect.ti];
  const dx = wp[0] - suspect.x, dz = wp[1] - suspect.z;
  const d = Math.hypot(dx, dz);
  if (d < 2.2) { suspect.ti = (suspect.ti + 1) % SUSPECT_ROUTE.length; return; }
  suspect.x += (dx / d) * suspect.speed * dt;
  suspect.z += (dz / d) * suspect.speed * dt;
  suspect.yaw = lerpAngle(suspect.yaw, Math.atan2(dx, dz), Math.min(1, dt * 5));
  if (suspect.g) { suspect.g.position.set(suspect.x, BASE_Y, suspect.z); suspect.g.rotation.y = suspect.yaw; }
}

function updateMission(dt) {
  const m = MISSIONS[game.missionIdx];
  if (!m) return;
  if (game.nextT > 0) {
    game.nextT -= dt;
    if (game.nextT <= 0) {
      if (game.missionIdx + 1 < MISSIONS.length) startMission(game.missionIdx + 1);
      else winGame();
    }
    return;
  }
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) { game.timeLeft = 0; failMission(); return; }

  if (m.cps) {
    const cp = m.cps[game.cp];
    if (cp && player.mode === 'car' && dist2(car.x, car.z, cp[0], cp[1]) < m.r * m.r) {
      game.cp++;
      if (game.cp >= m.cps.length) { completeMission(); return; }
      toast(`Qua trạm ${game.cp}/${m.cps.length}`, 1.4);
    }
    return;
  }
  if (m.chase) {
    if (player.mode === 'car' && dist2(car.x, car.z, suspect.x, suspect.z) < m.radius * m.radius) {
      game.chaseT = Math.min(99, game.chaseT + dt);
      if (game.chaseT >= m.hold) { suspect.visible = false; completeMission(); }
    } else {
      game.chaseT = Math.max(0, game.chaseT - dt * 0.5);
    }
    return;
  }
  const st = m.steps[game.step];
  if (st && player.mode === 'car' && dist2(car.x, car.z, st.pos[0], st.pos[1]) < st.r * st.r) {
    game.step++;
    if (game.step >= m.steps.length) { completeMission(); return; }
    if (m.npc && npcs.passenger) npcs.passenger.root.visible = false;
    if (st.done) toast(st.done, 1.6);
  }
}

function updateCamera(dt) {
  let tx, ty, tz;
  if (player.mode === 'car') {
    camDist += (8.4 + Math.abs(car.speed) * 0.05 - camDist) * Math.min(1, dt * 2.5);
    tx = car.x; ty = 1.7; tz = car.z;
  } else {
    camDist += (6.8 - camDist) * Math.min(1, dt * 3.5);
    tx = player.x; ty = 1.55; tz = player.z;
  }
  const cp = Math.cos(camPitch);
  camera.position.set(tx + Math.sin(camYaw) * cp * camDist, ty + Math.sin(camPitch) * camDist, tz + Math.cos(camYaw) * cp * camDist);
  camera.lookAt(tx, ty, tz);
}

function updateMarker(dt) {
  if (!marker) return;
  const t = markerTarget();
  if (!t) { marker.visible = false; return; }
  marker.visible = true;
  marker.position.set(t[0], 0, t[1]);
  markerRing.rotation.z += dt * 1.2;
  markerBeam.material.opacity = 0.16 + 0.08 * Math.sin(perfT * 4);
  markerRing.scale.setScalar(1 + 0.04 * Math.sin(perfT * 4));
}

// ---------------------------------------------------------------------------
// Vòng cập nhật chung
// ---------------------------------------------------------------------------
function update(dt) {
  if (game.phase !== 'play') return;
  perfT += dt;
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) els.toast.style.opacity = '0'; }
  if (player.mode === 'foot') updateFoot(dt); else updateCar(dt);
  updateCarVisual(dt);
  updateNpcs(dt);
  updateSuspect(dt);
  updateMission(dt);
  if (game.phase !== 'play') return;
  updateCamera(dt);
  updateMarker(dt);
  updateHUD();
  drawMap();
}

const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, clock.getDelta());
  update(dt);
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
// Nhập liệu
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (game.phase === 'menu') {
    if (k === 'enter' && !els.btnStart.disabled) startGame();
    return;
  }
  keys.add(k);
  if (k === 'e' && !e.repeat) toggleCar();
  if (k === 'f' && !e.repeat) doAttack();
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
  if (player.mode === 'car') dragOff += dx * 0.006;
  else camYaw += dx * 0.006;
  camPitch = clamp(camPitch + dy * 0.004, 0.08, 1.1);
});
const endDrag = () => { dragging = false; };
renderer.domElement.addEventListener('pointerup', endDrag);
renderer.domElement.addEventListener('pointercancel', endDrag);
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  camDist = clamp(camDist * (1 + Math.sign(e.deltaY) * 0.09), 4, 16);
}, { passive: false });

els.btnStart.addEventListener('click', startGame);
els.btnRetry.addEventListener('click', () => {
  if (MISSIONS[game.missionIdx] && els.btnRetry.textContent.startsWith('Làm lại nhiệm vụ')) retryMission();
  else restartGame();
});
els.btnAgain.addEventListener('click', restartGame);

// ---------------------------------------------------------------------------
// Chọn nhân vật (overlay)
// ---------------------------------------------------------------------------
function charSub(m) {
  return (m.category === 'vroid' ? 'VRoid' : m.pack.includes('soldier') ? 'Chiến binh' : 'Thường phục') +
    ' · ' + (m.bytes / 1048576).toFixed(1) + ' MB';
}
function renderCharList(filter = '') {
  const f = filter.trim().toLowerCase();
  els.charList.innerHTML = '';
  for (const m of state.models) {
    if (f && !m.name.toLowerCase().includes(f) && !m.pack.toLowerCase().includes(f)) continue;
    const b = document.createElement('button');
    b.className = 'chi' + (state.pick && state.pick.file === m.file ? ' active' : '');
    b.innerHTML = `${m.name}<small>${charSub(m)}</small>`;
    b.addEventListener('click', () => {
      state.pick = m;
      els.charList.querySelectorAll('.chi').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
    });
    els.charList.appendChild(b);
  }
  if (!els.charList.children.length) els.charList.innerHTML = '<span style="color:#8e94b5;font-size:12.5px">Không có nhân vật khớp.</span>';
}
els.charSearch.addEventListener('input', (e) => renderCharList(e.target.value));

// ---------------------------------------------------------------------------
// Khởi động
// ---------------------------------------------------------------------------
async function boot() {
  try {
    const res = await fetch('../assets/models/manifest.json');
    const man = await res.json();
    state.models = man.models || [];
    state.pick = state.models.find((m) => m.name === 'Aki') || state.models[0];
    renderCharList('');
    els.loadMsg.textContent = 'Đang tải thành phố và animation...';
    await Promise.all([
      animLib.load().then(() => { state.animReady = true; }),
      buildWorld().then(() => { state.worldReady = true; }),
    ]);
    await loadNpcs().then(() => { state.npcReady = true; });
    els.loadMsg.textContent = 'Sẵn sàng! Chọn nhân vật rồi bấm Bắt đầu (hoặc Enter).';
    els.btnStart.disabled = false;
    // vẽ sẵn 1 khung cảnh thành phố phía sau overlay
    camYaw = Math.PI; camPitch = 0.42; camDist = 30;
    updateCamera(1);
    renderer.render(scene, camera);
  } catch (err) {
    console.error(err);
    state.bootError = String((err && err.message) || err);
    window.__gtaError = state.bootError;
    els.loadMsg.textContent = 'Lỗi tải: ' + state.bootError;
  }
}

// móc kiểm thử
window.__gta = {
  get state() {
    return {
      phase: game.phase, worldReady: state.worldReady, animReady: state.animReady, npcReady: state.npcReady,
      error: window.__gtaError || null, bootError: state.bootError,
      mode: player.mode, px: +player.x.toFixed(2), pz: +player.z.toFixed(2), yaw: +player.yaw.toFixed(2), speed: +player.speed.toFixed(2),
      carX: +car.x.toFixed(2), carZ: +car.z.toFixed(2), carYaw: +car.yaw.toFixed(2), carSpeed: +car.speed.toFixed(2),
      missionIdx: game.missionIdx, step: game.step, cp: game.cp, timeLeft: +game.timeLeft.toFixed(1),
      money: game.money, chaseT: +game.chaseT.toFixed(1), nextT: +game.nextT.toFixed(2),
      suspect: { x: +suspect.x.toFixed(1), z: +suspect.z.toFixed(1), visible: suspect.visible },
      pick: state.pick ? state.pick.name : null,
      character: player.entry ? player.entry.name : null,
      rig: player.rig ? { clip: player.rig.clipId, ready: player.rig.ready, error: player.rig.error, mapped: player.rig.mappedBones, lift: +player.rig.lift.toFixed(3), loading: player.rig._loading } : null,
      walkers: npcs.walkers.length,
      walkerClips: npcs.walkers.map((w) => ({ clip: w.rig.clipId, ready: w.rig.ready, error: w.rig.error })),
      passengerClip: npcs.passenger ? { clip: npcs.passenger.rig.clipId, ready: npcs.passenger.rig.ready, visible: npcs.passenger.root.visible } : null,
      marker: marker ? { visible: marker.visible, x: +marker.position.x.toFixed(1), z: +marker.position.z.toFixed(1) } : null,
      boxes: staticBoxes.length,
    };
  },
  models: () => state.models.map((m) => m.name),
  pick(name) {
    const m = state.models.find((x) => x.name.toLowerCase() === String(name).toLowerCase());
    if (m) { state.pick = m; renderCharList(els.charSearch.value); }
    return !!m;
  },
  start(name) { if (name) this.pick(name); return startGame(); },
  step(dt, n = 1) { for (let i = 0; i < n; i++) update(dt); },
  renderOnce() { renderer.render(scene, camera); },
  keys,
  ai(v) { ai = v; },
  teleport(mode, x, z, yaw = 0) {
    if (mode === 'car') {
      player.mode = 'car'; player.root.visible = false;
      car.x = x; car.z = z; car.yaw = yaw; car.speed = 0; car.steer = 0;
      camYaw = yaw + Math.PI; dragOff = 0;
    } else {
      player.mode = 'foot'; player.x = x; player.z = z; player.yaw = yaw;
      if (player.root) { player.root.visible = true; player.root.position.set(x, BASE_Y, z); }
    }
    updateCamera(1);
  },
  enterCar: toggleCar, exitCar: toggleCar, attack: doAttack,
  retry: retryMission, restart: restartGame,
  startMission(i) { startMission(i); },
  setMoney(v) { game.money = v; lastHud = ''; },
  snapshot() { return renderer.domElement.toDataURL('image/png'); },
  camera, scene, renderer, world,
};

tick();
boot();
