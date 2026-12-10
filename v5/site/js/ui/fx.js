// Find Jack 式闪动（方案 §8.5）：同一张图在「正常版」和「鬼影版」之间闪。
// 鬼影版：黑底，人物发白发光，亮度反过来但色相留着，柔光，往下拖的竖向拖影，胶片噪点，眼睛那种小黑点变成洞。
// 没给 ghostSrc 就用 canvas 从原图算，按图缓存。不依赖站里别的脚本（个人主页也直接引这一个文件）。
//
//   WW.ui.fx.ghost(target, {pattern:'blip'|'hold', ms, ghostSrc, ghostFrom}) → Promise
//     target：元素 / 选择器 / 元素数组。<img> 直接用；里面有 <img> 的用那张图；里面只有 <svg> 的先把 svg 画成图；纯文字的换成发白拖影的字。
//     blip：连闪 2–3 帧鬼影（每帧约 60–90ms）再回来；hold：停在鬼影版 ms（默认 500–1000 随机）再回来。安全模式下改成淡入淡出。
//     元素上的 data-ghost-src（美术给的鬼影版）/ data-ghost-from（用另一张图来算）也认。
//   WW.ui.fx.ghostAuto(target, {every:[min,max], hold:0.2}) → {stop()}：偶尔随机闪一下；选择器每次重新找，只闪看得见的。
//   WW.ui.fx.ghostAuto.stop(target?)：停掉对这个 target 的（不传就全停）。
//   WW.ui.fx.ghostUrl(src, {from}) → Promise<url|null>：只要算好的鬼影图。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const doc = root.document;
  const fx = (ui.fx = ui.fx || {});

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const safe = () => doc.documentElement.classList.contains('safe-mode') || !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------------------------------------------------------------- 算鬼影图
  const cache = new Map(); // key → Promise<url|null>
  function loadImage(src) {
    return new Promise((res) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => res(im.naturalWidth ? im : null);
      im.onerror = () => res(null);
      im.src = src;
    });
  }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  function ghostFromImage(im) {
    const MAXW = 640;
    const k = Math.min(1, MAXW / im.naturalWidth);
    const w = Math.max(8, Math.round(im.naturalWidth * k)), h = Math.max(8, Math.round(im.naturalHeight * k));
    const cv = doc.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(im, 0, 0, w, h);
    const id = c.getImageData(0, 0, w, h), d = id.data, n = w * h;
    const L = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      // 透明的地方当成浅灰底（svg 占位图、png 吉祥物）
      const a = d[p + 3] / 255;
      const r = d[p] * a + 200 * (1 - a), g = d[p + 1] * a + 200 * (1 - a), b = d[p + 2] * a + 200 * (1 - a);
      d[p] = r; d[p + 1] = g; d[p + 2] = b;
      L[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    }
    // 背景亮度：整张图亮度直方图里最多的那一档（边上常有暗角，不能只看四条边）
    const hist = new Float32Array(64);
    for (let i = 0; i < n; i += 2) hist[Math.min(63, (L[i] * 64) | 0)]++;
    let best = 0, bi = 32;
    for (let k = 0; k < 64; k++) { const v = hist[k] + 0.6 * ((hist[k - 1] || 0) + (hist[k + 1] || 0)); if (v > best) { best = v; bi = k; } }
    const bg = (bi + 0.5) / 64;
    const lightBg = bg > 0.28;
    // 每个像素：离背景越远越亮（人物发白），背景压成黑；浅底上的小黑点（眼睛、纽扣）变成洞；色相留一点
    const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const l = L[i];
      let v = lightBg ? smooth(0.09, 0.32, Math.abs(l - bg)) : smooth(bg + 0.04, bg + 0.45, l);
      // 四周压暗：鬼影版的人物浮在一片黑里
      const ix = i % w, iy = (i / w) | 0, rx = ix / w - 0.5, ry = iy / h - 0.5;
      v *= Math.max(0, 1 - 1.6 * (rx * rx + ry * ry));
      if (lightBg && l < 0.14) v = 0; // 洞
      // 亮度反过来：原来越暗的人物部分越亮
      v = Math.pow(v, 0.75) * (lightBg ? 0.62 + 0.38 * (1 - l) : 0.7 + 0.3 * l);
      const mx = Math.max(d[p], d[p + 1], d[p + 2], 1);
      const tint = 0.22;
      R[i] = 255 * v * (1 - tint + tint * d[p] / mx);
      G[i] = 255 * v * (1 - tint + tint * d[p + 1] / mx);
      B[i] = 255 * v * (1 - tint + tint * d[p + 2] / mx);
    }
    // 竖向拖影：每一列往下拖，衰减每列略有不同，拖出一条条的
    for (let x = 0; x < w; x++) {
      const decay = 0.9 + Math.random() * 0.075 + (Math.random() < 0.06 ? 0.02 : 0);
      let r = 0, g = 0, b = 0;
      for (let y = 0; y < h; y++) {
        const i = y * w + x;
        r = Math.max(R[i], r * decay); g = Math.max(G[i], g * decay); b = Math.max(B[i], b * decay);
        R[i] = Math.max(R[i], r * 0.6); G[i] = Math.max(G[i], g * 0.6); B[i] = Math.max(B[i], b * 0.6);
      }
    }
    for (let i = 0, p = 0; i < n; i++, p += 4) { d[p] = R[i]; d[p + 1] = G[i]; d[p + 2] = B[i]; d[p + 3] = 255; }
    c.putImageData(id, 0, 0);
    // 柔光：模糊一份叠上去
    const cv2 = doc.createElement('canvas'); cv2.width = w; cv2.height = h;
    const c2 = cv2.getContext('2d');
    c2.drawImage(cv, 0, 0);
    if ('filter' in c) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.5;
      c.filter = `blur(${Math.max(3, Math.round(w / 90))}px)`;
      c.drawImage(cv2, 0, 0);
      c.restore();
    }
    // 噪点
    const id2 = c.getImageData(0, 0, w, h), e = id2.data;
    for (let p = 0; p < e.length; p += 4) {
      const g = (Math.random() - 0.5) * 34;
      e[p] = e[p] + g; e[p + 1] = e[p + 1] + g; e[p + 2] = e[p + 2] + g;
    }
    c.putImageData(id2, 0, 0);
    return cv.toDataURL('image/jpeg', 0.86);
  }

  fx.ghostUrl = function (src, o = {}) {
    const from = o.from || src;
    if (!from) return Promise.resolve(null);
    const key = String(from);
    if (!cache.has(key)) {
      cache.set(key, (async () => {
        const im = await loadImage(from);
        if (!im) return null;
        try { const url = ghostFromImage(im); await loadImage(url); return url; } catch (e) { return null; }
      })());
    }
    return cache.get(key);
  };

  // ---------------------------------------------------------------- 目标
  function list(target) {
    if (!target) return [];
    if (typeof target === 'string') return Array.from(doc.querySelectorAll(target));
    if (target.nodeType === 1) return [target];
    return Array.from(target).filter((n) => n && n.nodeType === 1);
  }
  const visible = (n) => n.isConnected && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';

  // 每个元素一份状态：mode（img / svg / text）、鬼影图、叠在上面的层
  function prep(node, o) {
    let img = node.tagName === 'IMG' ? node : null;
    let svg = null;
    if (!img) img = node.querySelector('img');
    if (!img) svg = node.tagName === 'svg' ? node : node.querySelector('svg');
    if (img) {
      const gs = o.ghostSrc || img.dataset.ghostSrc || node.dataset.ghostSrc;
      const from = img.dataset.ghostFrom || node.dataset.ghostFrom;
      const src = img.currentSrc || img.src;
      const url = gs ? Promise.resolve(gs) : fx.ghostUrl(src, { from });
      return { mode: 'img', img, url };
    }
    if (svg) {
      const box = svg === node ? (svg.parentElement || node) : node;
      const cl = svg.cloneNode(true);
      const S = 256;
      cl.setAttribute('width', S); cl.setAttribute('height', S);
      let s = '';
      try { s = new XMLSerializer().serializeToString(cl); } catch (e) { s = ''; }
      const url = s ? fx.ghostUrl('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)) : Promise.resolve(null);
      return { mode: 'svg', box, url };
    }
    return { mode: 'text', box: node, url: Promise.resolve(null) };
  }

  function layerOn(st) {
    // 返回一个 setter(on) 用来开关鬼影
    if (st.mode === 'text' || !st.ghost) {
      const n = st.box || st.img;
      return (on) => n.classList.toggle('fx-ghost-text', on);
    }
    if (st.mode === 'svg') {
      const box = st.box;
      if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
      let lay = box.querySelector(':scope > .fx-gl');
      if (!lay) { lay = doc.createElement('img'); lay.className = 'fx-gl fx-gl-in'; lay.alt = ''; lay.setAttribute('aria-hidden', 'true'); box.append(lay); }
      lay.src = st.ghost;
      return (on) => { lay.classList.toggle('is-on', on); };
    }
    const img = st.img, par = img.parentElement;
    if (!par) return () => {};
    if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
    let lay = img._fxLayer;
    if (!lay || !lay.isConnected || lay.previousElementSibling !== img) {
      if (lay && lay.isConnected) lay.remove();
      lay = doc.createElement('img'); lay.className = 'fx-gl'; lay.alt = ''; lay.setAttribute('aria-hidden', 'true');
      img.after(lay); img._fxLayer = lay;
    }
    if (lay.getAttribute('src') !== st.ghost) lay.src = st.ghost;
    const cs = getComputedStyle(img);
    Object.assign(lay.style, {
      left: img.offsetLeft + 'px', top: img.offsetTop + 'px', width: img.offsetWidth + 'px', height: img.offsetHeight + 'px',
      objectFit: cs.objectFit, objectPosition: cs.objectPosition, borderRadius: cs.borderRadius,
      transform: cs.transform === 'none' ? '' : cs.transform, transformOrigin: cs.transformOrigin,
    });
    // 鬼影图可以是透明底的（小自习君那几张）：闪的那几帧把底下原来的图藏掉，不然两张叠着、原来的脸还透出来。
    // 安全模式是淡入淡出，原图留着
    return (on) => { lay.classList.toggle('is-on', on); img.style.visibility = on && !par.classList.contains('fx-soft') ? 'hidden' : ''; };
  }

  async function runOne(node, o) {
    if (node._fxBusy) return;
    node._fxBusy = true;
    try {
      const st = prep(node, o);
      st.ghost = await st.url;
      if (st.mode !== 'text' && !st.ghost) st.mode = 'text';
      const set = layerOn(st);
      const soft = safe();
      const host = st.mode === 'img' ? st.img.parentElement : st.box;
      host.classList.toggle('fx-soft', soft);
      const pattern = o.pattern || 'blip';
      if (soft) {
        // 安全模式：淡入、停一会、淡出，不硬切
        await sleep(20); set(true);
        await sleep(280 + Math.max(450, o.ms || (pattern === 'hold' ? rnd(500, 1000) : 300)));
        set(false); await sleep(300);
      } else if (pattern === 'hold') {
        set(true); await sleep(o.ms || rnd(500, 1000)); set(false);
      } else {
        const frames = 2 + (Math.random() < 0.5 ? 1 : 0);
        for (let i = 0; i < frames; i++) {
          set(true); await sleep(rnd(60, 90));
          set(false); if (i < frames - 1) await sleep(rnd(40, 70));
        }
      }
      host.classList.remove('fx-soft');
    } finally { node._fxBusy = false; }
  }

  fx.ghost = function (target, o = {}) {
    const nodes = list(target).filter(visible);
    if (WW.bus && WW.bus.emit) try { WW.bus.emit('ui:ghost-fx', { n: nodes.length, pattern: o.pattern || 'blip' }); } catch (e) { /* ignore */ }
    return Promise.all(nodes.map((n) => runOne(n, o)));
  };

  // ---------------------------------------------------------------- 偶尔自己闪
  const autos = new Set();
  fx.ghostAuto = function (target, o = {}) {
    const every = o.every || [6000, 16000];
    const h = { target, stopped: false, t: 0 };
    const tick = () => {
      if (h.stopped) return;
      if (!doc.hidden) {
        const nodes = list(target).filter(visible);
        if (nodes.length) {
          const pick = nodes[Math.floor(Math.random() * nodes.length)];
          const hold = Math.random() < (o.hold != null ? o.hold : 0.2);
          runOne(pick, { pattern: o.pattern || (hold ? 'hold' : 'blip'), ghostSrc: o.ghostSrc });
        }
      }
      h.t = setTimeout(tick, rnd(every[0], every[1]));
    };
    h.stop = () => { h.stopped = true; clearTimeout(h.t); autos.delete(h); };
    autos.add(h);
    // 提前把鬼影图算好（空闲时）
    const warm = () => list(target).forEach((n) => { try { prep(n, o); } catch (e) { /* ignore */ } });
    (root.requestIdleCallback || ((f) => setTimeout(f, 300)))(warm);
    h.t = setTimeout(tick, o.first != null ? o.first : rnd(every[0], every[1]));
    return h;
  };
  fx.ghostAuto.stop = function (target) {
    for (const h of [...autos]) if (target == null || h.target === target) h.stop();
  };
  fx.ghostAuto.count = () => autos.size;
})(window);
