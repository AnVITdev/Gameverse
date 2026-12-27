/* Thư viện nhỏ dùng chung cho các game 2D: tải nhân vật, vẽ sprite, hiệu ứng. */
window.G = (function () {
  const POSES = ['idle', 'run', 'attack', 'jump', 'hurt'];
  const EL_COLOR = {
    'Hỏa': '#ff7a3c', 'Hỏa / Long': '#ff5a3c', 'Băng': '#7fdcff', 'Lôi': '#ffe14d',
    'Thổ': '#d2a05e', 'Phong': '#7dffb0', 'Hư không': '#b98cff', 'Quang': '#ffe9a8',
    'Hắc ám': '#9b6bff', 'Mộc': '#7be08a', 'Thép': '#c3cfe2', 'Thủy': '#4fc3ff',
  };
  // Nhân vật đánh xa (kunai, trượng, cung, ná...). Còn lại đánh cận chiến.
  const RANGED_IDS = new Set([1, 6, 7, 9, 12, 13, 14]);
  const cache = new Map();
  let _manifest = null;

  function loadManifest() {
    if (!_manifest) {
      _manifest = fetch('../assets/characters/manifest.json').then((r) => {
        if (!r.ok) throw new Error('Không đọc được manifest (' + r.status + ')');
        return r.json();
      });
    }
    return _manifest;
  }
  function loadImg(src) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('Không tải được ảnh: ' + src));
      im.src = '../' + src;
    });
  }
  function loadChar(c, poses) {
    poses = poses || POSES;
    const key = c.id + '|' + poses.join(',');
    if (!cache.has(key)) {
      cache.set(key, Promise.all(poses.map((p) => loadImg(c.poses[p]))).then((arr) => {
        const out = {};
        poses.forEach((p, i) => { out[p] = arr[i]; });
        return out;
      }));
    }
    return cache.get(key);
  }
  // Vẽ sprite: (x, y) là giữa đáy khung (chân nhân vật), h là chiều cao khung.
  function drawChar(ctx, imgs, pose, x, y, h, flip) {
    const im = imgs && (imgs[pose] || imgs.idle);
    if (!im) return;
    const w = h * 0.75;
    ctx.save();
    ctx.translate(x, y);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, -h, w, h);
    ctx.restore();
  }
  function shadow(ctx, x, y, rx, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.35 : alpha;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function bar(ctx, x, y, w, h, frac, color, bg) {
    frac = Math.max(0, Math.min(1, frac));
    ctx.save();
    ctx.fillStyle = bg || 'rgba(8,10,22,.8)';
    ctx.beginPath();
    ctx.roundRect(x - 1, y - 1, w + 2, h + 2, (h + 2) / 2);
    ctx.fill();
    if (frac > 0) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, Math.max(h, w * frac), h, h / 2);
      ctx.fill();
    }
    ctx.restore();
  }
  function colorOf(c) { return EL_COLOR[c.element] || '#ffb347'; }
  function buildRoster(el, chars, onPick) {
    el.innerHTML = '';
    chars.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hero';
      b.dataset.id = c.id;
      b.innerHTML = '<img src="../' + c.poses.idle + '" alt="" loading="lazy">' +
        '<span class="hi"><b>' + c.name + '</b><small>' + c.element + ' · ' + c.weapon + '</small></span>' +
        (c.role === 'side' ? '<em class="side">Phụ</em>' : '');
      b.addEventListener('click', () => onPick(c, b));
      el.appendChild(b);
    });
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  return {
    POSES, EL_COLOR, RANGED_IDS, loadManifest, loadImg, loadChar, drawChar, shadow, bar,
    colorOf, buildRoster, clamp, rand, sleep,
  };
})();
