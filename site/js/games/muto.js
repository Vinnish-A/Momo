// 一二三木头人（§19 G1）。直播画面不盖住：一条互动条压在画面下沿（手机在画面下面）。
// 她背过身数数时按住「前进」（或者动鼠标）把纸人往她桌子那边推；她一回头，鼠标、键盘、手指都不能动。
// 开场：她一句话说清楚 → 倒数「三、二、一」（她念、条上大字、钟摆一声）→「闭上眼睛」（画面暗、屋里几乎没声音，她趁这时候转过去）。
// 第 1 轮正常，回头有点得意；第 2 轮一下子转过来，头拧过了头（corrupt overturn），你定着的时候纸人自己往前挪了一步；
// 第 3 轮数得又慢又低，「二」变成机器的声音，条上的数字跳过去，没到「三」她就贴在镜头上，真眼睛，8 秒没有声音，纸人已经在她桌前。
// 然后「该你了」：按住 = 闭眼数，听见椅子和越来越近的脚步；松开 = 睁眼，她一次比一次近（approach 三格 + 咯咯 1→3）；第四次她在写字，纸人不见了。
(function (root) {
  'use strict';
  const WW = root.WW, G = WW.games, el = G._el, A = G.audio;
  G.css('wwg-css-muto', `
.wwg-muto .wwg-body{flex:none;height:150px;background:linear-gradient(180deg,#fbfcfd,#f3f5f7)}
.wwg-muto .wwg-intro{gap:8px;padding:10px 16px}
.wwg-muto .wwg-intro .k{display:none}
@media (max-width:759px){.wwg-muto .wwg-body{height:236px}.wwg-muto .wwg-intro p{font-size:16px;line-height:1.55}}
.wwg-muto .wwg-body{--rail:112px}
@media(max-width:759px){.wwg-muto .wwg-body{--rail:144px}}
.wwg-mt-track{position:absolute;left:44px;right:84px;top:var(--rail);height:0;border-top:2px dashed #c9d0d8}
.wwg-mt-goal{position:absolute;right:16px;top:calc(var(--rail) - 32px);width:62px;text-align:center;font-size:13px;color:var(--ink-3,#8a919c)}
.wwg-mt-goal img{display:block;width:44px;height:44px;margin:0 auto 2px;border-radius:50%;box-shadow:0 0 0 2px #fff,0 0 0 3px var(--line-2,#d3d8de)}
.wwg-mt-fig{position:absolute;top:calc(var(--rail) - 40px);width:44px;height:66px;margin-left:-22px;transition:left .12s linear;filter:drop-shadow(0 2px 2px rgba(0,0,0,.12))}
.wwg-mt-fig img{position:absolute;left:11px;top:2px;width:22px;height:22px;border-radius:50%;object-fit:cover}
.wwg-mt-fig.is-hit svg path{stroke:#d14343}
.wwg-mt-fig.is-back{transition:left .5s cubic-bezier(.3,.7,.3,1)}
.wwg-mt-stat{position:absolute;left:0;right:0;top:6px;text-align:center;font-size:clamp(22px,2.4vw,30px);font-weight:700;letter-spacing:.08em;color:var(--ink,#1f2329);pointer-events:none}
.wwg-mt-stat.is-freeze{color:var(--live,#d9473a)}
.wwg-mt-stat small{display:block;font-size:15px;font-weight:400;letter-spacing:.02em;color:var(--ink-3,#8a919c)}
.wwg-mt-det{position:absolute;left:50%;top:84px;transform:translateX(-50%);display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border:2px solid #d14343;border-radius:4px;
  background:rgba(255,255,255,.92);color:#d14343;font:700 20px/1 var(--mono,monospace);letter-spacing:.1em;pointer-events:none}
.wwg-mt-det i{width:10px;height:10px;border-radius:50%;background:#d14343;animation:wwgBlink .5s steps(1) infinite}
@keyframes wwgBlink{50%{opacity:.2}}
.wwg-mt-go{min-width:180px;height:50px;font-size:19px}
.wwg-muto[data-phase="freeze"] .wwg-mt-go{background:#a9bccb;border-color:#a9bccb}
.wwg-mt-go.is-held{background:#2f5b7c;transform:translateY(1px)}
.wwg-mt-go[disabled]{background:#a9bccb;border-color:#a9bccb;opacity:1}
.wwg-mt-eyes{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#f8f9fa;z-index:15;text-align:center;padding:10px 18px}
.wwg-mt-eyes p{margin:0;font-size:clamp(19px,2vw,24px);font-weight:600;color:var(--ink,#1f2329);letter-spacing:.04em}
.wwg-mt-eyes .wwg-btn{height:52px;min-width:160px;font-size:20px}
.wwg-mt-eyes.dark{background:#07080b;transition:none}
.wwg-mt-eyes.dark p{color:#c8d0db;font-size:clamp(22px,2.4vw,30px);letter-spacing:.2em;font-weight:500}
.wwg-mt-stat.is-big{top:12px;font-size:clamp(54px,7vw,76px);line-height:1.05;letter-spacing:.02em}
.wwg-mt-fig.is-self{transition:left .09s steps(1)}
.wwg-mt-fig.is-jump{transition:none}
.wwg-mt-go.is-hint{animation:wwgMtHint 1s ease-in-out infinite}
@keyframes wwgMtHint{50%{box-shadow:0 0 0 6px rgba(60,110,145,.25)}}
.wwg-muto.is-aside{opacity:.15;transform:translateY(30%);transition:opacity .12s,transform .18s;pointer-events:none}
.wwg-muto.is-back{transition:opacity .35s,transform .35s}
body.wwg-mt-big #player-slot{z-index:2147483000!important}
.wwg-mt-bigbg{position:fixed;inset:0;background:#000;z-index:2147482999;pointer-events:none}
.wwg-muto .wwg-intro{padding:10px 18px;gap:8px}
.wwg-muto .wwg-intro h3{font-size:24px}
.wwg-muto .wwg-intro p{font-size:16px}
.wwg-muto .wwg-intro .k{display:none}
`);
  // 纸人（白纸剪的，头的位置放你的头像）
  const FIG = '<svg viewBox="0 0 44 66" width="44" height="66"><path d="M22 1a12 12 0 1 1 0 24a12 12 0 1 1 0-24z M14 27h16l3 3 9 9-3 3-8-6 1 12 4 16h-6l-5-14-5 14h-6l4-16 1-12-8 6-3-3 9-9z" fill="#fff" stroke="#9aa3ad" stroke-width="1.4" stroke-linejoin="round"/></svg>';

  // 3D 版（js/games/vr/muto3d.js，第一人称在她屋里）：WebGL 不行、太慢、减少动态效果、?vr=0 时返回 null，走下面原来的 2D
  G.vrImport = G.vrImport || ((p) => import(G.asset(p) + '?v=1').catch((e) => { console.warn('[vr]', e); return null; }));
  G._def('muto', async function (g) {
    if (!g.opts.flat) { const m = await G.vrImport('js/games/vr/muto3d.js'); const r = m && (await m.play(g)); if (r) return r; }
    const o = g.opts;
    const P = g.open({ title: '一二三木头人', mode: 'strip', maxW: 760 });
    g.panel.root.style.zIndex = 70;   // 在直播画面上，但别压住别的弹窗
    const body = P.body;
    const track = el('div', { class: 'wwg-mt-track' });
    const goal = el('div', { class: 'wwg-mt-goal' }, el('img', { src: G.avatarOf('寞寞', 'her'), alt: '' }), '寞寞');
    const fig = el('div', { class: 'wwg-mt-fig', html: FIG });
    fig.append(el('img', { src: G.myAvatar(), alt: '' }));
    const stat = el('div', { class: 'wwg-mt-stat' });
    body.append(track, goal, fig, stat);
    const go = el('button', { class: 'wwg-btn wwg-mt-go', type: 'button', text: '按住前进' });
    const hint = el('span', { text: '空格键也行', style: { fontSize: '15px', color: 'var(--ink-3,#8a919c)' } });
    P.setFoot(el('div', { style: { display: 'flex', alignItems: 'center', gap: '14px' } }, go, !matchMedia('(pointer: coarse)').matches ? hint : null));

    let ceiling = 0, prog = 0, _phase = 'idle', held = false, keyHeld = false, lastPt = null, movedNow = false, frozenAt = 0, grace = 200;
    const moved = [false, false, false];
    // phase 也写在面板上（data-phase），方便测试和调试
    Object.defineProperty(g, 'phase', { get: () => _phase });
    const setPhase = (p) => { _phase = p; g.panel.root.dataset.phase = p; };
    const setStat = (t, sub, freeze) => { stat.innerHTML = ''; stat.append(t); if (sub) stat.append(el('small', { text: sub })); stat.classList.toggle('is-freeze', !!freeze); };
    const place = () => {
      const tr = track.getBoundingClientRect(), br = body.getBoundingClientRect();
      fig.style.left = (tr.left - br.left + tr.width * Math.min(1, prog)) + 'px';
    };
    place();
    g.panel.onLayout = () => requestAnimationFrame(place);

    // ---- 输入：数数的时候前进，定住的时候任何动静都算动
    // 进出全屏 / 窗口变了的那一下：排版跳了，指针「动了」不算（Esc 退出全屏不算输）
    const shifting = () => !!(G.fs && G.fs.settling && G.fs.settling());
    const detect = () => {
      if (_phase !== 'freeze' || g.now() - frozenAt < grace || movedNow || shifting()) return;
      movedNow = true;
    };
    const down = (e) => {
      if (e.target === P.quitBtn) return;
      if (_phase === 'freeze') { detect(); return; }
      if (e.target === go || go.contains(e.target)) {
        held = true; go.classList.add('is-held'); try { go.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } e.preventDefault();
        if (_phase === 'count') { prog = Math.min(ceiling, prog + 0.02); place(); }      // 点一下也走一小步（手机上很多人是点，不是按住）
      }
    };
    const up = () => { if (held && _phase === 'freeze') detect(); held = false; go.classList.remove('is-held'); };
    const move = (e) => {
      const p = { x: e.clientX, y: e.clientY };
      if (shifting()) { lastPt = p; return; }
      if (lastPt) {
        const d = Math.hypot(p.x - lastPt.x, p.y - lastPt.y);
        if (_phase === 'freeze' && d > 2.5) detect();
      }
      lastPt = p;
    };
    const key = (e) => {
      if (e.key === 'Escape') return;
      if (_phase === 'freeze' && (e.type === 'keydown' || keyHeld)) detect();
      if (e.type === 'keydown' && (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'ArrowUp')) { keyHeld = true; if (e.target === document.body || e.target === go) e.preventDefault(); }
      if (e.type === 'keyup') keyHeld = false;
    };
    g.onPause(() => { held = keyHeld = false; lastPt = null; go.classList.remove('is-held'); });
    g.on(document, 'pointerdown', down, true);
    g.on(document, 'pointerup', up, true);
    g.on(document, 'pointercancel', up, true);
    g.on(document, 'pointermove', move, true);
    g.on(document, 'touchstart', () => detect(), { capture: true, passive: true });
    g.on(document, 'keydown', key, true);
    g.on(document, 'keyup', key, true);
    let raf = 0, t0 = performance.now();
    const tick = (now) => {
      if (_phase === 'freeze' && (held || keyHeld)) detect();
      const dt = Math.min(0.2, (now - t0) / 1000); t0 = now;      // 掉帧的手机上纸人也按真实时间走
      if (!g.paused && _phase === 'count' && (held || keyHeld)) prog = Math.min(ceiling, prog + dt * 0.085);
      place();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    g.onEnd(() => cancelAnimationFrame(raf));

    // ---- 舞台
    const has = (n) => g.has(n);
    const turnAway = (on, ms) => {
      if (has('turnAway')) return g.S('turnAway', on, ms != null ? { ms } : {});
      if (on) return g.look('window', { ms: ms ?? 600 });
      return g.S('headTo', 'camera', { ms: ms ?? 260 }) ?? g.S('gaze', 'camera');
    };
    // uncanny 只用 {ms} 的一下尖峰，结束后回到导演设的水平
    let aprOn = false;
    const restore = () => {
      if (aprOn) { aprOn = false; g.S('approach', false); }
      g.S('corrupt', 'none'); g.S('turnAway', false); g.S('leanIn', false); g.S('realEyes', false); g.S('scareFace', null); g.S('stareFace', false);
      g.S('shot', 'stream');
      try { WW.audio?.cut?.('restore'); } catch (e) { /* ignore */ }
    };
    g.onEnd(restore);
    const AU = () => WW.audio;

    // ---- 吓人的那一下要大（2026-12-09 用户：吓人的地方太小）
    // 面板退到一边（淡到 15%、往下滑），直播画面撑满整个屏幕；手机上竖着撑满高度，按她的脸裁（画面按 16:9 放大，
    // 往左右推到她的头在屏幕中间）。走 WW.fx.hit（有的话）：画面、声音、她的动作落在同一帧。
    const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
    const big = { on: false, z0: 1, hit: null, bg: null };
    function camZ() {
      try { const c = WW.stage._cam, r = document.getElementById('player').getBoundingClientRect(); return c.view && c.view.enabled ? c.view.fullWidth / Math.max(r.width, r.height * 16 / 9) : 1; } catch (e) { return 1; }
    }
    function faceFrac() {        // 她的头在画面里的位置（0..1）
      try {
        const st = WW.stage, h = st._rig.nb('head'), v = h.getWorldPosition(h.position.clone()).project(st._cam);
        return isFinite(v.x) && isFinite(v.y) ? [clampN((v.x + 1) / 2, 0, 1), clampN((1 - v.y) / 2, 0, 1)] : null;
      } catch (e) { return null; }
    }
    function streamBig(on) {
      const pl = document.getElementById('player');
      if (!pl || on === big.on) return;
      big.on = on;
      if (on) {
        g.stageHold?.(true);              // 全屏里直播画面平时在条上面那一块：这一下由这里摆
        big.z0 = camZ();
        const vw = innerWidth, vh = innerHeight, W = Math.max(vw, vh * 16 / 9), H = W * 9 / 16;
        document.body.classList.add('wwg-mt-big');
        if (!big.bg) { big.bg = el('div', { class: 'wwg-mt-bigbg' }); document.body.append(big.bg); }   // 画面震的时候边上露出来的是黑，不是网页
        Object.assign(pl.style, { position: 'fixed', left: (vw - W) / 2 + 'px', top: (vh - H) / 2 + 'px', width: W + 'px', height: H + 'px', right: 'auto', bottom: 'auto', zIndex: '2147483000', borderRadius: '0' });
        try { WW.bus?.emit?.('ui:resize'); } catch (e) { /* ignore */ }
        const f = faceFrac();
        if (f) { pl.style.left = clampN(vw / 2 - f[0] * W, vw - W, 0) + 'px'; pl.style.top = clampN(vh * 0.45 - f[1] * H, vh - H, 0) + 'px'; }
        P.root.classList.remove('is-back'); P.root.classList.add('is-aside');
      } else {
        for (const k of ['position', 'left', 'top', 'width', 'height', 'right', 'bottom', 'zIndex', 'borderRadius']) pl.style[k] = '';
        document.body.classList.remove('wwg-mt-big');
        g.stageHold?.(false);             // 全屏里：同一帧摆回条上面那一块
        big.bg?.remove(); big.bg = null;
        try { WW.bus?.emit?.('ui:resize'); } catch (e) { /* ignore */ }
        // 舞台的「保持脸的大小」记住了最大的那次高度：放大过一次以后要让它重新记一下，不然直播会一直放大着
        if (camZ() > big.z0 * 1.05) g.S('keepFaceSize', true);
        P.root.classList.add('is-back'); P.root.classList.remove('is-aside');
      }
    }
    // land()：画面变大 + 她的动作；sound()：同一帧的声音；buzz：手机震动毫秒。落地那一帧直播画面本身震一下（fx 的 target）
    async function bigHit(ms, land, sound, buzz) {
      ms *= Math.max(1, +g.opts.holdScale || 1);     // 只给测试用：很慢的机器上截图要等好几秒
      let landed = false;
      const doLand = () => { if (landed || !g.alive) return; landed = true; try { land(); } catch (e) { console.warn('[muto] land', e); } };
      const snd = () => { try { sound?.(); } catch (e) { /* ignore */ } };
      const h = WW.fx?.hit ? WW.fx.hit({ black: false, passThrough: false, ms, after: 'snap', sound: [snd], onLand: doLand, target: '#player', motion: 'shake', buzz: g.safe() ? 0 : buzz || 0, priority: 1 }) : null;
      if (h && !h.skipped) {
        big.hit = h;
        await Promise.race([h.done, g.sleep(ms + 1500)]);
        big.hit = null;
        if (!landed) doLand();
      } else {
        // 没有 fx（或者别的更要紧的一下正在打）：自己来，同一帧
        doLand(); snd(); if (buzz && !g.safe()) A.vibrate(buzz);
        await g.sleep(ms);
      }
    }
    g.onEnd(() => { try { big.hit?.release?.(); } catch (e) { /* ignore */ } streamBig(false); });
    const clockTick = () => A.synth.clock().then((b) => A.play(b, { gain: -4, pan: 0.0001 }));

    // ---- 她的声音：时长和每个字的起点都从文件里读（解码以后找能量的起伏），对不上才用录音组给的比例
    const VO = 'audio/voice/games/';
    const FALLBACK = { count: [0.015, 0.286, 0.528, 0.761], slow12: [0.04, 0.63], count_mech: [0.045, 0.68], cd3: [0.09], cd2: [0.1], cd1: [0.12], close_eyes: [0.06], your_turn: [0.08], turn: [0.08] };
    const WANT = { count: 4, slow12: 2, count_mech: 2, cd3: 1, cd2: 1, cd1: 1, close_eyes: 1, your_turn: 1, turn: 1 };
    function onsetsOf(buf, want) {
      try {
        const d = buf.getChannelData(0), d2 = buf.numberOfChannels > 1 ? buf.getChannelData(1) : null, sr = buf.sampleRate, hop = Math.round(sr * 0.01);
        const rms = [];
        for (let i = 0; i + hop <= d.length; i += hop) { let s = 0; for (let j = i; j < i + hop; j++) { const v = d2 ? (d[j] + d2[j]) * 0.5 : d[j]; s += v * v; } rms.push(Math.sqrt(s / hop)); }
        const peak = Math.max(...rms), th = Math.max(0.005, peak * 0.08);
        const on = []; let below = 99;
        for (let i = 0; i < rms.length; i++) {
          if (rms[i] >= th) { if (below >= 18) on.push(i * 0.01); below = 0; } else below++;     // 一个字：前面至少 180 ms 低于门限
        }
        return on.length >= want ? on.slice(0, want) : null;
      } catch (e) { return null; }
    }
    const voCache = {};
    function vo(name) {
      if (!voCache[name]) voCache[name] = A.decode(G.asset(VO + name + '.mp3')).then((buf) => {
        if (!buf) return null;
        const want = WANT[name] || 1, got = onsetsOf(buf, want);
        return { name, buf, dur: buf.duration, marks: got || (FALLBACK[name] || [0.06]).map((f) => f * buf.duration), measured: !!got };
      });
      return voCache[name];
    }
    // 先把要用的都解码好（不等）
    for (const n of ['cd3', 'cd2', 'cd1', 'close_eyes', 'count', 'count_mech', 'slow12', 'your_turn', 'turn']) vo(n);
    g.detail.vo = {};
    // 放一句，onMark(i) 在第 i 个字出声的那一刻调用；返回整句放完
    async function sayVO(name, onMark, fallbackMs) {
      const v = await vo(name);
      if (!g.alive) return;
      if (!v) { // 文件没有：只走字（每个字 fallbackMs）
        const n = WANT[name] || 1;
        for (let i = 0; i < n; i++) { onMark?.(i); if (name !== 'count' || i < n - 1) await g.sleep(fallbackMs || 700); }
        return;
      }
      g.detail.vo[name] = { dur: +v.dur.toFixed(2), marks: v.marks.map((x) => +x.toFixed(2)), measured: v.measured };
      const h = await g.track(v.buf, {});
      try { WW.dex?.hear?.(VO + name + '.mp3'); } catch (e) { /* ignore */ }   // 图鉴：解码后的 buffer 不走 audio:voiceLine
      const t0 = g.now();
      for (let i = 0; i < v.marks.length; i++) { await g.sleep(Math.max(0, v.marks[i] * 1000 - (g.now() - t0))); if (!g.alive) return; onMark?.(i, v); }
      if (name !== 'count') await g.sleep(Math.max(0, v.dur * 1000 - (g.now() - t0)));
      return h;
    }

    // ---- 开场：她一句话说清楚 → 倒数「三、二、一」（每个数她念、条上大字、同一帧一声钟摆）→「闭上眼睛」
    await g.intro({ title: '一二三木头人', rules: '她背过身数数的时候，<b>按住「前进」</b>往她那边走；<br>她喊「木头人」回头的时候，<b>不要动</b>。', go: '开始' });
    WW.audio?.unlock?.();
    A.synth.detect(); A.synth.clock(); A.synth.creak();
    const rnd = (a, b) => a + Math.random() * (b - a);
    go.disabled = true;
    g.S('headTo', 'camera', { ms: 0 });
    g.caption('我数数的时候你走，我回头你就别动', 2600);
    setStat('我数数的时候你走，我回头你就别动', '');
    await g.sleep(2700);
    setStat('', ''); stat.classList.add('is-big');
    for (const [name, num] of [['cd3', '三'], ['cd2', '二'], ['cd1', '一']]) {
      const t0 = g.now();
      await sayVO(name, () => { setStat(num, ''); clockTick(); }, 0);
      await g.sleep(Math.max(0, 1000 - (g.now() - t0)));
    }
    // 闭上眼睛：条上一块黑的，直播画面暗下去，屋里的声音几乎没了。她趁这时候转过去
    const eyesCard = el('div', { class: 'wwg-mt-eyes dark' }, el('p', { text: '闭上眼睛' }));
    let cover = null;
    await sayVO('close_eyes', () => {
      setStat('', ''); stat.classList.remove('is-big');
      body.append(eyesCard);
      cover = g.coverPlayer(true, { color: '#000' });
      cover.style.transition = 'opacity .9s ease-in'; cover.style.opacity = '0';
      requestAnimationFrame(() => { cover.style.opacity = '0.96'; });
      try { AU()?.cut?.('realroom'); } catch (e) { /* ignore */ }
    }, 900);
    await g.sleep(1000);
    turnAway(true, 0);                       // 看不见的时候转过去
    await g.sleep(1900);
    eyesCard.remove();
    g.coverPlayer(false); cover = null;
    try { AU()?.cut?.('restore'); } catch (e) { /* ignore */ }
    clockTick();
    let turnedAlready = true;

    // ---- 一轮。返回 { acted: 背身的时候按住「前进」走了, moved: 定住的时候动了 }
    async function round(n) {
      g.round(n, { progress: prog });
      P.setInfo(`第${n}/3轮`);
      movedNow = false;
      go.disabled = true;
      setStat('……', '');
      if (!turnedAlready) await g.wait(turnAway(true), 2600);
      turnedAlready = false;
      const p0 = prog; ceiling = [0, 0.35, 0.68, 0.94][n];
      setPhase('count');
      go.disabled = false;
      setStat('她背过身去了', '按住「前进」');
      await g.sleep(n === 3 ? rnd(1200, 2200) : rnd(500, 1600));
      if (n < 3) {
        // 「一、二、三，木头人！」：字跟着她的声音出；「木头人」一出口就回头
        const txt = ['一', '一、二', '一、二、三'];
        const freeze = () => {
          setPhase('freeze'); frozenAt = g.now(); grace = g.opts.assist ? 680 : 370;
          go.classList.remove('is-held');
          setStat('木头人', '别动', true);
        };
        await sayVO('count', (i, v) => {
          if (i < 3) setStat(txt[i], '快走');
          else freeze();
        }, 750);
        if (_phase !== 'freeze') freeze();
        if (n === 1) {
          // 第一轮：正常回头，还有点得意
          const back = turnAway(false);
          g.S('headTo', 'camera', { ms: 240 });
          await g.wait(back, 900);
          g.S('expression', 'soft_smile', 0.55, 1800);
          setStat('木头人', '别动', true);
          await g.sleep(2700);
        } else {
          // 第二轮：一下就转过来了，头拧过了脖子能拧的角度，眼睛钉在你身上。同一帧：骨头响 + 音乐被拖住走调
          turnAway(false, 0);
          if (has('corrupt')) g.S('corrupt', 'overturn', { ms: 4600, deg: 74 });
          else { g.S('headTo', 'camera', { ms: 0, blink: false }); try { AU()?.corrupt?.('overturn', { ms: 4600 }); } catch (e) { /* ignore */ } }
          A.synth.creak().then((b) => A.play(b, { gain: g.safe() ? -12 : -2, pan: 0.0001 }));
          setStat('木头人', '', true);
          // 你定着的时候，你的纸人自己往前挪了一步。谁也没说什么
          await g.sleep(1700);
          if (g.alive) {
            prog = Math.min(0.92, prog + 0.08); fig.classList.add('is-self'); place();
            A.synth.tap().then((b) => A.play(b, { gain: -16, pan: 0.0001, raw: true }));
            g.detail.selfStep = true;
            g.later(700, () => fig.classList.remove('is-self'));
          }
          await g.sleep(3000);
          g.S('corrupt', 'none');
        }
      } else {
        // 第三轮：数得又慢又低，「二」变成机器的声音；条上的数字跳过去；没到「三」她就回头了——贴在镜头上，真眼睛，8 秒，一点声音也没有
        const name = (await vo('count_mech')) ? 'count_mech' : 'slow12';
        await sayVO(name, (i) => {
          if (i === 0) return setStat('一……', '');
          setPhase('freeze'); frozenAt = g.now(); grace = g.opts.assist ? 680 : 370;
          go.classList.remove('is-held');
          setStat('三', '别动', true);
        }, 1200);
        setStat('', '', true);
        // 同一帧：她回过头贴在镜头上（画面撑满屏幕）+ 一下死寂
        await bigHit(8200, () => {
          turnAway(false, 0);
          if (has('snapClose')) g.S('snapClose', { stare: true, cold: true }); else { g.S('headTo', 'camera', { ms: 0 }); g.S('leanIn', true); }
          if (has('scareFace')) g.S('scareFace', { eyes: g.safe() ? 'void' : 'real', tilt: 10 }); else g.S('realEyes', true, { track: true, blink: false });
          // 你的纸人已经在她桌子跟前了
          prog = 1; fig.classList.add('is-jump'); place(); g.later(80, () => fig.classList.remove('is-jump'));
          streamBig(true);
        }, () => AU()?.sting?.({ pre: 0, hold: 8.2, gain: g.safe() ? -16 : -8 }), 160);
        streamBig(false);
        g.S('scareFace', null); g.S('realEyes', false); g.S('stareFace', false); g.S('leanIn', false); g.S('shot', 'stream');
      }
      setPhase('idle');
      if (movedNow) {
        A.synth.detect().then((b) => A.play(b, { gain: -4 }));
        const det = el('div', { class: 'wwg-mt-det' }, el('i'), '检测到移动');
        body.append(det);
        fig.classList.add('is-hit');
        g.later(1600, () => { det.remove(); fig.classList.remove('is-hit'); });
      }
      return { acted: prog - p0 > 0.015 || n === 3, moved: movedNow };
    }

    // 她等你：没动静二十来秒（轮与轮之间看一次），画面跳一下她已经正对着镜头了；有动静就接着玩，50 秒还没有就算没理
    async function waitForYou() {
      setPhase('wait'); go.disabled = true;
      try { WW.stage?.glitch?.('tracking', 120); AU()?.corrupt?.('jerk'); } catch (e) { /* ignore */ }
      turnAway(false, 0); g.S('headTo', 'camera', { ms: 0, blink: false });
      setStat('……', '按一下「前进」继续');
      go.disabled = false;
      const t0 = g.lastInput;
      while (g.lastInput === t0) { if (g.idle() > 50000) return false; await g.sleep(250); }
      setStat('', '');
      g.S('headTo', null);
      await g.sleep(900);
      return true;
    }
    // 一直没理：面板收掉，她背过身去，一动不动地等（还在玩，只是你不在）
    async function ignored(where, line) {
      g.detail = Object.assign(g.detail, { moved, progress: +prog.toFixed(3), where });
      await g.endCard(line || '你没回来', '这局不算');
      g.closePanel();
      g.declare('quit', 'ignored');
      restore();
      await g.wait(turnAway(true), 2600);
      if (has('freezeBody')) g.S('freezeBody', 9000, { glance: false });
      await g.sleep(9200);
      g.S('unfreezeBody');
      await g.wait(turnAway(false), 1500);
      g.S('headTo', null);
      return { result: 'quit', reason: 'ignored', detail: g.detail };
    }

    // 三轮。第 1、2 轮背身的时候没按「前进」走：不算，再来一遍
    // 一直没走（2026-12-09 盲测：手机上点不动，「没走？」重复了十几遍，最后被导演的看门狗一声不响地收掉）：
    // 第二遍开始「前进」一闪一闪；连着四遍没走就结束，给一张结束卡
    let played = 0, stuck = 0;
    while (played < 3) {
      if (played > 0 && g.idle() > 20000 && !(await waitForYou())) return ignored('play');
      const n = played + 1;
      const r = await round(n);
      if (n === 3) { moved[2] = r.moved; played++; break; }
      if (!r.acted) {
        stuck++;
        if (stuck >= 4) return ignored('stuck', '你一步也没走');
        if (r.moved) { setStat('动了', '退回去一点'); fig.classList.add('is-back'); prog = Math.max(0, prog - 0.22); g.later(600, () => fig.classList.remove('is-back')); }
        else setStat('没走？', stuck >= 2 ? '她背过身的时候，按住「前进」不要松手（点一下也能走一步）' : '她背过身的时候，按住「前进」');
        go.classList.toggle('is-hint', stuck >= 2);
        g.S('headTo', null);
        await g.sleep(1800);
        continue;
      }
      stuck = 0; go.classList.remove('is-hint');
      played++;
      moved[n - 1] = r.moved;
      if (r.moved) { setStat('动了', '退回去一点'); fig.classList.add('is-back'); prog = Math.max(0, prog - 0.22); g.later(600, () => fig.classList.remove('is-back')); }
      else setStat('没动', '');
      g.S('headTo', null);
      await g.sleep(1700);
    }
    // 第三轮之后：动了的话她说一句，纸人回到起点
    if (moved[2]) {
      setStat('', '', true);
      await g.wait(g.voice('moved', { close: true, pan: -0.55 }), 1600);
      fig.classList.add('is-back'); prog = 0; place(); g.later(600, () => fig.classList.remove('is-back'));
      await g.sleep(900);
    } else {
      setStat('……', '', true);
      await g.wait(g.voice('still', { close: false }), 1600);
      await g.sleep(1200);
    }

    // ---- 该你了：换你当那个数数的。按住（或按住空格）= 闭着眼睛数，画面黑着；你听见她的椅子，然后脚步一下比一下近。
    // 松开 = 睁眼：她每次都更近一点，定在半路（approach 的三格）；第三次贴在镜头上。第四次睁眼：她回到桌前在写字，像什么都没发生，你的纸人不见了。
    P.setInfo('换你了');
    stat.classList.remove('is-freeze');
    await sayVO((await vo('your_turn')) ? 'your_turn' : 'turn', (i) => { if (i === 0) setStat('该你了', ''); }, 700);
    g.caption('该你来数了呀。', 2000);
    await g.sleep(900);
    go.textContent = '按住闭眼数';
    hint.textContent = '也可以按住空格，松开就睁眼';
    setStat('换你当木头人', '按住按钮闭上眼睛数到三，再松开');
    setPhase('eyes');
    go.disabled = false;
    const eyesDark = el('div', { class: 'wwg-mt-eyes dark' }, el('p', { text: '闭着眼睛……' }));
    const N_REVEAL = 4;
    let reveal = 0, holdT0 = 0, holding = false, counted = false, stepsH = null, holdTimers = [];
    const clearHold = () => { for (const t of holdTimers) g.clear(t); holdTimers = []; stepsH?.stop?.(); stepsH = null; };
    function startHold() {
      if (holding || reveal >= N_REVEAL) return;
      holding = true; counted = false; holdT0 = g.now();
      body.append(eyesDark); eyesDark.firstChild.textContent = '闭着眼睛……';
      const c = g.coverPlayer(true, { color: '#000' }); c.style.transition = 'opacity .25s'; c.style.opacity = '0.97';
      try { AU()?.cut?.('realroom'); } catch (e) { /* ignore */ }
      // 你数：一、二、三（每个数一声钟摆）
      ['一', '一、二', '一、二、三'].forEach((t, i) => holdTimers.push(g.later(500 + i * 550, () => { if (!holding) return; eyesDark.firstChild.textContent = t; clockTick(); if (i === 2) counted = true; })));
      // 你听见的：第一次是她的椅子，然后脚步一次比一次近；第四次什么也没有
      if (reveal === 0) holdTimers.push(g.later(700, () => { if (holding) AU()?.sfx?.('chair', { gain: -6 }); }));
      if (reveal < 3) holdTimers.push(g.later(reveal === 0 ? 1300 : 350, () => {
        if (!holding) return;
        try { stepsH = AU()?.steps?.({ from: 'approach', n: 2 + reveal, interval: 0.55, gain: -6 + reveal * 3, vibrate: true }) || null; } catch (e) { stepsH = null; }
      }));
    }
    async function endHold() {
      if (!holding) return;
      holding = false; clearHold();
      eyesDark.remove();
      if (!counted) {
        g.coverPlayer(false);
        try { AU()?.cut?.('restore'); } catch (e) { /* ignore */ }
        setStat('还没数到三', '按住，数到三再松开');
        return;
      }
      const k = reveal++;
      g.round(4, { reveal: k + 1 });
      // 睁眼：硬切。画面亮的同一帧：她在新的位置，一声「咯」
      if (k < 3) {
        let ok = false;
        if (has('approach') && WW.stage?._aprAt) {
          if (!aprOn) { aprOn = true; await g.S('approach', { manual: true, steps: 3, from: 'dark' }); }
          ok = !!WW.stage._aprAt(k);
        }
        if (!ok) {
          // 没有 approach：一次比一次贴近，头发盖住脸，最后一次真眼睛
          g.S('turnAway', false, { ms: 0 }); g.S('headTo', 'camera', { ms: 0, blink: false });
          if (k >= 1) g.S('leanIn', true, { amount: k === 1 ? 1 : 1.6 });
          if (has('hairOverFace')) g.S('hairOverFace', true, { snap: true, k: 0.6 + k * 0.2 });
          if (k === 2) { if (has('snapClose')) g.S('snapClose', { stare: true, cold: true }); if (has('scareFace')) g.S('scareFace', { eyes: g.safe() ? 'void' : 'real' }); }
        }
        // 黑着的时候她已经换了位置；等一帧让新姿势落下来，再睁眼
        await g.sleep(90);
        setPhase('reveal'); setStat('', '', k === 2);
        // 睁眼的同一帧：画面撑满屏幕（按她的脸裁）+ 一声「咯」；离得越近停得越久，第三次贴在镜头上 8 秒
        await bigHit([3000, 3600, 8000][k], () => {
          g.coverPlayer(false);
          try { AU()?.cut?.('restore'); } catch (e) { /* ignore */ }
          streamBig(true);
        }, () => AU()?.croak?.({ level: k + 1 }), k === 2 ? 140 : 0);
        streamBig(false);
        setPhase('eyes'); g.lastInput = g.now();      // 她出现完了才开始算你有没有在
        setStat('', k === 2 ? '' : '再按住，再数一次', k === 2);
        g.detail.reveals = k + 1; g.detail.big = (g.detail.big || 0) + 1;
      } else {
        // 第四次：她在桌前写字，什么都没发生过；纸人不见了
        if (aprOn) { aprOn = false; g.S('approach', false); }
        g.S('hairOverFace', false, { snap: true }); g.S('scareFace', null); g.S('leanIn', false); g.S('stareFace', false); g.S('shot', 'stream');
        g.S('headTo', 'desk', { ms: 0 });
        fig.remove();
        g.coverPlayer(false);
        try { AU()?.cut?.('restore'); AU()?.pen?.(); } catch (e) { /* ignore */ }
        setStat('', '');
        go.disabled = true;
        g.detail.reveals = 4; g.detail.figGone = true;
      }
    }
    const onDown = (e) => { if (_phase !== 'eyes') return; if (e.target === go || go.contains(e.target)) startHold(); };
    const onUp = () => { if (_phase === 'eyes') endHold(); };
    const onKey = (e) => {
      if (_phase !== 'eyes' || e.key !== ' ') return;
      if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      e.preventDefault();
      if (e.type === 'keydown' && !e.repeat) startHold(); else if (e.type === 'keyup') endHold();
    };
    g.on(document, 'pointerdown', onDown, true);
    g.on(document, 'pointerup', onUp, true);
    g.on(document, 'pointercancel', onUp, true);
    g.on(document, 'keydown', onKey, true);
    g.on(document, 'keyup', onKey, true);
    g.onPause(() => {
      if (!holding) return;
      holding = false; clearHold(); eyesDark.remove();
      g.coverPlayer(false);
      AU()?.cut?.('restore');
    });
    g.onEnd(() => { clearHold(); });
    // 等你一下一下地睁眼；只有 40 秒完全没动静才算你不在
    const t0e = g.now();
    const how = await new Promise((res, rej) => {
      const iv = g.every(250, () => {
        if (reveal >= N_REVEAL && !holding) { clearInterval(iv); res('done'); return; }
        if (!holding && _phase === 'eyes' && g.now() - Math.max(g.lastInput, t0e) > 40000) { clearInterval(iv); res('idle'); }
      });
      g.quitP.catch(rej);
    });
    if (how === 'idle') {
      // 你不睁眼了：黑屏撤掉，她就在镜头前面，一直看着（8 秒以上），然后坐回去
      clearHold(); holding = false; eyesDark.remove();
      g.detail = Object.assign(g.detail, { moved, progress: +prog.toFixed(3), where: 'eyes' });
      await g.endCard('你没再睁眼', '这局不算');
      g.coverPlayer(false);
      g.closePanel({ still: false });
      g.declare('quit', 'ignored');
      if (aprOn) { aprOn = false; g.S('approach', false); }
      try { AU()?.cut?.('restore'); } catch (e) { /* ignore */ }
      if (has('snapClose')) g.S('snapClose', { stare: true, cold: false }); else g.S('stareFace', true, 'stare');
      await g.sleep(8600);
      g.S('shot', 'stream'); g.S('leanIn', false); g.S('stareFace', false); g.S('headTo', null);
      return { result: 'quit', reason: 'ignored', detail: g.detail };
    }
    // 第四次睁眼以后：她在写字，空着的跑道还在条上，过一会儿面板才收
    await g.sleep(5200);
    g.detail = Object.assign(g.detail, { moved, progress: +prog.toFixed(3) });
    const lost = !!moved[2];
    await g.endCard(lost ? '你输了' : '你赢了', lost ? '最后一轮她看见你动了' : '最后一轮你没动', { tone: lost ? 'lose' : '', ms: 2200 });
    g.closePanel();
    g.declare(lost ? 'lose' : 'win', lost ? 'moved' : 'still');
    await g.sleep(3400);
    g.S('headTo', null);
    return { result: lost ? 'lose' : 'win', reason: lost ? 'moved' : 'still', detail: g.detail };
  });
})(window);
