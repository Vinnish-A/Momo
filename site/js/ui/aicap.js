// AI字幕：声音没开（还没点开声音、播放器静音、音量拉到 0）的时候，她嘴上说的那句在画面底部出一行平台样式的小字幕
// （灰字，前面一个「AI字幕」小标签），说完淡掉。声音开着就不出：听得见的话不再写一遍。
// 听 audio:voiceLine {url, phase:'start'|'end', audible, ms?, text?}（audio.js 发）。也可以直接 WW.ui.aicap.show(text, ms)。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const ui = (WW.ui = WW.ui || {});
  const _ = ui._;
  const doc = root.document;
  const { el, t } = _;

  // 预录的那些句子（文件名 → 字幕）。合成的（叫你名字那句）由 audio:voiceLine 带 text 过来
  const LINES = {
    xiaolin_call: '小林 你在吗',
    'games/caught': '我抓到你了呀', 'games/count': '一二三 木头人', 'games/letgo': '你怎么松手了呀', 'games/moved': '我看见你动了呀',
    'games/slow12': '一 二', 'games/still': '你一下都没动呢', 'games/turn': '该你来数了呀',
  };
  const keyOf = (url) => {
    const m = String(url || '').match(/voice\/((?:[a-z]+\/)?[\w-]+)\.(?:mp3|ogg|wav)/i);
    return m ? m[1] : '';
  };

  // 听得见吗：声音已经点开、播放器没静音、音量不是 0
  function audible() {
    try {
      const s = WW.audio && WW.audio.state ? WW.audio.state() : null;
      if (!s || !s.started || s.ctx !== 'running') return false;
      const c = ui.live && ui.live.controls ? ui.live.controls.state() : null;
      if (c && (c.muted || c.volume <= 0)) return false;
      return true;
    } catch (e) { return false; }
  }

  let box = null, txt = null, hideT = 0, offT = 0, cur = null;
  function ensure() {
    if (box && box.isConnected) return box;
    const P = doc.getElementById('player');
    if (!P) return null;
    txt = el('span', { class: 'ac-t' });
    box = el('div', { class: 'ov-aicap', 'aria-hidden': 'true' }, el('span', { class: 'ac-tag', text: t('aiCapTag') }), txt);
    P.append(box);
    return box;
  }
  // show(text, ms)：出一行，ms 后淡掉（不给就按字数算）
  function show(text, ms) {
    if (!text || !ensure()) return;
    clearTimeout(hideT); clearTimeout(offT);
    txt.textContent = String(text);
    box.hidden = false;
    requestAnimationFrame(() => box.classList.add('is-on'));
    const life = ms != null ? +ms + 900 : Math.max(1800, 1200 + [...String(text)].length * 280);
    hideT = setTimeout(hide, life);
    _.emit('ui:aiCaption', { text: String(text) });
  }
  function hide() {
    clearTimeout(hideT);
    if (!box) return;
    box.classList.remove('is-on');
    cur = null;
    offT = setTimeout(() => { if (box && !box.classList.contains('is-on')) box.hidden = true; }, 400);
  }

  _.on('audio:voiceLine', (p = {}) => {
    if (p.phase === 'end') { if (cur && cur === (p.url || cur)) { clearTimeout(hideT); hideT = setTimeout(hide, 900); } return; }
    if (p.audible === true || (p.audible !== false && audible())) return;   // 静音时她的声音照样出来（audio.js 的 vox）：听得见就不出字幕
    const text = p.text ? String(p.text).trim() : LINES[keyOf(p.url)];
    if (!text) return;
    cur = p.url || text;
    show(text, p.ms);
  });
  // 一开声音就收起：听得见了
  _.on('player:volume', (p = {}) => { if (!p.muted && p.value > 0 && audible()) hide(); });

  ui.aicap = { show, hide, audible, lines: LINES, keyOf };
})(window);
