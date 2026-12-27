// games/char-anim.js
// Retarget animation Kinemiq / johnisking (CC0) onto Broadside / VRoid models (CC0).
// Dùng cho game mini-GTA (games/pho-anime.html). Cần three.js r0.160.0 qua importmap.
//
// Cách dùng:
//   const lib = new RetargetLibrary(loader);
//   await lib.load();
//   const rig = new CharacterRig(lib, gltf.scene, 'vroid' | 'broadside');
//   rig.setClip('john:idle-loop');            // gọi mỗi frame theo trạng thái
//   const lift = rig.update(dt);              // cộng lift vào độ cao chân
import * as THREE from 'three';

const ASSET = (rel) => new URL('../assets/' + rel, import.meta.url).href;
export const ANIM_PATHS = {
  john: ASSET('extra/animations/johnisking/humanoid_all_motions.glb'),
  kinMannequin: ASSET('extra/animations/kinemiq/KinemIQ_Free_Animations_CC0_GLB/KinemIQ_Mannequin.glb'),
  kinDir: ASSET('extra/animations/kinemiq/KinemIQ_Free_Animations_CC0_GLB/GLB/'),
};

// canonical bone -> name in each skeleton.
// Sources: john (johnisking), kin (Kinemiq / Quaternius UAL). Targets: broad (Broadside), vroid (VRoid J_Bip_*).
const CANON = {
  hips:      { broad: 'Hips',          vroid: 'J_Bip_C_Hips',       john: 'Hips',          kin: 'pelvis' },
  spine:     { broad: 'Spine1',        vroid: 'J_Bip_C_Spine',      john: 'Spine',         kin: 'spine_02' },
  chest:     { broad: 'Spine2',        vroid: 'J_Bip_C_UpperChest', john: 'Chest',         kin: 'spine_03' },
  neck:      { broad: 'Neck',          vroid: 'J_Bip_C_Neck',       john: 'Neck',          kin: 'neck_01' },
  head:      { broad: 'Head',          vroid: 'J_Bip_C_Head',       john: 'Head',          kin: 'Head' },
  shoulderL: { broad: 'LeftShoulder',  vroid: 'J_Bip_L_Shoulder',   john: 'LeftShoulder',  kin: 'clavicle_l' },
  armL:      { broad: 'LeftArm',       vroid: 'J_Bip_L_UpperArm',   john: 'LeftUpperArm',  kin: 'upperarm_l' },
  forearmL:  { broad: 'LeftForeArm',   vroid: 'J_Bip_L_LowerArm',   john: 'LeftLowerArm',  kin: 'lowerarm_l' },
  handL:     { broad: 'LeftHand',      vroid: 'J_Bip_L_Hand',       john: 'LeftHand',      kin: 'hand_l' },
  shoulderR: { broad: 'RightShoulder', vroid: 'J_Bip_R_Shoulder',   john: 'RightShoulder', kin: 'clavicle_r' },
  armR:      { broad: 'RightArm',      vroid: 'J_Bip_R_UpperArm',   john: 'RightUpperArm', kin: 'upperarm_r' },
  forearmR:  { broad: 'RightForeArm',  vroid: 'J_Bip_R_LowerArm',   john: 'RightLowerArm', kin: 'lowerarm_r' },
  handR:     { broad: 'RightHand',     vroid: 'J_Bip_R_Hand',       john: 'RightHand',     kin: 'hand_r' },
  legL:      { broad: 'LeftUpLeg',     vroid: 'J_Bip_L_UpperLeg',   john: 'LeftUpperLeg',  kin: 'thigh_l' },
  kneeL:     { broad: 'LeftLeg',       vroid: 'J_Bip_L_LowerLeg',   john: 'LeftLowerLeg',  kin: 'calf_l' },
  footL:     { broad: 'LeftFoot',      vroid: 'J_Bip_L_Foot',       john: 'LeftFoot',      kin: 'foot_l' },
  legR:      { broad: 'RightUpLeg',    vroid: 'J_Bip_R_UpperLeg',   john: 'RightUpperLeg', kin: 'thigh_r' },
  kneeR:     { broad: 'RightLeg',      vroid: 'J_Bip_R_LowerLeg',   john: 'RightLowerLeg', kin: 'calf_r' },
  footR:     { broad: 'RightFoot',     vroid: 'J_Bip_R_Foot',       john: 'RightFoot',     kin: 'foot_r' },
};
const CANON_ORDER = Object.keys(CANON);

const _q1 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
const _q4 = new THREE.Quaternion();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const ZERO_V = new THREE.Vector3();

function buildSourceRig(scene, restScene) {
  const parentOf = new Map();
  const order = [];
  const nodeByName = new Map();
  const restNodeByName = new Map();
  scene.traverse((o) => { if (o.name && !nodeByName.has(o.name)) nodeByName.set(o.name, o); });
  restScene.traverse((o) => { if (o.name && !restNodeByName.has(o.name)) restNodeByName.set(o.name, o); });
  for (const c of scene.children) {
    (function visit(obj, parentName) {
      const nm = obj.name || null;
      if (nm) { parentOf.set(nm, parentName); order.push(nm); }
      for (const cc of obj.children) visit(cc, nm || parentName);
    })(c, null);
  }
  const restLocal = new Map(), restPos = new Map(), restWorld = new Map(), restWorldPos = new Map();
  for (const nm of order) {
    const rn = restNodeByName.get(nm) || nodeByName.get(nm);
    restLocal.set(nm, rn ? rn.quaternion.clone() : new THREE.Quaternion());
    restPos.set(nm, rn ? rn.position.clone() : new THREE.Vector3());
    const p = parentOf.get(nm);
    const pq = p && restWorld.has(p) ? restWorld.get(p) : _q1.identity();
    const pp = p && restWorldPos.has(p) ? restWorldPos.get(p) : ZERO_V;
    restWorld.set(nm, pq.clone().multiply(restLocal.get(nm)));
    restWorldPos.set(nm, pp.clone().add(restPos.get(nm).clone().applyQuaternion(pq)));
  }
  return { parentOf, order, restLocal, restPos, restWorld, restWorldPos };
}

// Target rig (by bone object) in modelRoot space. Only bone-to-bone hierarchy is used;
// root bones take the actual node parent's world rotation (Broadside's Hips parent has a 180-degree yaw).
export function buildTargetRig(root, catKey) {
  const allBones = new Set();
  root.traverse((o) => { if (o.isBone) allBones.add(o); });
  const order = [];
  const parentOf = new Map(), parentWorldRest = new Map(), restWorld = new Map(), restWorldPos = new Map(), restLocalRel = new Map();
  (function visit(obj, pWorldQ, pWorldP, pBone) {
    const wq = pWorldQ.clone().multiply(obj.quaternion);
    const wp = pWorldP.clone().add(obj.position.clone().applyQuaternion(pWorldQ));
    if (allBones.has(obj)) {
      const pw = pBone ? restWorld.get(pBone) : pWorldQ;
      parentOf.set(obj, pBone);
      parentWorldRest.set(obj, pw.clone());
      restWorld.set(obj, wq.clone());
      restWorldPos.set(obj, wp.clone());
      restLocalRel.set(obj, pw.clone().invert().multiply(wq));
      order.push(obj);
      pBone = obj;
    }
    for (const c of obj.children) visit(c, wq, wp, pBone);
  })(root, _q1.identity(), ZERO_V, null);
  const boneByCanon = {}, canonOf = new Map();
  for (const c of CANON_ORDER) {
    const b = order.find((x) => x.name === CANON[c][catKey]);
    if (b) { boneByCanon[c] = b; canonOf.set(b, c); }
  }
  const required = ['hips', 'spine', 'chest', 'head', 'armL', 'armR', 'forearmL', 'forearmR', 'handL', 'handR',
    'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'];
  return { catKey, order, parentOf, parentWorldRest, restWorld, restWorldPos, restLocalRel, boneByCanon, canonOf,
    valid: required.every((c) => boneByCanon[c]) };
}

// Both sources are A-pose (arms down) while Broadside/VRoid are T-pose: lower the target arms for the base pose.
function computeBasePose(tRig, sRig, R, srcKey) {
  const baseWorld = new Map(tRig.restWorld);
  const baseLocal = new Map(tRig.restLocalRel);
  if (!sRig.aPose) return { baseWorld, baseLocal };
  for (const side of ['L', 'R']) {
    const armK = 'arm' + side, foreK = 'forearm' + side, handK = 'hand' + side;
    const sArm = CANON[armK][srcKey], sFore = CANON[foreK][srcKey];
    const tArm = tRig.boneByCanon[armK], tFore = tRig.boneByCanon[foreK], tHand = tRig.boneByCanon[handK];
    if (!sRig.restWorldPos.has(sFore) || !tArm || !tFore) continue;
    const dirS = sRig.restWorldPos.get(sFore).clone().sub(sRig.restWorldPos.get(sArm)).normalize();
    const dirT = tRig.restWorldPos.get(tFore).clone().sub(tRig.restWorldPos.get(tArm)).normalize();
    const desired = dirS.applyQuaternion(R);
    if (dirT.lengthSq() < 1e-8 || desired.lengthSq() < 1e-8) continue;
    const qLow = new THREE.Quaternion().setFromUnitVectors(dirT, desired);
    for (const b of [tArm, tFore, tHand]) {
      if (b) baseWorld.set(b, qLow.clone().multiply(tRig.restWorld.get(b)));
    }
    for (const b of [tArm, tFore, tHand]) {
      if (!b) continue;
      const pb = tRig.parentOf.get(b);
      const pq = pb && baseWorld.has(pb) ? baseWorld.get(pb) : (tRig.parentWorldRest.get(b) || _q1.identity());
      baseLocal.set(b, pq.clone().invert().multiply(baseWorld.get(b)));
    }
  }
  return { baseWorld, baseLocal };
}

function evalQuatTrack(track, t, out) {
  const times = track.times, vals = track.values, n = times.length;
  if (t <= times[0]) return out.fromArray(vals, 0);
  if (t >= times[n - 1]) return out.fromArray(vals, (n - 1) * 4);
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (times[mid] <= t) lo = mid; else hi = mid; }
  const a = (t - times[lo]) / Math.max(1e-6, times[hi] - times[lo]);
  _q3.fromArray(vals, lo * 4);
  _q4.fromArray(vals, hi * 4);
  return out.copy(_q3).slerp(_q4, a);
}

function evalVec3Track(track, t, out) {
  const times = track.times, vals = track.values, n = times.length;
  if (t <= times[0]) return out.fromArray(vals, 0);
  if (t >= times[n - 1]) return out.fromArray(vals, (n - 1) * 3);
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (times[mid] <= t) lo = mid; else hi = mid; }
  const a = (t - times[lo]) / Math.max(1e-6, times[hi] - times[lo]);
  _v1.fromArray(vals, lo * 3);
  out.fromArray(vals, hi * 3);
  return out.lerp(_v1, 1 - a);
}

// Bake a source clip into tracks bound by bone NAME (so cloned characters of the same category can share it).
function bakeClip(tRig, sRig, srcClip, srcKey, R, baseInfo) {
  const dur = Math.max(0.1, srcClip.duration || 1);
  const fps = 30, N = Math.max(1, Math.ceil(dur * fps));
  const times = new Float32Array(N + 1);
  for (let i = 0; i <= N; i++) times[i] = Math.min(dur, i / fps);
  const qTracks = new Map(), pTracks = new Map();
  for (const tr of srcClip.tracks) {
    const dot = tr.name.lastIndexOf('.');
    if (dot < 0) continue;
    const nm = tr.name.slice(0, dot), path = tr.name.slice(dot + 1);
    if (path === 'quaternion') qTracks.set(nm, tr);
    else if (path === 'position') pTracks.set(nm, tr);
  }
  const Rinv = R.clone().invert();
  const { baseWorld, baseLocal } = baseInfo;
  const sOrder = sRig.order;
  const sWorld = new Map();
  const outVals = new Map();
  for (const c of CANON_ORDER) {
    const b = tRig.boneByCanon[c];
    if (b) outVals.set(b, new Float32Array((N + 1) * 4));
  }
  const lift = new Float32Array(N + 1);
  const hipsS = CANON.hips[srcKey], hipsT = tRig.boneByCanon.hips;
  const hipsPosTrack = pTracks.get(hipsS);
  const hipsParent = sRig.parentOf.get(hipsS);
  const hipsRestLocalPos = sRig.restPos.get(hipsS) || ZERO_V;
  const hipsRestWorldPos = sRig.restWorldPos.get(hipsS);
  const hipsParentRestPos = hipsParent && sRig.restWorldPos.has(hipsParent) ? sRig.restWorldPos.get(hipsParent) : ZERO_V;
  const hipScale = tRig.restWorldPos.get(hipsT).y / Math.max(1e-4, hipsRestWorldPos ? hipsRestWorldPos.y : 1);
  const tWorld = new Map();
  for (let i = 0; i <= N; i++) {
    const t = times[i];
    for (const nm of sOrder) {
      const tr = qTracks.get(nm);
      const lq = tr ? evalQuatTrack(tr, t, new THREE.Quaternion()) : (sRig.restLocal.get(nm) || _q1.identity()).clone();
      const p = sRig.parentOf.get(nm);
      const pq = p && sWorld.has(p) ? sWorld.get(p) : _q1.identity();
      sWorld.set(nm, pq.clone().multiply(lq));
    }
    tWorld.clear();
    for (const b of tRig.order) {
      const pb = tRig.parentOf.get(b);
      const pworld = pb && tWorld.has(pb) ? tWorld.get(pb) : (tRig.parentWorldRest.get(b) || _q1.identity());
      const c = tRig.canonOf.get(b);
      let local;
      if (c && sWorld.has(CANON[c][srcKey])) {
        const sn = CANON[c][srcKey];
        const deltaS = sWorld.get(sn).clone().multiply(sRig.restWorld.get(sn).clone().invert());
        const desired = R.clone().multiply(deltaS).multiply(Rinv).multiply(baseWorld.get(b));
        local = pworld.clone().invert().multiply(desired);
        local.toArray(outVals.get(b), i * 4);
      } else {
        local = baseLocal.get(b) || tRig.restLocalRel.get(b);
      }
      tWorld.set(b, pworld.clone().multiply(local));
    }
    if (hipsRestWorldPos) {
      const pq = hipsParent && sWorld.has(hipsParent) ? sWorld.get(hipsParent) : _q1.identity();
      if (hipsPosTrack) evalVec3Track(hipsPosTrack, t, _v2); else _v2.copy(hipsRestLocalPos);
      const wp = _v2.applyQuaternion(pq).add(hipsParentRestPos);
      lift[i] = (wp.y - hipsRestWorldPos.y) * hipScale;
    }
  }
  const tracks = [];
  for (const [b, arr] of outVals) tracks.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, arr));
  const clip = new THREE.AnimationClip(srcClip.name, dur, tracks);
  return { clip, times, lift, duration: dur, mappedBones: outVals.size };
}

function sampleLift(baked, t) {
  if (!baked || !baked.lift) return 0;
  const times = baked.times, lift = baked.lift, n = times.length;
  if (t <= times[0]) return lift[0];
  if (t >= times[n - 1]) return lift[n - 1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (times[mid] <= t) lo = mid; else hi = mid; }
  const a = (t - times[lo]) / Math.max(1e-6, times[hi] - times[lo]);
  return lift[lo] * (1 - a) + lift[hi] * a;
}

export class RetargetLibrary {
  constructor(loader) {
    this.loader = loader;
    this.john = null;
    this.kinRest = null;
    this.kinClips = new Map();
    this.kinRigCache = new Map();
    this.baked = new Map();
    this.pending = new Map();
    this._johnReady = null;
    this._kinReady = null;
  }

  load() {
    this._johnReady = this.loader.loadAsync(ANIM_PATHS.john).then((gltf) => {
      const rig = buildSourceRig(gltf.scene, gltf.scene);
      rig.aPose = true;
      const clips = new Map();
      for (const c of gltf.animations) clips.set(c.name, c);
      this.john = { rig, clips };
    });
    this._kinReady = this.loader.loadAsync(ANIM_PATHS.kinMannequin).then((gltf) => {
      this.kinRest = gltf.scene;
    });
    return Promise.all([this._johnReady, this._kinReady]);
  }

  get ready() { return !!this.john && !!this.kinRest; }
  get clipCount() { return (this.john ? this.john.clips.size : 0); }

  async _getKinClip(name) {
    if (this.kinClips.has(name)) return this.kinClips.get(name);
    const gltf = await this.loader.loadAsync(ANIM_PATHS.kinDir + name + '.glb');
    const entry = { clip: gltf.animations[0], scene: gltf.scene };
    this.kinClips.set(name, entry);
    return entry;
  }

  async _getSource(clipId) {
    const i = clipId.indexOf(':');
    const src = clipId.slice(0, i), name = clipId.slice(i + 1);
    if (src === 'john') {
      await this._johnReady;
      const clip = this.john.clips.get(name);
      if (!clip) throw new Error('Không có clip ' + name);
      return { rig: this.john.rig, clip, srcKey: 'john' };
    }
    await this._kinReady;
    const entry = await this._getKinClip(name);
    if (!entry || !entry.clip) throw new Error('Không có clip ' + name);
    let rig = this.kinRigCache.get(name);
    if (!rig) {
      rig = buildSourceRig(entry.scene, this.kinRest);
      rig.aPose = true;
      this.kinRigCache.set(name, rig);
    }
    return { rig, clip: entry.clip, srcKey: 'kin' };
  }

  // Baked clips are cached per skeleton category (all Broadside share one skeleton, all VRoid share another).
  getBaked(catKey, clipId, rig) {
    const key = catKey + '|' + clipId;
    if (this.baked.has(key)) return Promise.resolve(this.baked.get(key));
    if (this.pending.has(key)) return this.pending.get(key);
    const p = (async () => {
      const src = await this._getSource(clipId);
      if (!rig.valid) throw new Error('Thiếu xương trên model');
      const hipsT = rig.boneByCanon.hips, hipsS = src.rig.restWorld.get(CANON.hips[src.srcKey]);
      const R = rig.restWorld.get(hipsT).clone().multiply(hipsS.clone().invert());
      const base = computeBasePose(rig, src.rig, R, src.srcKey);
      const baked = bakeClip(rig, src.rig, src.clip, src.srcKey, R, base);
      this.baked.set(key, baked);
      this.pending.delete(key);
      return baked;
    })();
    this.pending.set(key, p);
    p.catch(() => this.pending.delete(key));
    return p;
  }
}

export class CharacterRig {
  constructor(lib, root, catKey) {
    this.lib = lib;
    this.root = root;
    this.catKey = catKey;
    this.rig = buildTargetRig(root, catKey);
    this.mixer = new THREE.AnimationMixer(root);
    this._key = null;
    this._loading = false;
    this._action = null;
    this._baked = null;
    this.clipId = null;
    this.error = null;
    this.timeScale = 1;
    this.lift = 0;
  }

  get valid() { return this.rig.valid; }
  get ready() { return !!this._action; }
  get mappedBones() { return this._baked ? this._baked.mappedBones : 0; }

  setClip(clipId, opts = {}) {
    const once = !!opts.once;
    this.timeScale = opts.timeScale === undefined ? 1 : opts.timeScale;
    const key = clipId + (once ? ':once' : '');
    if (this._key === key && (this._loading || this._action) && !this.error) return;
    this._key = key;
    this._loading = true;
    this.error = null;
    this.lib.getBaked(this.catKey, clipId, this.rig).then((baked) => {
      if (this._key !== key) return;
      this._loading = false;
      let act;
      try { act = this.mixer.clipAction(baked.clip); } catch (e) { this.error = String(e.message || e); return; }
      act.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
      act.clampWhenFinished = once;
      act.enabled = true;
      act.setEffectiveWeight(1);
      act.setEffectiveTimeScale(this.timeScale);
      act.reset();
      act.play();
      const prev = this._action;
      if (prev && prev !== act) prev.crossFadeTo(act, 0.18, false);
      this._action = act;
      this._baked = baked;
      this.clipId = clipId;
    }).catch((err) => {
      if (this._key !== key) return;
      this._loading = false;
      this.error = String((err && err.message) || err);
    });
  }

  update(dt) {
    this.mixer.update(dt);
    if (this._action && this._baked) {
      this._action.setEffectiveTimeScale(this.timeScale);
      this.lift = sampleLift(this._baked, this._action.time);
    } else {
      this.lift = 0;
    }
    return this.lift;
  }
}
