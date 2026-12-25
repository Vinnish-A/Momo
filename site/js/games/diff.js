// 找不同（§19 G2，加上 2026-12-08 的改动）。两张她房间的静帧，盖住直播画面——她可以趁你看图的时候动。
// 便利贴每局都不一样（B 上是你发的第一句话，她的字）；另外三处从 SPOTS 里现挑，不挑上一局刚出过的。
// 第五处是椅子：B 里椅子上没有人。
//   第一次玩：椅子一开始就是空的，点到它就算赢。
//   找到过椅子以后：两张图里她都坐着，找齐前四处，B 里的她才在眼前不见了，那就是第五处。
//   提示前点到椅子：「找到了：椅子上没有人」→ 关掉 → 直播里椅子也空着 → 拍一拍 → 2 秒后她坐回来盯着你。
//   提示后点椅子或在 B 的椅子上停 2 秒：B 一下变成她的脸（贴得太近，眼睛不对）+ 一声 → 关掉 → 同上。
//   超时：不吓人。B 慢慢变成她坐在椅子上看着你，直播里椅子是空的，然后关掉。
(function (root) {
  'use strict';
  const WW = root.WW, G = WW.games, el = G._el, A = G.audio;
  G.css('wwg-css-diff', `
.wwg-diff .wwg-body{display:flex;gap:14px;align-items:center;justify-content:center;padding:12px 14px;background:var(--paper,#f4f5f7)}
.wwg-df-pic{position:relative;flex:1;min-width:0;max-width:calc((100% - 14px)/2);aspect-ratio:16/9;border-radius:6px;overflow:hidden;background:#111;box-shadow:0 0 0 1px var(--line-2,#d3d8de);cursor:crosshair;touch-action:manipulation}
.wwg-df-pic canvas{display:block;width:100%;height:100%}
.wwg-df-pic b{position:absolute;left:8px;top:6px;padding:1px 8px;border-radius:4px;background:rgba(255,255,255,.88);color:var(--ink,#1f2329);font-size:15px;pointer-events:none}
.wwg-df-loupe{position:absolute;width:190px;height:190px;border-radius:50%;box-shadow:0 0 0 3px #fff,0 6px 20px rgba(0,0,0,.35);pointer-events:none;z-index:5;overflow:hidden}
.wwg-df-loupe canvas{width:100%;height:100%}
.wwg-df-x{position:absolute;width:34px;height:34px;margin:-17px 0 0 -17px;pointer-events:none;color:#d14343;font:700 30px/34px sans-serif;text-align:center;text-shadow:0 0 3px #fff;animation:wwgFade .9s ease-out forwards}
@keyframes wwgFade{0%{opacity:1;transform:scale(.7)}30%{transform:scale(1)}100%{opacity:0}}
.wwg-df-dots{display:inline-flex;gap:6px;align-items:center}
.wwg-df-dots i{width:14px;height:14px;border-radius:50%;border:2px solid var(--accent,#3c6e91);display:inline-block}
.wwg-df-dots i.on{background:var(--accent,#3c6e91)}
.wwg-df-time{width:min(260px,30vw);height:8px;border-radius:4px;background:var(--paper-4,#e3e6ea);overflow:hidden}
.wwg-df-time i{display:block;height:100%;background:var(--accent,#3c6e91);transition:width 1s linear}
.wwg-df-time.low i{background:#d9822b}
.wwg-diff .wwg-foot{gap:18px;flex-wrap:wrap}
@media (max-width:759px){.wwg-diff .wwg-body{flex-direction:column;gap:10px;padding:8px}.wwg-df-pic{max-width:100%;width:100%;flex:none}}
`);


  // 静帧上能动手脚的地方，坐标是 1600×900。都在原图上改，不另画图。shape 是要改的那一块，hit 是点中的范围
  const paint = (c, pts, color, mode, alpha) => {
    c.save(); c.globalCompositeOperation = mode; c.globalAlpha = alpha; c.fillStyle = color;
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); c.restore();
  };
  const patch = (c, [sx, sy, sw, sh], [x, y, w, h]) => c.drawImage(c.canvas, sx, sy, sw, sh, x, y, w, h);
  const BOOKS = [
    { shape: [[1405, 89], [1427, 89], [1413, 215], [1386, 215]], color: '#3f8f6a' },
    { shape: [[1427, 74], [1456, 74], [1447, 214], [1420, 214]], color: '#a04038' },
    { shape: [[1485, 89], [1511, 89], [1505, 215], [1478, 215]], color: '#a8683a' },
  ];
  const SPOTS = {
    cup: () => null, curtain: () => null, clock: () => null,   // 这三样画在静帧和表盘上
    photo: () => ({ hit: [960, 135, 158, 97], edit(c) {        // 拍立得挪了地方
      const im = document.createElement('canvas'); im.width = 62; im.height = 72;
      im.getContext('2d').drawImage(c.canvas, 965, 158, 62, 72, 0, 0, 62, 72);
      patch(c, [1030, 126, 62, 72], [965, 158, 62, 72]);
      c.drawImage(im, 1052, 142);
    } }),
    book: () => {                                              // 架子上一本书换了颜色
      const b = BOOKS[Math.floor(Math.random() * BOOKS.length)];
      const xs = b.shape.map((q) => q[0]);
      return { hit: [Math.min(...xs), 74, Math.max(...xs) - Math.min(...xs), 141], edit: (c) => paint(c, b.shape, b.color, 'color', 0.9) };
    },
    frame: () => ({ hit: [1200, 145, 54, 69], edit: (c) => patch(c, [1210, 217, 44, 12], [1205, 150, 44, 58]) }),   // 相框里的照片没了
    lamp: () => ({ hit: [1017, 246, 170, 178], edit: (c) => paint(c, [[1032, 300], [1050, 299], [1072, 270], [1180, 318], [1187, 335], [1160, 380], [1110, 414], [1080, 424], [1065, 422], [1059, 412]], '#4f8a8c', 'color', 0.8) }),
    stack: () => ({ hit: [11, 636, 286, 150], edit: (c) => paint(c, [[62, 651], [297, 636], [287, 721], [11, 741]], '#8f4038', 'color', 0.9) }),
    screen: () => ({ hit: [1285, 357, 290, 323], edit: (c) => paint(c, [[1299, 359], [1580, 403], [1542, 680], [1276, 574]], '#07080b', 'source-over', 0.94) }),   // 显示器黑了
  };

  G._def('diff', async function (g) {
    const o = g.opts;
    const light = o.light || G.light();
    const meta = await fetch(G.asset('img/games/games.json')).then((r) => r.json()).catch(() => null);
    const [imA, imB, imH] = await Promise.all(['A', 'B', 'Bher'].map((k) => G.loadImg(G.asset(`img/games/diff_${k}_${light}.jpg`))));
    if (!meta || !imA || !imB || !imH) return { result: 'quit', detail: { error: 'assets', silent: true } };
    const W = imA.naturalWidth, H = imA.naturalHeight;
    const st = G.st();
    const again = !!WW.store.get('diff-chair', false);           // 椅子那一处他早就知道了
    let empty = !again;                                         // B 里的椅子现在空不空
    const last = WW.store.get('diff-spots', []);
    const pool = Object.keys(SPOTS).filter((k) => !last.includes(k));
    const picks = Array.from({ length: 3 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const spots = Object.fromEntries(picks.map((k) => [k, SPOTS[k]()]));
    // B 的底图：杯子和窗帘，没挑中的照 A 贴回去；其余的现改
    const bake = (im) => {
      const cv = el('canvas', { width: W, height: H }), c = cv.getContext('2d');
      c.drawImage(im, 0, 0, W, H);
      for (const k of ['cup', 'curtain']) {
        const [x, y, w, h] = meta.regions[k], q = [Math.floor(x * W) - 8, Math.floor(y * H) - 8, Math.ceil(w * W) + 16, Math.ceil(h * H) + 16];
        c.drawImage(picks.includes(k) ? imB : imA, ...q, ...q);
      }
      for (const k of picks) spots[k]?.edit(c);
      return cv;
    };
    const first = String(o.firstMsg || st.firstMsg || '').trim() || G.myName();

    const P = g.open({ title: '找不同', minW: 1340, minH: 610 });
    P.setInfo('');
    // 吓人那一下用的脸：美术的静帧优先；没有就趁面板盖着画面，让舞台现渲一张（贴得太近、眼睛全黑、黑色眼泪）；再没有用自己渲好的
    const scareP = o.darkroom ? null : (async () => {
      const im = await G.firstImg(o.scare || G.config.scare);
      if (im) return im;
      if (g.has('renderStill')) {
        try {
          const url = await g.S('renderStill', { shot: 'close', scare: { eyes: g.safe() ? 'void' : 'real', tears: true }, stare: true, cold: true, width: 1280, height: 720 });
          const im2 = url && await G.loadImg(url);
          if (im2) return im2;
        } catch (e) { /* ignore */ }
      }
      return G.loadImg(G.asset(`img/games/face_${light}.jpg`));
    })();
    await Promise.race([scareP, new Promise((r) => setTimeout(r, 2500))]);
    g.check();
    // 第四幕椅子空着的时候开的：她本来就不在，玩完也不回来，回来由剧情演
    const gone = !!WW.director.herAway;
    // 面板盖住画面以后她就不在椅子上了；结束后回来
    g.S('hideHer', true);
    // 后手里她自己回到椅子上；中途退出时随面板一起恢复
    let herBack = false, figOn = false, away = false;
    // 椅子空着给人看见的那几秒：告诉导演她不在画面里（常驻静音），她回来就撤
    const setAway = (on) => { on = !!on; if (on === away) return; away = on; try { if (WW.director) WW.director.herAway = on; } catch (e) { /* ignore */ } };
    g.onEnd(() => {
      if (figOn) WW.stage?.figures?.(0);
      if (gone) return;
      setAway(false);
      if (herBack) return;
      WW.stage?.hideHer?.(false);
    });

    // ---- 画布
    const mk = (label) => {
      const cv = el('canvas', { width: W, height: H });
      const box = el('div', { class: 'wwg-df-pic' }, cv, el('b', { text: label }));
      return { box, cv, c: cv.getContext('2d') };
    };
    const pa = mk('A'), pb = mk('B');
    P.body.append(pa.box, pb.box);
    // 字体（手写）先等它
    try { await Promise.race([document.fonts?.load?.('40px "WW Hand"') || 0, new Promise((r) => setTimeout(r, 1200))]); } catch (e) { /* ignore */ }

    const dots = el('span', { class: 'wwg-df-dots' }, ...[0, 1, 2, 3, 4].map(() => el('i')));
    const tbar = el('span', { class: 'wwg-df-time' }, el('i', { style: { width: '100%' } }));
    const label = el('span', { html: '哪儿不对劲？' });
    P.setFoot(el('div', { style: { display: 'contents' } }, label, dots, tbar));

    // ---- 画：静帧 + 钟（A 停在另一个时间，B 是现在）+ 便利贴（和直播画面右下角那张一样）
    const now0 = new Date(2026, 0, 1, light === 'night' ? 20 : 16, 38);   // 墙上的钟跟天色走，不是玩家的钟
    const shownAt = performance.now();
    const aTime = new Date(now0.getTime() + (120 + Math.random() * 420) * 60000);
    const col = meta.colors?.[light] || { hand: '#2a2a2a', second: '#a03030' };
    function clock(c, d, live) {
      const cx = meta.clock.cx * W, cy = meta.clock.cy * H, r = meta.clock.r * W * 0.88;
      const h = d.getHours() % 12, m = d.getMinutes(), s = d.getSeconds();
      const hand = (ang, len, wdt, color) => { c.save(); c.translate(cx, cy); c.rotate(ang); c.strokeStyle = color; c.lineWidth = wdt; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, len * 0.16); c.lineTo(0, -len); c.stroke(); c.restore(); };
      hand(((h + m / 60) / 12) * Math.PI * 2, r * 0.52, r * 0.085, col.hand);
      hand(((m + s / 60) / 60) * Math.PI * 2, r * 0.78, r * 0.06, col.hand);
      if (live) hand((s / 60) * Math.PI * 2, r * 0.84, r * 0.025, col.second);
      c.fillStyle = col.hand; c.beginPath(); c.arc(cx, cy, r * 0.06, 0, Math.PI * 2); c.fill();
    }
    const liveLines = (() => {
      const rows = [...document.querySelectorAll('#player .ov-sticky .ln')].map((ln) => ({ text: ln.textContent.trim(), done: ln.classList.contains('is-done'), plain: ln.classList.contains('plain') })).filter((x) => x.text);
      return rows.length ? rows.slice(0, 4) : [{ text: '背单词50个' }, { text: '刷两套题' }, { text: '等你来', done: true }];
    })();
    const notes = {};
    function note(c, which) {
      const sc = 1.3;
      const w = 0.175 * W * sc, fs = 0.0172 * W * sc, pad = 0.015 * W * sc;
      c.save();
      c.font = `${fs}px "WW Hand", "Kaiti SC", KaiTi, cursive`;
      // 内容
      let lines;
      if (which === 'B') {
        const chars = [...first]; const per = Math.max(4, Math.floor((w - pad * 2) / (fs * 0.98)));
        lines = []; for (let i = 0; i < chars.length && lines.length < 4; i += per) lines.push({ text: chars.slice(i, i + per).join(''), plain: true });
      } else lines = liveLines;
      const lh = fs * 1.34;
      const h = pad * 2 + lines.length * lh + fs * 0.1;
      const x = W * (1 - 0.024) - w, y = H * (1 - 0.052) - h;
      notes[which] = [x / W, y / H, w / W, h / H];
      c.translate(x + w * 0.8, y + h); c.rotate(-1.2 * Math.PI / 180); c.translate(-(x + w * 0.8), -(y + h));
      c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = fs * 0.9; c.shadowOffsetY = fs * 0.3;
      c.fillStyle = '#f3efd6'; c.fillRect(x, y, w, h);
      c.shadowColor = 'transparent';
      c.fillStyle = 'rgba(222,226,230,.75)'; c.save(); c.translate(x + w / 2, y); c.rotate(3 * Math.PI / 180); c.fillRect(-w * 0.17, -fs * 0.42, w * 0.34, fs * 0.84); c.restore();
      c.fillStyle = '#36383b'; c.strokeStyle = '#4a4d52'; c.lineWidth = fs * 0.07; c.textBaseline = 'top';
      lines.forEach((ln, i) => {
        const ty = y + pad + i * lh;
        let tx = x + pad;
        if (!ln.plain) {
          const b = fs * 0.72; c.strokeRect(tx, ty + fs * 0.2, b, b);
          if (ln.done) { c.beginPath(); c.moveTo(tx + b * 0.15, ty + fs * 0.2 + b * 0.5); c.lineTo(tx + b * 0.42, ty + fs * 0.2 + b * 0.82); c.lineTo(tx + b * 1.05, ty + fs * 0.05); c.stroke(); }
          tx += b + fs * 0.4;
        }
        c.fillText(ln.text, tx, ty);
      });
      c.restore();
    }
    const found = new Set();
    const bEmpty = bake(imB), bHer = bake(imH), bSame = again && bake(imA);
    let bAlpha = 0, zoom = null, face = null;
    function regionOf(k, isB) {
      if (k === 'note') return notes[isB ? 'B' : 'A'];
      if (!spots[k]) return meta.regions[k];
      const [x, y, w, h] = spots[k].hit;
      return [x / W, y / H, w / W, h / H];
    }
    function ring(c, k, color) {
      const r = regionOf(k, c === pb.c);
      c.save(); c.strokeStyle = color || 'rgba(60,110,145,.95)'; c.lineWidth = W * 0.004; c.setLineDash([]);
      c.beginPath(); c.ellipse((r[0] + r[2] / 2) * W, (r[1] + r[3] / 2) * H, r[2] / 2 * W * 1.04, r[3] / 2 * H * 1.04, 0, 0, Math.PI * 2); c.stroke(); c.restore();
    }
    function draw() {
      const now = new Date(+now0 + performance.now() - shownAt);
      // A
      const same = !picks.includes('clock');
      pa.c.drawImage(imA, 0, 0, W, H); clock(pa.c, same ? now : aTime, same); note(pa.c, 'A');
      // B
      const cb = pb.c;
      cb.save();
      if (zoom) { const k = zoom.k; const r = meta.regions.chair; const fx = (r[0] + r[2] / 2) * W, fy = (r[1] + r[3] * 0.45) * H; cb.translate(fx, fy); cb.scale(1 + k * 1.1, 1 + k * 1.1); cb.translate(-fx, -fy); }
      cb.drawImage(empty ? bEmpty : bSame, 0, 0, W, H);
      if (bAlpha > 0) { cb.globalAlpha = bAlpha; cb.drawImage(bHer, 0, 0, W, H); cb.globalAlpha = 1; }
      clock(cb, now, true); note(cb, 'B');
      cb.restore();
      if (face) {
        const fw = face.naturalWidth, fh = face.naturalHeight, s = Math.max(W / fw, H / fh) * 1.08;
        cb.fillStyle = '#000'; cb.fillRect(0, 0, W, H);
        cb.drawImage(face, (W - fw * s) / 2, (H - fh * s) / 2 - H * 0.04, fw * s, fh * s);
      }
      for (const k of found) { ring(pa.c, k); if (!face && !zoom) ring(cb, k); }
    }
    draw();
    g.every(1000, () => { if (!zoom && !face) draw(); });

    // ---- 放大镜（鼠标悬停）
    const loupe = el('div', { class: 'wwg-df-loupe', hidden: true }, el('canvas', { width: 380, height: 380 }));
    const lc = loupe.querySelector('canvas').getContext('2d');
    function showLoupe(p, e) {
      const r = p.cv.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
      if (nx < 0 || ny < 0 || nx > 1 || ny > 1 || face) { loupe.hidden = true; return; }
      if (loupe.parentNode !== p.box) p.box.append(loupe);
      loupe.hidden = false;
      loupe.style.left = (e.clientX - r.left - 95) + 'px'; loupe.style.top = (e.clientY - r.top - 95) + 'px';
      const zoomK = 2.4, sw = 380 / zoomK * (W / (r.width * (380 / 190)));
      const sx = nx * W - sw / 2, sy = ny * H - sw / 2;
      lc.clearRect(0, 0, 380, 380); lc.drawImage(p.cv, sx, sy, sw, sw, 0, 0, 380, 380);
    }

    // ---- 计时、提示
    const T = o.seconds || (o.assist ? 72 : 56) + (again ? 20 : 0), HINT = o.hintAt || (o.assist ? 24 : 36);
    let t = 0, hinted = false, over = false;
    const tick = () => {
      if (over || !g.alive) return;
      // 等她消失的这一拍不扣玩家的时间。
      if (!empty && found.size === ORDER.length - 1) return;
      t++;
      tbar.firstChild.style.width = Math.max(0, (1 - t / T) * 100) + '%';
      tbar.classList.toggle('low', T - t <= 15);
      P.setInfo(`剩${Math.max(0, T - t)}秒`);
      if (t === HINT && !found.has('chair')) { hinted = true; g.round(2, { hint: 'chair' }); A.synth.soft('tick').then((b) => A.play(b, { gain: -6 })); }
      if (t >= T) timeout();
    };

    // ---- 点
    const ORDER = ['note', ...picks, 'chair'];
    let resolveEnd;
    const ended = new Promise((r) => { resolveEnd = r; });
    function hitTest(nx, ny, isB) {
      for (const k of ORDER) {
        if (found.has(k) || (k === 'chair' && !empty)) continue;
        const r = regionOf(k, isB);
        const pad = 0.012;
        if (nx >= r[0] - pad && nx <= r[0] + r[2] + pad && ny >= r[1] - pad && ny <= r[1] + r[3] + pad) {
          // 椅子的框和她的身体重叠：A 上点她的身体也算
          return k;
        }
      }
      return null;
    }
    // 先看过 B，再回到 A 找线索时，B 里的椅背上才多出人影。再回去看，它还在。
    let inspectedB = false;
    const glanceAway = () => {
      if (!inspectedB || !empty || !found.size || over || g.safe() || bAlpha >= 0.36) return;
      inspectedB = false;
      bAlpha += 0.18;
      draw();
    };
    g.on(pb.cv, 'pointerenter', () => { inspectedB = true; });
    g.on(pa.cv, 'pointerenter', glanceAway);
    g.onResume(glanceAway);
    function updDots() { [...dots.children].forEach((d, i) => d.classList.toggle('on', i < found.size)); }
    const onClick = (p, isB) => (e) => {
      if (over || !g.alive) return;
      const r = p.cv.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
      if (isB) inspectedB = true;
      else glanceAway();
      const k = hitTest(nx, ny, isB);
      if (!k) {
        const x = el('div', { class: 'wwg-df-x', text: '×', style: { left: (e.clientX - r.left) + 'px', top: (e.clientY - r.top) + 'px' } });
        p.box.append(x); setTimeout(() => x.remove(), 950);
        A.synth.soft('wrong').then((b) => A.play(b, { gain: -10 }));
        return;
      }
      found.add(k); updDots();
      g.detail.found = [...found];
      A.synth.ding(k === 'chair' ? 990 : 1320).then((b) => A.play(b, { gain: -8 }));
      g.round(1, { found: k, n: found.size });
      if (k === 'chair') { chair(hinted ? 'scare' : 'quiet', 'click'); return; }
      draw();
      if (again && found.size === ORDER.length - 1) g.later(1300, vanish);
      if (found.size === 1) g.later(1500, () => { if (g.present('芝士焗饭')) g.viewer('芝士焗饭', '找不同，这个我熟'); });
    };
    // 前四处找齐了，还差一处。画面一跳，B 里坐着的她没了
    function vanish() {
      if (over) return;
      empty = true;
      loupe.hidden = true;
      WW.audio?.corrupt?.('jerk');
      A.synth.tap().then((b) => A.play(b, { close: true, pan: 0.0001, gain: 2 }));
      A.vibrate(40);
      g.shake(pb.box);
      draw();
    }
    pa.cv.addEventListener('click', onClick(pa, false));
    pb.cv.addEventListener('click', onClick(pb, true));
    // 悬停：放大镜；提示以后，在 B 的椅子上停 2 秒
    let hoverT = 0, hoverOn = false;
    const onMove = (p, isB) => (e) => {
      if (e.pointerType === 'mouse') showLoupe(p, e);
      if (!isB || !hinted || !empty || over || found.has('chair')) return;
      const r = p.cv.getBoundingClientRect(); const c = meta.regions.chair;
      const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
      const inside = nx > c[0] && nx < c[0] + c[2] && ny > c[1] && ny < c[1] + c[3];
      if (inside && !hoverOn) { hoverOn = true; hoverT = g.now(); }
      if (!inside) hoverOn = false;
      if (inside && g.now() - hoverT > 2000) { found.add('chair'); updDots(); g.detail.found = [...found]; chair('scare', 'hover'); }
    };
    pa.cv.addEventListener('pointermove', onMove(pa, false));
    pb.cv.addEventListener('pointermove', onMove(pb, true));
    for (const p of [pa, pb]) p.cv.addEventListener('pointerleave', () => { loupe.hidden = true; if (p === pb) hoverOn = false; });
    // 停着不动也要算（pointermove 不来）
    g.every(120, () => { if (hoverOn && hinted && !over && !found.has('chair') && g.now() - hoverT > 2000) { found.add('chair'); updDots(); chair('scare', 'hover'); } });

    // ---- 三种结局
    async function chair(path, how) {
      if (over) return; over = true;
      WW.store.set('diff-chair', true);
      loupe.hidden = true;
      const scareImg = path === 'scare' ? scareP : null;
      if (path === 'quiet' || how === 'click') g.toast('找到了：椅子上没有人', 'ok', 1700, pb.box);
      draw();
      if (path === 'scare' && o.darkroom) {
        // 安静两秒，刚刚圈出的空椅上已经坐了人。
        await g.sleep(1800);
        bAlpha = 1; draw();
        A.synth.tap().then(b => { if (g.alive) A.play(b, { gain: -12 }); });
        await g.sleep(1100);
      } else if (path === 'scare') {
        // 点了：B 慢慢往椅子推近（你在盯着它看），然后一下变成她的脸
        if (how === 'click') {
          const t0 = g.now();
          await new Promise((res) => { const f = () => { const k = Math.min(1, (g.now() - t0) / 1700); zoom = { k: k * k * (3 - 2 * k) }; draw(); if (k < 1 && g.alive) requestAnimationFrame(f); else res(); }; f(); });
        }
        face = await scareImg; zoom = null;
        draw();
        A.scare({ gain: g.safe() ? -16 : -5 });
        g.shake(P.root);
        g.round(3, { scare: true });
        await g.sleep(g.safe() ? 900 : 750);
      } else {
        await g.sleep(1900);
      }
      resolveEnd({ result: 'win', detail: { found: [...found], path, how } });
    }
    async function timeout() {
      if (over) return; over = true;
      const initial = bAlpha;
      loupe.hidden = true;
      label.innerHTML = '<b>时间到</b>';
      // 不吓人：B 慢慢变成她坐在椅子上，看着你
      const t0 = g.now();
      await new Promise((res) => { const f = () => { const k = Math.min(1, (g.now() - t0) / 3200); bAlpha = initial + (1 - initial) * k; draw(); if (k < 1 && g.alive) requestAnimationFrame(f); else res(); }; f(); });
      g.round(3, { timeout: true });
      await g.sleep(3400);
      const idle = g.inputs === 0;   // 开始以后一下都没动过：算没理，不算输
      resolveEnd({ result: idle ? 'quit' : 'lose', detail: { found: [...found], path: 'timeout', ignored: idle } });
    }

    await g.intro({ title: '找不同', rules: `两张图有<b>5</b>处不同。${again ? '全找出来' : '点出最不对劲的那一处'}。限时${T}秒。`, go: '开始' });
    // 一秒一跳；切走时不跳（g.every 暂停时不跑）
    WW.store.set('diff-spots', picks);
    g.every(1000, tick);
    P.setInfo(`剩${T}秒`);

    const res = await g.wait(ended);
    g.detail = res.detail;
    // ---- 后手（面板收掉，在直播画面里，至少 8 秒）
    const why = res.detail.ignored ? 'ignored' : res.detail.path;
    g.closePanel();
    g.declare(res.result, why);
    if (res.detail.path === 'quiet' || res.detail.path === 'scare') {
      // 找到了：直播里椅子也是空的，空了很久；有人拍了拍你；再看，她已经坐回去了，正看着你
      // 她不在画面里：常驻全都停嘴，谁也不问「人呢」，等她回来（motives §2；director 的 herAway 管静音）
      g.S('hideHer', true);
      if (!gone) setAway(true);
      await g.sleep(6400);
      const name = G.myName();
      try { WW.ui?.chat?.system?.(`寞寞 拍了拍 ${name}`, { kind: 'pat' }); } catch (e) { /* ignore */ }
      A.synth.tap().then((b) => A.play(b, { close: true, pan: Math.random() < 0.5 ? -0.85 : 0.85, gain: 2 }));
      A.vibrate(40);
      await g.sleep(1800);
      if (gone) return Object.assign(res, { reason: why });
      try { WW.audio?.corrupt?.('jerk'); } catch (e) { /* ignore */ }   // 同一帧：她已经坐回去了
      g.S('headTo', 'camera', { ms: 0, blink: false });
      g.S('hideHer', false); herBack = true;
      setAway(false);
      g.S('stareFace', true, 'stare');
      await g.sleep(4200);
      g.S('stareFace', false);
      g.S('headTo', null);
    } else {
      // 时间到：她回到椅子上看着你，可房间里还有一处不一样——左边角落站着一个人
      try { WW.audio?.corrupt?.('jerk'); } catch (e) { /* ignore */ }
      if (!gone) { g.S('headTo', 'camera', { ms: 0, blink: false }); g.S('hideHer', false); herBack = true; }
      if (g.has('figures')) { g.S('figures', 1, { preset: 'corner1' }); figOn = true; }
      // 弹幕不指出角落里的人（审计 C2：弹幕不替画面解说）
      await g.sleep(8200);
      g.S('glitch', 'hiccup', 260);
      try { WW.audio?.glitch?.('hiccup', 260); } catch (e) { /* ignore */ }
      if (figOn) { g.S('figures', 0); figOn = false; }
      await g.sleep(1800);
      g.S('headTo', null);
    }
    return Object.assign(res, { reason: why });
  });
})(window);
