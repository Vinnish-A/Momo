// 手机投屏：她把手机画面投到直播间左边的小窗里（直播常见的「给你们看个东西」）。
// 刷几条帖子（每翻一下跟着她拇指），停在一个视频上，放；第二遍坏掉，手机掉了，投屏断开。
// WW.phonecast.open({items}) / next() / at(i) / play({ms, broken, burstAt}) / burst() / drop() / close()
(function () {
  'use strict';
  const WW = (window.WW = window.WW || {});
  const css = `
.pc-win{position:absolute;left:4%;top:12%;height:82%;font-size:12px;aspect-ratio:9/18.5;z-index:30;pointer-events:none;
  border-radius:14px;background:#0b0c0e;padding:5px;box-shadow:0 8px 30px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.08) inset;
  opacity:0;transform:translateY(10px) scale(.97);transition:opacity .45s ease,transform .45s ease;font-family:inherit}
.pc-win.is-on{opacity:1;transform:none}
#player:has(.pc-win.is-on) .ov-pomo{left:28.4cqw}
@media (max-width:760px){html.pc-tall #player:has(.pc-win.is-on) .ov-pomo{left:48.5cqw}}
.pc-tag{position:absolute;left:.7em;top:.55em;z-index:4;font-size:.75em;line-height:1;padding:.32em .55em;border-radius:99px;background:rgba(0,0,0,.55);color:#e9edf2;white-space:nowrap}
.pc-tag i{display:inline-block;width:7px;height:7px;border-radius:50%;background:#e5484d;margin-right:5px;vertical-align:1px;animation:pcBlink 1.6s infinite}
@keyframes pcBlink{50%{opacity:.25}}
.pc-scr{position:relative;width:100%;height:100%;border-radius:10px;overflow:hidden;background:#111}
.pc-bar{position:absolute;left:0;right:0;top:2.1em;height:1.9em;z-index:3;display:flex;justify-content:center;gap:1.1em;align-items:center;
  font-size:.9em;color:rgba(255,255,255,.62);background:linear-gradient(#0009,#0000)}
.pc-bar b{color:#fff;font-weight:600;border-bottom:2px solid #fff;padding-bottom:1px}
.pc-feed{position:absolute;inset:0;transition:transform .42s cubic-bezier(.2,.7,.2,1)}
.pc-card{position:absolute;left:0;right:0;height:100%;overflow:hidden;background:#222}
.pc-card img,.pc-card video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform-origin:50% 30%;transition:transform 6s linear,filter 2s}
.pc-card.is-whole,.pc-card:has(video){background:#000}
.pc-card video{object-fit:contain}
.pc-card.is-whole img{object-fit:contain}
.pc-txt{position:absolute;inset:0;display:flex;white-space:pre-line;align-items:center;justify-content:center;padding:12%;text-align:center;color:#fff;
  font-size:1.7em;line-height:1.45;font-weight:600;letter-spacing:.02em}
.pc-meta{position:absolute;left:7%;right:22%;bottom:6.5%;color:#fff;font-size:.9em;line-height:1.4;text-shadow:0 1px 2px #000a}
.pc-meta b{display:block;font-size:1.08em;margin-bottom:2px}
.pc-side{position:absolute;right:5%;bottom:12%;display:flex;flex-direction:column;gap:.9em;align-items:center;color:#fff;font-size:.82em;text-shadow:0 1px 2px #000a}
.pc-side span{display:flex;flex-direction:column;align-items:center}
.pc-side span::before{content:'';display:block;width:1.9em;height:1.7em;margin-bottom:2px;background:currentColor;opacity:.92;
  -webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
.pc-side .h{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 5 6.5 5c2 0 3.5 1.1 5.5 3 2-1.9 3.5-3 5.5-3C21 5 23.1 8.6 21.6 11.9 19.5 16.4 12 21 12 21z'/%3E%3C/svg%3E")}
.pc-side .c{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M4 4h16v12H8l-4 4z'/%3E%3C/svg%3E")}
.pc-grad{position:absolute;left:0;right:0;bottom:0;height:42%;background:linear-gradient(#0000,#000b)}
.pc-prog{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.22);display:none}
.pc-prog i{display:block;height:100%;width:0;background:#fff}
.pc-card.is-video .pc-prog{display:block}
.pc-play{position:absolute;left:50%;top:44%;width:3.2em;height:3.2em;margin:-1.6em 0 0 -1.6em;border-radius:50%;background:#0006;display:none}
.pc-play::after{content:'';position:absolute;left:38%;top:28%;border-left:1.1em solid #fffd;border-top:.72em solid transparent;border-bottom:.72em solid transparent}
.pc-card.is-video.is-paused .pc-play{display:block}
.pc-win.is-broken .pc-card.is-video img{filter:grayscale(.35) contrast(1.12) brightness(.9)}
.pc-card img.pc-swap{opacity:0}
.pc-jump{position:absolute;inset:0;z-index:5;background:#000;pointer-events:none}
.pc-jump img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.02);animation:pcJump .9s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes pcJump{0%{transform:scale(1.25);filter:brightness(1.6) contrast(1.3)}12%{transform:scale(1.04);filter:none}100%{transform:scale(1.12)}}
.is-safe .pc-jump img{animation:none;opacity:.5}
.pc-win.is-burst .pc-scr{animation:pcShake .09s steps(2) infinite}
.pc-win.is-burst .pc-card.is-video img{filter:grayscale(1) contrast(1.5) brightness(.8)}
@keyframes pcShake{0%{transform:translate(2px,-1px)}50%{transform:translate(-2px,2px)}100%{transform:translate(1px,1px)}}
.pc-win.is-drop .pc-scr{transition:transform .5s cubic-bezier(.5,0,.9,.4),filter .5s;transform:translateY(70%) rotate(-24deg) scale(.9);filter:blur(3px) brightness(.4)}
.pc-cut{position:absolute;inset:5px;border-radius:10px;background:#000;display:none;align-items:center;justify-content:center;color:#8b9099;font-size:1em;z-index:5}
.pc-win.is-cut .pc-cut{display:flex}
@media (prefers-reduced-motion:reduce){.pc-win.is-burst .pc-scr{animation:none}}
.is-safe .pc-win.is-burst .pc-scr{animation:none}
`;
  let win = null, feed = null, cards = [], idx = 0, items = [];
  function style() {
    if (document.getElementById('pc-css')) return;
    const s = document.createElement('style'); s.id = 'pc-css'; s.textContent = css; document.head.append(s);
  }
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function card(it, i) {
    const c = document.createElement('div');
    c.className = 'pc-card' + ((it.video || it.mp4) ? ' is-video is-paused' : '') + (it.whole ? ' is-whole' : '');
    c.style.top = i * 100 + '%';
    const media = it.mp4
      ? `<video src="${esc(it.mp4)}" ${it.img ? `poster="${esc(it.img)}"` : ''} playsinline preload="auto" draggable="false"></video>`
      : (it.img
          ? `<img src="${esc(it.img)}" alt="" draggable="false">`
          : `<div class="pc-txt" style="background:${esc(it.bg || 'linear-gradient(160deg,#4b5d73,#1e2633)')}">${esc(it.text)}</div>`);
    c.innerHTML =
      media +
      `<div class="pc-grad"></div><div class="pc-play"></div>` +
      `<div class="pc-meta"><b>@${esc(it.user)}</b>${esc(it.caption || '')}</div>` +
      `<div class="pc-side"><span class="h">${esc(it.likes || '')}</span><span class="c">${esc(it.comments || '')}</span></div>` +
      `<div class="pc-prog"><i></i></div>`;
    return c;
  }
  const P = {
    get isOpen() { return !!win; },
    get index() { return idx; },
    open(o = {}) {
      style(); P.close(true);
      const host = document.getElementById('player'); if (!host) return;
      items = o.items || [];
      win = document.createElement('div'); win.className = 'pc-win'; win.setAttribute('aria-label', '手机投屏');
      win.innerHTML = `<div class="pc-scr"><div class="pc-tag"><i></i>${esc(o.title || '手机投屏')}</div><div class="pc-bar"><span>关注</span><b>推荐</b><span>同城</span></div><div class="pc-feed"></div></div><div class="pc-cut">投屏已断开</div>`;
      feed = win.querySelector('.pc-feed');
      cards = items.map((it, i) => { const c = card(it, i); feed.append(c); return c; });
      idx = 0;
      WW.ui.tall(true);
      host.append(win);
      const fit = () => {
        if (!win || !win.isConnected) return;
        win.style.fontSize = Math.max(5.5, Math.min(14, win.getBoundingClientRect().height / 32)) + 'px';
        setTimeout(fit, 400);
      };
      fit();
      requestAnimationFrame(() => requestAnimationFrame(() => win && win.classList.add('is-on')));
    },
    at(i) {
      if (!feed) return;
      idx = Math.max(0, Math.min(cards.length - 1, i));
      feed.style.transform = `translateY(${-idx * 100}%)`;
      cards.forEach((c) => {
        const v = c.querySelector('video');
        if (!v) return;
        try { v.pause(); v.currentTime = 0; } catch (e) { /* ignore */ }
        c.classList.add('is-paused');
      });
    },
    playClip(o = {}) {
      const c = cards[idx]; if (!c) return Promise.resolve();
      const v = c.querySelector('video'), bar = c.querySelector('.pc-prog i'), fallbackMs = o.ms || 20000;
      c.classList.remove('is-paused');
      return new Promise((resolve) => {
        let done = false;
        const finish = (watched = false) => { if (done) return; done = true; resolve(watched === true); };
        WW.ui.live.sleep(fallbackMs + 400).then(finish);
        const startBar = (durMs) => {
          if (!bar) return;
          bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth;
          bar.style.transition = `width ${durMs}ms linear`; bar.style.width = '100%';
        };
        if (!v) { startBar(fallbackMs); return; }
        v.onended = () => finish(true);
        v.onerror = () => { startBar(Math.min(4000, fallbackMs)); setTimeout(finish, Math.min(4000, fallbackMs)); };
        try {
          v.currentTime = 0;
          v.muted = !!WW.safeMode;
          v.volume = o.volume != null ? o.volume : 0.62;
          const durMs = Number.isFinite(v.duration) && v.duration > 0 ? Math.round(v.duration * 1000) : fallbackMs;
          startBar(durMs);
          const p = v.play();
          if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(finish); });
        } catch (e) { finish(); }
      });
    },
    next() { P.at(idx + 1); return idx; },
    current() { return items[idx]; },
    // 放视频：进度条走 ms 毫秒；broken = 第二遍，画面去色、慢慢推近张开的嘴
    play(o = {}) {
      const c = cards[idx]; if (!c) return;
      const ms = o.ms || 6000, img = c.querySelector('img'), bar = c.querySelector('.pc-prog i');
      c.classList.remove('is-paused');
      if (bar) { bar.style.transition = 'none'; bar.style.width = '0'; void bar.offsetWidth; bar.style.transition = `width ${ms}ms ${o.broken ? 'cubic-bezier(.1,.6,.3,1)' : 'linear'}`; bar.style.width = '100%'; }
      c.querySelectorAll('img.pc-swap').forEach((x) => x.remove());
      if (img) {
        // zoomTo：[x, y]，图片自身的比例（0–1）；object-fit:cover 下换算成卡片里的点，推近以后把它挪到画面中上方
        const k = o.scale || (o.broken ? 2.3 : 1.06);
        let origin = '50% 30%', tf = `scale(${k})`;
        if (o.zoomTo && img.naturalWidth) {
          const cw = c.clientWidth, ch = c.clientHeight, sc = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
          const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc, ox = (cw - dw) / 2, oy = (ch - dh) / 2;
          const px = ox + o.zoomTo[0] * dw, py = oy + o.zoomTo[1] * dh;
          // 推近以后的边界不能露出黑边
          const L = px + (ox - px) * k, R = px + (ox + dw - px) * k, T = py + (oy - py) * k, Bm = py + (oy + dh - py) * k;
          let dx = cw * 0.5 - px, dy = ch * 0.32 - py;
          dx = Math.min(-L, Math.max(cw - R, dx)); dy = Math.min(-T, Math.max(ch - Bm, dy));
          origin = `${px}px ${py}px`; tf = `translate(${dx}px,${dy}px) scale(${k})`;
        }
        const imgs = [img];
        if (o.swap) {
          // 同一个构图的另一帧叠在上面，慢慢显出来（两张逐像素对齐）
          const im2 = img.cloneNode(); im2.src = o.swap; im2.classList.add('pc-swap'); img.after(im2); imgs.push(im2);
          const sd = o.swapDelay ?? ms * 0.25, sm = o.swapMs ?? ms * 0.45;
          setTimeout(() => { im2.style.transition += `,opacity ${sm}ms linear`; im2.style.opacity = '1'; }, sd);
        }
        for (const x of imgs) {
          x.style.transition = 'none'; x.style.transformOrigin = origin; x.style.transform = 'scale(1)'; void x.offsetWidth;
          x.style.transition = `transform ${ms}ms ${o.broken ? 'cubic-bezier(.6,0,.9,.6)' : 'linear'},filter 2.5s`;
          x.style.transform = tf;
        }
      }
      win.classList.toggle('is-broken', !!o.broken);
    },
    pause() { const c = cards[idx]; if (c) c.classList.add('is-paused'); },
    // burst({img})：尖叫那一下。给了 img 就满屏是那一帧（不加滤镜），硬切进来
    burst(o = {}) {
      if (!win) return;
      if (!WW.safeMode) win.classList.add('is-burst');
      if (o.img) {
        const scr = win.querySelector('.pc-scr'); if (!scr) return;
        const j = document.createElement('div'); j.className = 'pc-jump';
        j.innerHTML = `<img src="${esc(o.img)}" alt="" draggable="false">`;
        scr.append(j);
      }
    },
    // 手机掉了：画面往下翻、糊掉，黑，「投屏已断开」，然后收起来
    async drop(o = {}) {
      if (!win) return;
      const w = win;
      w.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch (e) {} });
      w.classList.remove('is-burst'); w.classList.add('is-drop');
      await new Promise((r) => setTimeout(r, 520));
      w.classList.add('is-cut');
      await new Promise((r) => setTimeout(r, o.hold || 2600));
      if (win === w) P.close();
    },
    close(now) {
      const w = win; if (w) w.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch (e) {} }); win = null; feed = null; cards = [];
      setTimeout(() => { if (!win) WW.ui.tall(false); }, now ? 0 : 500);
      if (!w) return;
      if (now) { w.remove(); return; }
      w.classList.remove('is-on'); setTimeout(() => w.remove(), 500);
    },
  };
  // 玩家暂停直播：滑动、进度条、视频都停在那一帧，继续时从那儿接着放
  let playing = [];
  WW.bus.on('player:held', () => {
    if (!win) return;
    win.getAnimations({ subtree: true }).forEach((a) => a.pause());
    playing = [...win.querySelectorAll('video')].filter((v) => !v.paused);
    playing.forEach((v) => v.pause());
  });
  WW.bus.on('player:resumed', () => {
    if (!win) return;
    win.getAnimations({ subtree: true }).forEach((a) => a.play());
    playing.forEach((v) => v.play());
  });
  WW.phonecast = P;
})();
