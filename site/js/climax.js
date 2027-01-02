// 第五幕按 Monet 当前拍演出，交互完成后回执。
(function (root) {
  'use strict';
  const WW = (root.WW = root.WW || {});
  const doc = root.document;
  const ui = () => WW.ui, chat = () => WW.chat, stage = () => WW.stage, audio = () => WW.audio, bus = () => WW.bus;
  const now = () => Date.now();

  const _st = root.setTimeout.bind(root), _ct = root.clearTimeout.bind(root);
  const DEV = /[?&]dev\b/.test(location.search);
  const DEVK = DEV ? Math.max(0.05, Math.min(1, +((location.search.match(/[?&]pace=([\d.]+)/) || [])[1] || 1))) : 1;
  const VT = new Map(); let vtN = 0, hidTotal = 0, hidAt = doc.hidden ? Date.now() : 0;
  function vArm(id, o) { o.t0 = performance.now(); o.tm = _st(() => { VT.delete(id); o.fn(); }, Math.max(0, o.left)); }
  function setTimeout(fn, ms = 0) { const id = { vt: ++vtN }; const o = { fn, left: (+ms || 0) * DEVK, t0: 0, tm: null }; VT.set(id, o); if (!doc.hidden) vArm(id, o); return id; }
  function clearTimeout(id) { const o = VT.get(id); if (o) { if (o.tm) _ct(o.tm); VT.delete(id); } else if (id != null && typeof id !== 'object') _ct(id); }
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden) { hidAt = Date.now(); for (const o of VT.values()) if (o.tm) { _ct(o.tm); o.tm = null; o.left -= performance.now() - t0Of(o); } }
    else { if (hidAt) { hidTotal += Date.now() - hidAt; hidAt = 0; } for (const [id, o] of VT) if (!o.tm) vArm(id, o); }
  });
  function t0Of(o) { return o.t0 || performance.now(); }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rawSleep = (ms) => new Promise((r) => _st(r, ms));

  const ENDING_TITLES = {
    A: '《一直都在》',
    B: '《正在输入》',
    C: '《意义的荒原》',
  };

  const X = {
    running: false,
    done: false,
    phase: 'idle',
    testAnswer: null,
    lastLedger: null,
  };

  // ---------- Session Ledger Snapshot Helper (for Ending A/B/C & Dead End UI) ----------
  async function resolveLedgerSnapshot() {
    return X.lastLedger=await WW.api.ledger();
  }
  X.resolveLedgerSnapshot = resolveLedgerSnapshot;

  // ---------- WW.voice：叫你名字的合成句（director.js 的叫名字、被叫名字以后的「我在」）、机械音字幕、小游戏的预录 ----------
  const NAMED = {
    call: '{n}，你在吗？',
    here: '{n}，我在这儿呢。',
    near: '{n}，我小声点说。你别回头。',
    listen: '{n}，这回听清了吧？',
    curse: [
      '{n}，我恨死你了。今晚你一闭眼，我就凑到你耳朵边上念你的名字。',
      '{n}，你开门看看。外头那个学你说话的东西，学得像不像？',
      '{n}，等你死了，我也让你每天晚上准时来。你看，小林今晚就没迟到。',
    ],
  };
  const hanCount = t => (String(t).match(/[一-鿿]/g) || []).length;
  function readingFor(text, name, reading) {
    const i = text.indexOf(name);
    if (!name || !reading || i < 0) return '';
    const blanks = s => Array(hanCount(s)).fill('_');
    return [...blanks(text.slice(0,i)),reading,...blanks(text.slice(i+name.length))].join(' ');
  }
  const audible = () => audio()?.state().vox > 0 && audio().ctx?.state === 'running';
  async function synth(text, st=WW.director.st) {
    const url = await WW.api.tts(text, readingFor(text, st.name, st.reading));
    if (!url) throw Error('声音服务没有返回音频');
    const buf = await audio().prepareVoice(url);
    if (!buf) throw Error('配音解码失败');
    return {url,duration:buf.duration * 1000};
  }
  function tryVoice(text, st) {
    return synth(text,st).catch(error=>{
      console.warn('合成失败',error.name);
      return null;
    });
  }
  // 只留本次昵称的短句。临时断网不记成“已经合成”。
  const names = new Map();
  function namedClip(key, st) {
    const line=key==='curse' ? NAMED.curse[(st.curses || 0)%NAMED.curse.length] : NAMED[key];
    const text=line.replace('{n}',()=>st.name), id=JSON.stringify([text,st.reading]);
    if (!names.has(id)) names.set(id,tryVoice(text,st).then(clip=>{
      if (!clip) names.delete(id);
      return clip;
    }));
    return names.get(id);
  }
  X.prepareVoice = async (name,reading) => {
    if (!name || !audible()) return;
    const st={name,reading};
    await namedClip('call',st);
    if (audible() && WW.director.st.name===name && !X.running) await namedClip('here',st);
  };
  let speaking=false;
  async function callPlayer(key, o={}) {
    const st=WW.director.st, name=st.name;
    const ready=()=>name && st.name===name && audible() && (o.background || !doc.hidden) && !st.ended &&
      !X.running && !WW.games?.running && (!o.valid || o.valid());
    if(speaking || !ready()) return false;
    speaking=true;
    try {
      const clip=await namedClip(key,st);
      if(!clip || !ready()) return false;
      if(o.look) stage().gaze('camera',{hold:clip.duration+750});
      if(!o.noCall) bus().emit('voice:named',{key});
      const ok=await X.clip(clip.url,{...o,maxMs:clip.duration+1500});
      if(ok && key==='curse'){ st.curses=(st.curses || 0)+1; WW.director.save(); }
      return ok;
    } finally { speaking=false; }
  }
  async function playClip(url, maxMs, o = {}) {
    try {
      const v = await audio()?.voice?.(url, { pan: o.pan, gain: o.gain, close: o.close, behind: o.behind, room: o.room });
      if (v?.analyser) stage()?.mouth?.(v.analyser);
      // A predecoded aside runs alongside the scene. Only the audio
      // source knows when the last sample played, even on a slow device.
      if(maxMs===null)return (await v?.ended)===true;
      const expired = Symbol();
      const result=await Promise.race([v?.ended, ui().live.sleep(maxMs).then(() => expired)]);
      if (result === expired) {
        v?.stop?.();
        return false;
      }
      return result === true;
    } catch (e) { console.warn('声音播放失败',e.name); return false; }
  }
  X.clip = (url, o = {}) => (async () => {
    const L = ui()?.live;
    if (o.mic) L?.setMic?.(true);
    if (o.mic) await sleep(450);
    const ok = await playClip(url, o.maxMs || 6000, o);
    if (o.mic) { await sleep(350); L?.setMic?.(!!WW.director.st.said.chicken); }
    return ok;
  })();
  function speakMech(text) {
    return new Promise((resolve) => {
      const host = doc.getElementById('player');
      if (!host) { resolve(); return; }
      const el = doc.createElement('div');
      Object.assign(el.style, { position: 'absolute', left: '50%', transform: 'translateX(-50%)', bottom: '9%', padding: '4px 14px', background: 'rgba(0,0,0,0.62)', borderRadius: '3px', whiteSpace: 'nowrap', color: '#ecebe8', font: '500 18px/1.5 system-ui, sans-serif', letterSpacing: '0.08em', zIndex: 30, pointerEvents: 'none' });
      host.append(el);
      (async () => {
        for (const ch of [...String(text || '')]) { el.textContent += ch; await sleep(180); }
        await sleep(1200);
        el.remove();
        resolve();
      })();
    });
  }
  WW.voice = {
    tray: (text,st) => WW.api.tts(text,readingFor(text,st?.name,st?.reading)).catch(e=>{console.warn("后台语音合成失败",e.name);return null;}),
    clip: X.clip,
    // 在她伸手时备好配音。到动作落点还没拿到，就让字幕先说完，不拖住手。
    prepareControl(text) {
      const ready = tryVoice(text);
      return async (options = {}) => {
        const clip = await Promise.race([ready, sleep(options.waitMs ?? 650).then(()=>null)]);
        if (options.valid && !options.valid()) return;
        await sayUrl(clip?.url, text, clip?.duration || estMs(text), options);
      };
    },
    mech: (t) => speakMech(t),
    name: (o={}) => callPlayer('call',o),
    line: callPlayer,
    get busy() { return speaking; },
  };

  // ---------- 预录配音（docs/voice-lines.md）：预生成的在 audio/voice/lines/<ID>.mp3，运行时的走 /api/tts ----------
  // 同步字幕走直播画面的实时字幕（ui.live.caption），说完就收；声音没开时照样等够这句的时长
  const VOICE_DIR = './audio/voice/lines/';
  let voiceManifest = null;
  const voiceLines = () => (voiceManifest = voiceManifest || fetch(VOICE_DIR + 'manifest.json', {signal: AbortSignal.timeout(6000)}).then((r) => r.json()).then((m) => new Map(m.lines.map((x) => [x.id, x]))));
  const estMs = text => 600 + hanCount(text) * 230;
  async function sayUrl(url, text, duration, opts={}) {
    const voiced=url && audible();
    if(voiced) await audio().prepareVoice(url);
    ui().live.caption(text,duration);
    await Promise.all([voiced && playClip(url,duration+2500,opts), sleep(duration*.95)]);
    ui().live.caption(null);
  }
  // 她开口时就合成下一句。只提前准备已经选中、一定会演的台词。
  const waitingVoices=new Map();
  function tableVoice(id) {
    if(!waitingVoices.has(id))waitingVoices.set(id,voiceLines().then(async lines=>{
      const m=lines.get(id), name=WW.director.st.name;
      const text=id==='TM20' && name ? name+'，以后每天晚上都来这儿做我的同桌，好不好？' : m.text;
      const clip=await tryVoice(text);
      return clip && {...clip,caption:m.caption || text};
    }));
    return waitingVoices.get(id);
  }
  function ahead(id) {
    if(audible()) tableVoice(id).catch(error=>console.warn('同桌配音预载失败',error.name));
  }
  // 同桌现场合成。固定句断网时用同一句的预录，临时回复保留完整字幕。
  async function say(id, o={}) {
    const m=(await voiceLines()).get(id);
    if(!m) throw Error('没有这条配音：'+id);
    const original=m.caption || m.text;
    if(id.startsWith('TM') && audible()) {
      const clip=await tableVoice(id);
      waitingVoices.delete(id);
      if(o.valid && !o.valid())return;
      const next={TM01:'TM02',TM02:'TM03',TM03:'TM04',TM04:'TM05',TM06:'TM07',TM08:'TM09'}[id];
      if(next)ahead(next);
      if(clip)return sayUrl(clip.url,clip.caption,clip.duration,o);
    }
    return sayUrl(VOICE_DIR+id+'.mp3',original,m.duration*1000,o);
  }
  X.whisper=async (text,valid)=>{
    if(!audible()||!valid()||speaking)return false;
    speaking=true;
    try{
      const clip=await tryVoice(text);
      if(!clip || !audible() || !valid())return false;
      return await playClip(clip.url,null,{close:true,pan:.34});
    }finally{speaking=false;}
  };
  async function sayLive(text,valid) {
    if(!valid())return;
    const clip=audible() && await WW.lag.cover(tryVoice(text));
    if(valid())await sayUrl(clip?.url,text,clip?.duration || estMs(text));
  }
  // TTS 把阿拉伯数字一位一位地念，分钟数先换成汉字
  function cnNum(n) {
    const d = '零一二三四五六七八九';
    if (n === 2) return '两';
    if (n < 10) return d[n];
    if (n < 100) return (n < 20 ? '' : d[Math.floor(n / 10)]) + '十' + (n % 10 ? d[n % 10] : '');
    if (n < 1000) { const r = n % 100; return d[Math.floor(n / 100)] + '百' + (!r ? '' : r < 10 ? '零' + d[r] : (r < 20 ? '一' : '') + cnNum(r)); }
    return null;
  }

  // 翻旧账：哪一条成立就说哪一条，最多四条。带玩家数据的两句（TM10、TM11）进同桌模式时就开始合成，
  // 轮到时等声音回来，失败时保留字幕。
  function ledgerPlan(D) {
    const st = D?.st || {}, rs = WW.runState?.get?.() || {};
    const out = [];
    let pending=Promise.resolve();
    function live(id,text,caption) {
      pending=pending.then(()=>audible() && tryVoice(text));
      out.push({id,text,caption,p:pending});
    }
    if (st.comforted27) out.push({id:'TM16'});
    if (st.firstAt) {
      const min = Math.max(1, Math.round((now() + 45000 - st.firstAt) / 60000)), cn = cnNum(min);
      if (cn) live('TM10', `从你进来到现在，${cn}分钟了。我是一分钟一分钟数着的。`, `从你进来到现在，${min}分钟了。我是一分钟一分钟数着的。`);
    }
    const first = String(st.firstMsg || '').trim().replace(/[。！!？?，,、~～\s]+$/u, '');
    if (first && [...first].length <= 14 && D.usableLine(first)) {
      const t = `你进来说的第一句话是，${first}。我替你记着呢。`;
      live('TM11', t, t);
    }
    if (st.said?.penDrop) out.push({ id: st.penCaughtAct1 ? 'TM13' : 'TM12' });
    if (rs.cheeseAlive === true) out.push({ id: 'TM14' });
    else if (rs.cheeseAlive === false) out.push({ id: 'TM15' });
    if (st.prematureSignalMisfired) out.push({ id: 'TM17' });
    return out;
  }
  async function sayLedger(plan,named,valid) {
    let n = 0;
    for (const it of plan) {
      if (n >= 4 || !await between(valid)) break;
      if (it.p) {
        const clip=await it.p;
        if(!valid())return;
        await sayUrl(clip?.url, it.caption, clip?.duration || estMs(it.text));
      } else await say(it.id,{valid});
      n++;
      await sleep(500);
    }
    if (named && await tell('TM19',valid)) await sleep(500);
  }
  X.say = say;


  function firstImage(urls) {
    return new Promise((res) => {
      const go = (i) => { if (i >= urls.length - 1) return res(urls[urls.length - 1]); const im = new Image(); im.onload = () => res(urls[i]); im.onerror = () => go(i + 1); im.src = urls[i]; };
      go(0);
    });
  }
  X.firstImage = firstImage;
  function nextLabel() { return new Date().getHours() < 21 ? '今晚21:00' : '明晚21:00'; }
  X.nextLabel = nextLabel;

  function herSay(text) {
    const U = ui(), C = chat();
    if (C?.show) return C.show('寞寞', text, { kind: 'her', her: true });
    return U?.chat?.push?.({ user: '寞寞', text, kind: 'her', avatar: 'her', time: new Date() });
  }
  function viewerSay(user, text, color) {
    const U = ui();
    return U?.chat?.push?.({ user, text, kind: 'viewer', color, avatar: 'default', time: new Date() });
  }
  function sysNotice(text) {
    const U = ui();
    if (U?.chat?.system) return U.chat.system(text, { kind: 'notice' });
  }

  // ---------- Privacy-Redline Camera Permission Check ----------
  async function requestTablemateCameraOnce() {
    if (!root.navigator?.mediaDevices || typeof root.navigator.mediaDevices.getUserMedia !== 'function') {
      return 'unsupported';
    }
    const p = root.navigator.mediaDevices.getUserMedia({ video: true, audio: false }).then((stream) => {
      // PRIVACY REDLINE (LINE 1 OF CALLBACK): immediately stop all tracks! Zero video/audio binding, zero frame reads!
      stream.getTracks().forEach((t) => t.stop());
      return 'granted';
    }, () => 'denied');
    return Promise.race([p, rawSleep(4500).then(() => 'timeout')]);
  }

  // ---------- 清场（第五幕正文 1.1） ----------
  const REGULARS = ['夜航', '芝士焗饭', '小满', '27', '小林', '阿柚', '橘子汽水', '在吗'];
  // 铃正响着，断在半截，同一帧整个网页停死、没有一点声音；名单自己拉开，绿点一个一个灭；她放下笔转过来，镜头推近
  async function restBell() {
    const S = stage(), U = ui(), A = audio();
    const bell = A.sfx('bell', { bus: 'fx', gain: 7 });
    await sleep(1720);
    bell?.stop();
    A.cut('silence');
    A.music.stop();
    A.pen(false);
    chat().chatterOn = false;
    REGULARS.forEach((who) => chat().silent.add(who));
    U.live.danmaku.freeze();
    root.scrollTo(0, 0);
    doc.documentElement.classList.add('is-table-bell');
    S.mode('tablemate');
    S.play('act5_tablemate_settle', { now: true, force: true });
    await sleep(900);
    U.viewers.show();
    const lit = U.viewers.lit().filter((who) => who !== WW.director.st.name);
    await sleep(650);
    for (let i = 0; i < lit.length; i++) {
      U.viewers.lightOut(lit[i]);
      A.sfx('light_off', { gain: i === lit.length - 1 ? 5 : -3 + i * .5, rate: 1.12 - i * .025 });
      await sleep(Math.max(170, 520 - i * 48));
    }
    await sleep(750);
    A.cut('restore');
    A.nearRain(true, 6);
    await U.endings.tablematePush(6.4);
  }
  // ---------- Stage 1: Tablemate Clear & Closeup (`push_cup2`) ----------
  async function seizeTable(ctx) {
    const {s,valid}=ctx, S=stage(), U=ui(), A=audio();
    const {gripTransition}=await import('./old-pen.js');
    const lower=new Image();
    lower.src='./img/room/room_night_lower.jpg';
    const ready=lower.decode();
    const transfer=gripTransition(valid);
    const {ask,want}=s.pen_taunt;
    const voices=[ask,want].map(line=>audible() && tryVoice(line));
    const release=await transfer;
    try{await Promise.all([ready,WW.action.settled()]);}
    catch(error){release();throw error;}
    if(!valid()){release();return;}
    const camera=new AbortController();
    let spoken=Promise.resolve(), lines=0, push;
    const speak=(index,words)=>()=>{
      lines++;
      const clipAtCue=Promise.race([voices[index],sleep(120).then(()=>null)]);
      spoken=spoken.then(()=>clipAtCue).then(clip=>{
        if(valid())return sayUrl(clip?.url,words,clip?.duration||estMs(words));
      });
    };
    const off=[
      S.performer.on('pen_confront_grip',()=>{release();S.hideHer(false,{ms:0});}),
      S.performer.on('pen_confront_voice',speak(0,ask)),
      S.performer.on('pen_confront_want',speak(1,want))
    ];
    try {
      chat().chatterOn=false;
      REGULARS.forEach(w=>chat().silent.add(w));
      A.music.stop();A.pen(false);A.nearRain(true,6);
      U.live.danmaku.freeze();
      root.scrollTo(0,0);
      doc.documentElement.classList.add('is-table-bell');
      WW.director.herAway=false;
      S.mode('tablemate');
      S.idle(false);
      U.viewers.show();
      U.viewers.lit().filter(w=>w!==WW.director.st.name).forEach(w=>U.viewers.lightOut(w));
      push=U.endings.tablematePush(2.35,lower,camera.signal);
      const result=await WW.action.perform({id:'pen_confront'},{source:'story'});
      if(!result.done||lines!==2||!push)throw Error('抢笔同桌动作没有完成');
      S.idle(true);
      await Promise.all([spoken,push]);
    }finally{
      camera.abort();
      release();off.forEach(stop=>stop());
    }
  }
  async function clearTable(D,valid,ctx) {
    X.phase = 'tablemate';
    const S = stage();
    ahead('TM01');
    ledger = ledgerPlan(D);          // 带玩家数据的那几句现在就开始合成
    if(ctx.s.pen_taunt)await seizeTable(ctx);else await restBell();
    if(!valid())return;
    for(const id of ['TM01','TM02','TM03']){
      if(!await tell(id,valid))return;
      await sleep(400);
    }

    // Push second steaming cup of cocoa toward right-front deskmate corner
    await S.play('push_cup2', {now:true,force:true});
    if(await tell('TM04',valid))await sleep(700);
  }

  async function runUnstoppableWelcome(D) {
    X.phase = 'unstoppable';

    const U = ui(), inp = U?.chat?.inputEl;
    const msg = WW.story.current.draft || '新来的？一起自习吧';
    viewerSay('游客_3819','真一直在自习啊');
    const chars = [...msg];
    let idx = 0;
    U?.chat?.setInput?.({ enabled: true, value: '', placeholder: '' });
    if (inp) { inp.classList.add('is-tug-war'); try { inp.focus(); } catch (e) { console.error('[climax]', e); } }

    await new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        doc.removeEventListener('keydown', onKey, true);
        if (inp) inp.removeEventListener('input', onInp, true);
        resolve();
      };
      const advanceChars = (n = 1) => {
        idx = Math.min(chars.length, idx + n);
        const cur = chars.slice(0, idx).join('');
        U?.chat?.setInput?.({ value: cur });
        audio()?.key?.({ near: true, gain: -3 });
        if (idx >= chars.length) _st(finish, 380);
      };
      const onKey = (e) => {
        if (finished) return;
        // Backspace cannot erase! Every single keypress types welcoming text faster!
        e.preventDefault();
        e.stopPropagation();
        advanceChars(2);
      };
      const onInp = () => {
        if (finished) return;
        const cur = chars.slice(0, idx).join('');
        if (inp && inp.value.length < cur.length) inp.value = cur;
      };
      doc.addEventListener('keydown', onKey, true);
      if (inp) inp.addEventListener('input', onInp, true);

      const iv = _st(function step() {
        if (finished) return;
        advanceChars(1);
        if (idx < chars.length) _st(step, Math.round(140 * DEVK));
      }, Math.round(140 * DEVK));
      void iv;
    });

    if (inp) inp.classList.remove('is-tug-war');
    const nm = D.st.name || '我';
    U?.chat?.setInput?.({ value: '' });
    U?.chat?.push?.({ user: nm, text: msg, self: true, kind: 'self', avatar: D.st.avatar, time: new Date() });
    await sleep(900);

  }

  // ---------- Explicit Refusal -> "破纸弹手" Kickout Scare + Door Pounding + Reconnect / Dead-End Prompt ----------
  async function kickScare(ctx) {
    X.phase = 'kickout';
    const S = stage(), A = audio(), U = ui();
    A?.music?.stop?.();
    S?.expression?.('neutral', 0, 40);
    S?.gaze?.('camera', { hold: 15000, blink: false });
    const line=ctx.s.lines?.find(x=>x.channel==='tablemate');
    if(line) await sayLive(line.text,ctx.valid);
    WW.director.kicked(ctx.s);
    if(ctx.s.kick.times>=3) return WW.outside.strikeDead();   // 第四次：说完这句，扑上来
    // "破纸弹手" breach + heavy door pounding!
    try { S?.breach?.('fingers', { ms: 1600 }); } catch (e) { console.error('[climax]', e); }
    try { U?.cutout?.show?.('peek_top', '#player', { ms: 1100 }); } catch (e) { console.error('[climax]', e); }
    await sleep(1100);
    await WW.outside.out(ctx.s.kick.times+1,{door:true});
  }
  // 从同桌全屏里退出来
  function leaveTable() {
    const U = ui();
    U.endings.tablemateClear({ active: false });
    U.live.danmaku.clear(0);
    U.viewers.relight();
    audio().nearRain(false);
    stage().mode('study');
    stage().prop('cup2', true, { instant: true });      // 推到玩家面前的那杯放回空着的那一侧
  }
  async function spillPen(D) {
    X.phase = 'reconnect';
    const S = stage(), U = ui();
    // 公屏的框回来了，还停在清场前那一条；定在半空的弹幕收掉，名单上的人照旧亮着
    leaveTable();
    S?.shot?.('stream');
    S.gaze(null);
    await WW.action.perform({id:'write',args:{ms:2700}});
    S.gaze('camera',{hold:60000,blink:false});
    sysNotice((D.st.name || '你') + ' 重新进入了直播间');
    U.chat.setGhost(null);
    U?.chat?.setInput?.({ enabled: true, placeholder: '说点什么吧' });

    WW.crossPen.configure({mode:'act5',autoEnterOnDrop:false,allowPortal:false,allowCatch:false,signalSent:false,onCatch:null,onPortalArmed:null});
    // 1) Momo locks eyes with a cold smirk and deliberately tips the 3D pen holder with one finger!
    const result=await WW.action.perform({id:'tease_tip_pen_holder',args:{dropHeroOffscreen:true}});
    if(!result.done)throw Error('笔筒演出中断');
    try { if (chat()) chat().chatterOn = false; } catch (e) { console.error('[climax]', e); }
    if (WW.crossPen && !WW.crossPen.active) {
      S?.penHolder?.setHeroOffscreen?.(true);
      WW.crossPen.spawn({ mode: 'act5', allowPortal: false });
    }

  }

  // A call for help or an armed replay does not restart the open palm.
  const waitingForPen=new Set(['pen','called','lit','ready']);
  let demand;
  // hold：玩家的话还在路上，她先坐着伸手别动；up：她已经起身，往窗外探
  let asking={hold:false,up:false};
  let at='';        // 上一次演的是哪一步
  let away=false;   // 有人松了手，她被拽走了
  async function askForPen(){
    asking={hold:false,up:false};
    WW.knock.sit();
    const result=await WW.action.perform({id:'chin_rest',args:{askPen:true,control:asking}});
    if(result.done && waitingForPen.has(WW.story.current.node)){
      stage().gaze(null);
      const reached=await WW.action.perform({id:'ib_blackout_crawl_demand_pen',args:{holdEnd:true}});
      if(reached.done && !away)WW.knock.up();
    }
    asking.done=true;
  }
  X.stillAsking=()=>!!demand && !asking.done;

  // 「救我」什么时候落到她身上（用户 2026-12-23 定）：她还坐着伸手，当场；已经起身往外探，等探到最后一刻
  const pleaLands=()=>asking.up?demand:null;
  // 坐着就起身走到边框；探在窗外就黑一下切到边框。手扣边框、回头、走出去是同一段
  function leaveRoom(){
    away=true;
    WW.knock.away();
    return stage().playIbFrameBraceExit({from:asking.up?'window':'seat'});
  }
  // 她不在画面里时剧情接着往下走：还了笔，黑一下她又坐在那儿；进了第 0 天，屋里就空着
  async function comeBack(node){
    const S=stage();
    S.cancelClip('ib_spot_escape_brace_frame_exit');
    if(node==='good'){S.performer.emit('ib_blackout_state',{on:true,blackoutFlash:true,sizzle:true});await sleep(420);}
    S.setIbCrawlMode(false,{snap:true});
    S.hideHer(node==='landing',{ms:0});
    away=false;
  }

  // ---------- Stage 2b: Pen Returned -> `patronizing_retrieve_pen` (`D03`, "乖", >=5cm rim clear) -> Hand-Cam Math-17 Diary ----------
  async function retrievePen(D) {
    X.phase = 'diary';
    const S = stage();
    const nm = D.st.name || '你';
    try { S?.setIbCrawlMode?.(false); } catch (e) { console.error('[climax]', e); }
    const rsNow = WW.runState ? WW.runState.get() : {};
    const hadSignalOrExit = Boolean(D._reconnectSignalFired || (Array.isArray(rsNow.exitedActors) && rsNow.exitedActors.length > 0));
    const retrieveClip = hadSignalOrExit ? 'patronizing_retrieve_pen' : 'reconnect_cold_snatch_insert';
    await WW.action.perform({id:retrieveClip,args:{clearIbHold:true}});
    for(const line of WW.story.current.lines) herSay(line.text);
    await sleep(900);

  }
  async function runHandCamDiary(D) {
    const S=stage(), nm=D.st.name;
    // Switch to top-down Hand-Cam (`diary_hand_pov`)
    sysNotice('主播切换到了手部机位');
    // 她只把旧笔插回了笔筒，掀翻时撒出去的四支笔还躺在本子上，俯拍里像竖在纸中间。切机位的这一刀把桌面收拾好
    S.penHolder.reset();
    S?.shot?.('hand');
    ui()?.live?.setCam?.('hand');

    const history = ['橘子汽水', '阿柚', '小林'];
    if (D.st.said.cheeseTakenAt) history.push('芝士焗饭');
    await WW.diary.show(nm, history, sleep);

    S?.shot?.('stream');
    ui()?.live?.setCam?.('main');
    await sleep(600);
  }

  // ---------- Stage 2c: Day 1031 10–12 Round Backspace Tug-of-War ----------
  const TUG_ROUNDS = [
    // Rounds 1–3: slow welcoming phrases forced through your new regular account
    { round: 1, charMs: 165, graceMs: 2600, ghost: ['游客_3819', '真一直在写题啊', '#8a939e'] },
    { round: 2, charMs: 155, graceMs: 2500 },
    { round: 3, charMs: 145, graceMs: 2400, ghost: ['游客_3819', '播了三年？', '#8a939e'] },
    // Rounds 4–7: 2x speed + dead victim accounts speaking flatly in public chat while living regulars stay dead silent!
    { round: 4, charMs: 82, graceMs: 2200, ghost: ['游客_3819', '怎么没人说话', '#8a939e'] },
    { round: 5, charMs: 80, graceMs: 2150, ghost: ['小林', '写题呢 别吵', '#6a8fbf'] },
    { round: 6, charMs: 78, graceMs: 2100, ghost: ['阿柚', '一直都在写第3套', '#c9a227'] },
    { round: 7, charMs: 74, graceMs: 2050, ghost: ['橘子汽水', '坐久了就不想走了', '#e08a3c'] },
    // Rounds 8–11: public chat freezes completely while Momo lifts her eyes to lock onto the camera!
    { round: 8,  charMs: 56, graceMs: 1950, freezeChat: true },
    { round: 9,  charMs: 54, graceMs: 1900, freezeChat: true },
    { round: 10, charMs: 50, graceMs: 1850, freezeChat: true },
    { round: 11, charMs: 48, graceMs: 1850, freezeChat: true },

  ];

  async function runSingleTugRound(spec, U) {
    const inp = U?.chat?.inputEl;
    if (!inp) throw Error('找不到退格输入框');
    const rhythm = WW.traces.rhythm(spec);
    // 打字的快慢学玩家，留给玩家删字的时间不学：正文里只有第 8–12 轮才压到 1.5–2 秒，前面按 TUG_ROUNDS 的 graceMs 给足
    rhythm.wait = Math.max(rhythm.wait, spec.graceMs);
    if (spec.ghost) {
      viewerSay(spec.ghost[0], spec.ghost[1], spec.ghost[2]);
    }
    if (spec.freezeChat) {
      U?.live?.danmaku?.freeze?.();
      stage()?.gaze?.('camera', { hold: 60000, blink: false });
    }
    bus()?.emit?.('story:tugRound', { round: spec.round, total: TUG_ROUNDS.length });

    return new Promise((resolve) => {
      let burstIdx = 0;
      let charIdx = 0;
      let typingBurst = true;
      let done = false;
      let typeTimer = null;
      let deadlineTimer = null;

      const finish = (res) => {
        if (done) return;
        done = true;
        clearTimeout(typeTimer);
        clearTimeout(deadlineTimer);
        inp.removeEventListener('keydown', onKey, true);
        inp.removeEventListener('input', onInput, true);
        resolve(res);
      };

      const armDeadline = () => {
        clearTimeout(deadlineTimer);
        deadlineTimer = setTimeout(() => {
          if (done) return;
          const val = (inp.value || '').trim();
          if (!val) {
            if (burstIdx < spec.phrases.length) {
              startNextBurst();
            } else {
              finish({ outcome: 'won' });
            }
          } else {
            finish({ outcome: 'lost', sentText: val || spec.phrases[spec.phrases.length - 1] });
          }
        }, rhythm.wait);
      };

      const checkCleared = () => {
        if (done) return;
        if (!typingBurst && (inp.value || '') === '') {
          typingBurst=true;
          clearTimeout(deadlineTimer);
          if (burstIdx < spec.phrases.length) {
            clearTimeout(typeTimer);
            typeTimer = setTimeout(startNextBurst, 150);
          } else {
            finish({ outcome: 'won' });
          }
        }
      };

      const startNextBurst = () => {
        if (done) return;
        if (burstIdx >= spec.phrases.length) {
          typingBurst = false;
          if ((inp.value || '').trim() === '') finish({ outcome: 'won' });
          else armDeadline();
          return;
        }
        typingBurst = true;
        const targetChars = [...spec.phrases[burstIdx]];
        charIdx = 0;
        const stepChar = () => {
          if (done) return;
          if (charIdx < targetChars.length) {
            inp.value = (inp.value || '') + targetChars[charIdx++];
            audio()?.key?.({ near: true, gain: -4 });
            typeTimer = setTimeout(stepChar, rhythm.delay(targetChars[charIdx], charIdx));
          } else {
            burstIdx++;
            typingBurst = false;
            if ((inp.value || '') === '') {
              checkCleared();
            } else {
              armDeadline();
            }
          }
        };
        stepChar();
      };

      const onKey = (e) => {
        if (done) return;
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          const val = (inp.value || '').trim() || spec.phrases[0];
          finish({ outcome: 'lost', sentText: val });
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          // Real responsive Backspace resistance: allow player to chew away characters even mid-burst!
          e.preventDefault();
          e.stopPropagation();
          const charsNow = [...(inp.value || '')];
          if (charsNow.length > 0) {
            charsNow.pop();
            inp.value = charsNow.join('');
          }
          checkCleared();
          return;
        }
        // Swallow player-typed resistance characters (e.g. 快跑) so only Backspace/Delete can fight the possession!
        if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
        }
      };

      const onInput = () => {
        checkCleared();
      };

      inp.addEventListener('keydown', onKey, true);
      inp.addEventListener('input', onInput, true);
      try { inp.focus(); } catch (e) { console.error('[climax]', e); }
      inp.value = '';
      startNextBurst();
    });
  }

  // 新游客进房前，常驻先聊两句。这几秒不占玩家抢退格的时间。
  async function openStudyDay(s, valid) {
    stage().steam(true);
    stage().play('write', { now: true, force: true });
    if (!s.exited.includes('小满') && s.scene.residents['小满'] !== 'dead') {
      viewerSay('小满', '第2套还剩最后一道', '#5f9a4c');
    }
    await sleep(1800);
    if (!valid()) return;
    // 替玩家退网的号只亮着。先前死掉的芝士会重复从前的话。
    if (!s.exited.includes('芝士焗饭')) {
      const text = s.scene.residents['芝士焗饭'] === 'dead' ? '刚点完外卖，坐着写吧' : '写完了';
      viewerSay('芝士焗饭', text, '#d9822b');
    }
    await sleep(1800);
  }

  function prepareTug() {
    X.phase = 'tug_of_war';
    const U = ui(), inp = U.chat.inputEl;
    U?.chat?.setInput?.({ enabled: true, value: '', placeholder: '' });
    if (inp) { inp.classList.add('is-tug-war'); try { inp.focus(); } catch (e) { console.error('[climax]', e); } }

    // Mobile/mouse clear helper × button so touch devices can also fight all 11 rounds!
    let clearBtn = null;
    if (inp && inp.parentElement && !inp.parentElement.querySelector('.tug-clear-btn')) {
      clearBtn = doc.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'tug-clear-btn';
      clearBtn.textContent = '×';
      clearBtn.title = '退格删除';
      clearBtn.style.cssText = 'flex:none;height:28px;padding:0 9px;margin-right:4px;border-radius:6px;border:1px solid rgba(158,59,59,0.5);background:rgba(158,59,59,0.14);color:#9e3b3b;font-weight:700;cursor:pointer;';
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }));
      });
      inp.after(clearBtn);
    }

  }

  // ---------- Dead End Black Screen (`story:dead_end`) ----------
  async function deadEnd(D, opts = {}) {
    X.phase = 'dead_end';
    const A = audio(), S = stage(), U = ui();
    A?.music?.stop?.();
    A?.pen?.(false);
    if (opts.sfx !== false) {
      A?.sfx?.('pound_heavy', { gain: 1.5 });
    }
    S?.setVisible?.(false);
    U?.chat?.setInput?.({ enabled: false, placeholder: '' });
    const ledger = opts.ledger || (await resolveLedgerSnapshot(D));
    const payload = {
      ending: 'DEAD_END',
      title: opts.title || '连接中断',
      canRetry: opts.canRetry !== false,
      ledger,
      self: opts.self || null,
    };
    bus()?.emit?.('story:dead_end', payload);
    X.running = false;
    return 'DEAD_END';
  }
  X.deadEnd = deadEnd;

  // ---------- Ending A: 《一直都在》 (`document.title = '一直都在'`) ----------
  async function finishEndingA(D) {
    X.phase = 'ending_A';
    const st = D.st;
    st.answered = true;
    st.refused = false;
    st.ending = 'A';
    doc.title = '一直都在';
    D.hold=true;
    st.ended=true;
    st.endedAt=now();
    D.save();
    const ledger=resolveLedgerSnapshot(D);
    ui().endings.tablemateClear({active:false});
    viewerSay('游客_3819','行，那我也挂着看会儿书');
    stage().gaze('camera',{hold:5500});
    stage().expression('happy',.28,640,{hold:4000});
    await sleep(1800);
    const fade=doc.body.animate([{opacity:1},{opacity:0}],{duration:2400,fill:'forwards'});
    const root=doc.documentElement, previous=root.style.background;
    root.style.background='#000';
    await fade.finished;
    const record=await ledger;
    bus().emit('story:ended',{ending:'A',title:'《一直都在》',ledger:record});
    await deadEnd(D,{title:'《一直都在》',sfx:false,ledger:record,self:{name:st.name||'我',avatar:st.avatar}});
    fade.cancel();
    root.style.background=previous;
  }

  // ---------- Ending B: 《正在输入》 (`12s` Zero-Blink Stare + `door_crack_long_breath` + Eternal Problem 17 + `寞寞 正在输入……`) ----------
  async function finishEndingB(D, opts = {}) {
    X.phase = 'ending_B_stare';
    const S = stage(), A = audio(), U = ui(), st = D.st;
    // 1. Piano & cocoa steam hard-cut to 0 on the exact victory frame!
    A?.music?.stop?.();
    A?.pen?.(false);
    S?.steam?.(false);
    S?.steam?.(false, { cup: 'cup2' });
    U?.live?.danmaku?.clear?.(0);

    // 2. 12-second zero-blink stare + the long breath outside the door crack (a 20 s recording, cut hard when she looks down)
    const stareMs = opts.stareMs != null ? opts.stareMs : 12000;
    const doorBreath = A?.sfx?.('door_crack_long_breath', { gain: 1.5 });
    S?.play?.('day1031_hard_freeze_12s_stare', { now: true, force: true, ms: stareMs });
    const ledgerP = resolveLedgerSnapshot(D);
    await rawSleep(opts.stareMs != null ? opts.stareMs : Math.round(12000 * DEVK));
    doorBreath?.stop?.();
    const ledger = await ledgerP;

    // 3. Bows head to write Problem 17 forever while bottom status bar pulses `寞寞 正在输入……` endlessly!
    X.phase = 'ending_B';
    st.refused = true;
    st.answered = false;
    st.ended = true;
    st.endedAt = now();
    st.ending = 'B';
    D.hold = true;
    D.save?.();

    S?.gaze?.(null);
    S?.play?.('write', { now: true, force: true, ms: 1e8 });
    A?.pen?.(true);

    doc.title = '正在输入…';
    U?.chat?.setInput?.({ enabled: false, value: '', placeholder: '' });
    U?.chat?.typing?.(true, '寞寞');
    // Pulse 3.0s on -> 0.5s off forever ("每停三秒灭半秒又重新亮起，周而复始永不发出")
    _st(function keepTyping() {
      doc.title = '正在输入…';
      const barEl = doc.querySelector('.momo-eternal-typing');
      if (barEl) barEl.style.opacity = '0';
      U?.chat?.typing?.(false);
      _st(() => {
        const b2 = doc.querySelector('.momo-eternal-typing');
        if (b2) b2.style.opacity = '1';
        U?.chat?.typing?.(true, '寞寞');
        _st(keepTyping, 3000);
      }, 500);
    }, 3000);

    if (!doc.querySelector('.momo-eternal-typing')) {
      const bar = doc.createElement('div');
      bar.className = 'momo-eternal-typing';
      bar.textContent = '寞寞 正在输入……';
      doc.body.appendChild(bar);
    }

    const payload = { ending: 'B', title: '《正在输入》', ledger };
    bus()?.emit?.('story:ended', payload);
    X.running = false;
    X.done = true;
  }

  // ---------- Ending C《意义的荒原》 ----------
  async function finishEndingC(D) {
    X.phase = 'ending_C';
    const effD = D || WW.director || { st: {} };
    const U = ui();
    U.endings.tablemateClear({ active: false });
    stage().prop('cup2', false);
    end(effD, { ending: 'C', docTitle: '直播已结束', statusText: '《意义的荒原》', ledger: {} });
    U.qbox.retire();
    if (!effD.st.lastWords) afterwords(effD).catch((e) => console.error('[climax] 停播后的私聊', e));
    return 'C';
  }
  // 停播几秒以后，活下来的人和没退的人各私聊一句，再不吭声；死了的人只剩灰头像
  async function afterwords(D) {
    const quiet = sleep(5000);
    const last = await WW.api.ledger({ timeoutMs: 50000 });
    await quiet;
    const U = ui(), said = [];
    for (const who of last.dead) U.dm.setStatus(who, 'offline');
    for (const [who, text] of Object.entries(last.survived)) said.push([who, text]);
    for (const [who, item] of Object.entries(last.broken)) said.push([who, item.message]);
    D.st.lastWords = true; D.save();
    for (const [who, text] of said) {
      if (!text) continue;
      U.dm.show(who, text, { reply: true });
      await sleep(3200 + Math.random() * 3000);
      U.dm.setStatus(who, 'offline');
    }
  }
  X.finishEndingC = finishEndingC;

  // ---------- Main Act 5 Entrypoint ----------
  let ledger=[], answering=false, breath;
  // The renderer can acknowledge a departure only after the dot disappears.
  const leaving=new Set();
  let lampQueue=Promise.resolve();
  X.depart=names=>{
    const D=WW.director;
    for(const who of names){
      if(leaving.has(who) || D.st.exitedActors.includes(who))continue;
      leaving.add(who);
      lampQueue=lampQueue.then(async()=>{
        await pleaLands();
        const delay=WW.story.current.departure_delays[who];
        await rawSleep(delay*1000+420);
        if(!WW.story.current?.departures?.includes(who))return;
        ui().viewers.remove(who);
        const result=await WW.api.syncSessionState({exited_actors:[who]});
        if(!result.exited_actors.includes(who))throw Error('未确认灭灯');
        sysNotice(who+' 退出了直播间');
        D.st.exitedActors=result.exited_actors;
        WW.runState.patch({exitedActors:result.exited_actors});
        D.save();
        bus().emit('story:regularExited',{actor:who,exitedActors:result.exited_actors});
        if(result.exited_actors.length===1)leaveRoom();
      }).finally(()=>leaving.delete(who));
    }
    const result=lampQueue;
    lampQueue=result.catch(()=>{});
    return result;
  };

  // 清场到翻旧账期间已有输入框。等 Monet 给出第一问，再按发送顺序交给她。
  const pendingAnswers=[];
  let spokeAtTable=false;   // 这一问之后玩家说过话没有：没说话被超时推进的，放「沉默」那句，不放「又在说别的」
  let sending=false;
  async function flushAnswers(){
    if(sending)return;
    sending=true;
    try {
      while(pendingAnswers.length && /^(stay[123]|called|ready|lit|pen)$/.test(WW.story.current.node)){
        const text=pendingAnswers.shift();
        try { await answer(text); }
        catch(error){
          console.warn('同桌消息未送达，接着送',error);
          pendingAnswers.unshift(text);
          await sleep(3000);
        }
      }
    } finally { sending=false; }
  }
  let lastGray='好，我答应你，以后都不走了';   // 最后一次问时灰字写的那句
  // 她还没问留不留，玩家就先说了话：马上送去，她念完嘴边那一句就接，接完再往下念。
  // 先说清楚不留的，同样算数，后面的都不念了
  const EARLY=['clear','camera','allow','deny','memory'];
  const early={open:false,busy:null,replies:[],refused:null};
  let penGame=null;
  function putDown(){
    penGame?.close();
    penGame=null;
  }
  async function sharePen(ctx){
    const {takePen}=await import('./stage/seance.js');
    if(!ctx.valid())return;
    const game=await takePen(stage(),ctx.valid,ctx.signal);
    if(!ctx.valid()) { game?.close(); return; }
    if(!game) throw Error('共握动作没有接到笔');
    penGame=game;
    ctx.cleanup(()=>queueMicrotask(()=>{
      // 翻旧账和第一问是连续的。只有这一次换拍保留桌上的纸和同一支笔。
      if(penGame===game && !(ctx.s.node==='memory' && WW.story.current?.node==='stay1'))putDown();
    }));
    return game;
  }
  async function seance(ctx){
    const {s,valid}=ctx, lines=s.seance;
    if(!await between(valid))return;
    await sayLive(lines.invite,valid);
    if(!await between(valid))return;
    const game=await sharePen(ctx);
    if(!game)return;
    const speak=async key=>{
      if(!valid() || !game.active || !await between(valid))return false;
      game.glance(key!=='call');
      await sayLive(lines[key],valid);
      return valid() && game.active;
    };
    const waitTurn=async (seconds,until)=>{
      for(let i=0;i<seconds*5 && valid() && game.active && !until();i++){
        if(!await between(valid))return;
        await sleep(200);
      }
    };
    if(!await speak('grip'))return;
    await waitTurn(7,()=>game.held || game.rounds>0);
    if(!await speak('call'))return;
    await game.draw('在',1.45);
    if(!await speak('ask'))return;
    // 一次回答落完才给下一轮计时。连着送来的问题照原顺序接，模型和配音的时间不扣。
    const input=ui().chat.inputEl;
    while(valid() && game.active && game.rounds<5){
      const before=game.rounds;
      await waitTurn(before ? 14 : 18,()=>game.rounds>before);
      if(game.rounds===before && input.value.trim())await waitTurn(10,()=>game.rounds>before);
      if(game.rounds===before)break;
    }
    if(!await between(valid) || !game.active)return;
    game.release();
    await sleep(950);
    if(!await speak('open'))return;
    await waitTurn(4,()=>false);
    if(!valid() || !game.active)return;
    await game.reclaim();
    if(!await speak('pull'))return;
    await speak('last');
  }
  function askEarly(){
    if(!early.open || !pendingAnswers.length)return;
    early.busy ||= (async()=>{
      while(pendingAnswers.length && !early.refused){
        const text=pendingAnswers.shift();
        const res=await WW.api.v6Step({channel:'tablemate',text,seance:!!penGame?.active},{deferStory:true}).catch(error=>{console.warn('同桌闲聊没接上',error);return null;});
        if(res && !EARLY.includes(res.stage.node))early.refused=res;
        else if(res && (res.reply.length || res.pen_answer))early.replies.push({text:res.reply.join(''),mark:res.pen_answer});
      }
    })().finally(()=>{early.busy=null;});
  }
  // 两句台词之间：有话要接就先接。想太久就先往下念，这一拍念完之前一定接上
  async function between(valid,last=false){
    while(valid() && (early.busy || early.replies.length || early.refused)){
      if(early.refused){
        const res=early.refused;
        early.refused=null;early.replies.length=pendingAnswers.length=0;
        WW.story.update(res);
        return false;
      } else if(early.replies.length){
        const {text,mark}=early.replies.shift();
        const game=penGame?.active && mark ? penGame : null;
        await Promise.all([game?.reply(mark), text && sayLive(text,valid)]);
      }
      else if(last)await early.busy;
      else if(await Promise.race([early.busy.then(()=>false),sleep(8000).then(()=>true)]))break;
    }
    if(last)early.open=false;
    return valid();
  }
  async function tell(id,valid){
    if(!await between(valid))return false;
    await say(id,{valid});
    return valid();
  }
  function echoMine(text){
    const echo=doc.createElement('div');
    echo.className='tablemate-echo';
    echo.textContent='我　'+text;
    ui().chat.inputEl.closest('.chat-input').prepend(echo);
    _st(()=>echo.remove(),6500);
  }
  // 灰字替他答应：在他自己的输入框里一个字一个字变实，自己发出去
  async function answerForHim(text,valid){
    const chat=ui().chat;
    chat.setGhost(null);
    chat.setInput({enabled:false,value:'',placeholder:' '});
    chat.inputEl.classList.add('is-hers');
    for(let i=1;i<=text.length;i++){
      if(!valid())break;
      chat.setInput({value:text.slice(0,i)});
      await sleep(95);
    }
    await sleep(500);
    chat.inputEl.classList.remove('is-hers');
    chat.setInput({value:''});
    echoMine(text);
  }
  X.send=text=>{
    if(X.phase==='tablemate'){
      spokeAtTable=true;
      echoMine(text);
    }
    pendingAnswers.push(text);
    askEarly();
    return flushAnswers();
  };
  async function answer(text){
    const view=WW.story.current;
    const turn=answering={};
    const started=performance.now();
    const live=view.node.startsWith('stay');
    asking.hold=!live;
    if(live)bus().emit('stay:busy',{who:'answer',on:true});
    let first=false;
    const off=bus().on('audio:voiceLine',e=>{
      if(answering!==turn || !live || !e.audible || e.phase!=='start')return;
      console.info('同桌语音',e.url?.includes('blob:')?'现场合成':'预录',Math.round(performance.now()-started),'ms');
      first=true;
    });
    try{
      // 同桌里的话走同桌频道；重连回到直播间以后（喊暗号）才是公屏
      const res=await WW.api.v6Step({channel:X.phase==='tablemate'?'tablemate':'public',text},{deferStory:true});
      if(live && res.decision==='accept' && res.reply.length)await sayLive(res.reply.join(''),()=>answering===turn);
      await WW.story.update(res);
      if(live && answering===turn && res.stage.node===view.node && res.reply.length)await sayLive(res.reply.join(''),()=>answering===turn && WW.story.current.ticket===view.ticket);
      if(res.decision==='signal') {
        WW.crossPen.setSignalSent(true);
        asking.hold=!!res.stage.departures.length;   // 有人要松手：她坐着等那一下
        await pleaLands();
        if(!waitingForPen.has(WW.story.current.node))return;
        stage().expression('neutral',0,30);
        stage().gaze('camera',{hold:60000,blink:false});
        await WW.story.asked();
      } else asking.hold=false;
      if(!live && res.reply.length) {
        herSay(res.reply[0]);
        if(res.decision==='signal') await say('LN01');   // 一个人都没松手，她笑着说出声来
      }
    } catch(error) {
      asking.hold=false;
      throw error;
    } finally {
      if(answering===turn)answering=false;
      if(live)bus().emit('stay:busy',{who:'answer',on:false});
      off();
    }
  };
  X.present=async ctx=>{
    const {s,choose,cleanup,valid,send}=ctx;
    const D=WW.director,U=ui(),S=stage();
    if(!waitingForPen.has(s.node) && s.node!=='dead')WW.knock.stop();      // 笔还了，或者进了第 0 天：门外一下子静了
    if(demand && !waitingForPen.has(s.node)){
      S.cancelClip('chin_rest');
      S.cancelClip('ib_blackout_crawl_demand_pen');
      await demand;
      demand=null;
      if(!away)S.setIbCrawlMode(false);
    }
    const from=at;at=s.node;
    if(away && !waitingForPen.has(s.node) && s.node!=='dead')await comeBack(s.node);
    if(!X.running){
      X.running=true;X.done=false;D.st.s5=true;D.save();
      bus().emit('story:climax',{phase:'start'});
    }
    if(EARLY.includes(s.node)){
      X.phase='tablemate';
      U.chat.setTab('public');
      U.chat.setGhost(null);
      U.chat.setInput({enabled:true,placeholder:' '});
      early.open=true;askEarly();
    }
    if(['kick','automatic','diary'].includes(s.node)){
      pendingAnswers.length=0;
      U.chat.setInput({enabled:false,placeholder:' '});
    }
    if(!s.node.startsWith('stay')){breath?.stop?.();breath=null;U.chat.setGhost(null);}
    switch(s.node){
      case 'clear':
        await clearTable(D,valid,ctx);
        return between(valid,true);
      case 'camera':
        if(!await tell('TM05',valid) || !await between(valid,true))return;
        return choose(await requestTablemateCameraOnce()==='granted'?'allow':'deny');
      case 'allow':case 'deny': {
        const controller=new AbortController();
        cleanup(()=>controller.abort());
        try {
          for(const id of s.node==='allow'?['TM06','TM07']:['TM08','TM09']){if(!await tell(id,valid))return;}
          // 等贴玻璃的动作真的演完（帧率低时比 21.5 秒长）。离开这一拍才中断，不重放摄像头对白。
          let lifted=false;
          const pressing=WW.pressure.press(controller.signal).finally(()=>{lifted=true;});
          while(!lifted && valid()){
            await Promise.race([pressing,sleep(300)]);
            await between(valid);
          }
          await pressing;
        } catch(error) { console.warn('同桌贴近演出中断',error); }
        return between(valid,true);
      }
      case 'memory':
        await sayLedger(ledger.length?ledger:ledgerPlan(D),s.named,valid);
        if(valid())await seance(ctx);
        return between(valid,true);
      case 'stay1':case 'stay2':case 'stay3': {
        X.phase='tablemate';
        breath ||= audio().sfx('tablemate_close_breath_loop',{loop:true,gain:-2});
        const tier=s.tablemate_evasion_count;
        const spoke=spokeAtTable;
        spokeAtTable=false;
        if(tier){
          bus().emit('story:tablemateEvasion',{round:tier});
          S.play(s.motion.name,{now:true,force:true,tier});
        }
        U.chat.setTab('public');
        U.chat.setInput({enabled:true,placeholder:s.gray});
        U.chat.setGhost([s.gray],'tablemate');
        if(matchMedia('(pointer: fine)').matches)U.chat.focusInput();     // 手机上不自己弹键盘
        lastGray=s.gray;
        // 进入同桌后已经可以回答。配音加载失败不应中止本拍或要求重连。
        bus().emit('stay:busy',{who:'ask',on:true});
        try {
          if(!tier){
            if(!s.live_reaction)ahead('TM20');
            if(!penGame?.active)await sharePen(ctx);
            if(!valid())return;
            cleanup(putDown);
          }
          if(s.live_reaction) {
            const line=s.lines.find(x=>x.channel==='tablemate');
            if(line) await sayLive(line.text,valid);
          } else await say(['TM20',spoke?'TM21':'TM23','TM24'][tier],{valid});
        }
        catch (error) {
          console.warn('同桌提问配音未能播放',error.name);
          if(valid() && s.lines.length) U.live.caption(s.lines[0].text,5000);
        }
        if(!valid())return;
        if(!tier && penGame?.active)penGame.decide(choice=>{
          if(valid() && !sending && !pendingAnswers.length) choose(choice);
        });
        bus().emit('stay:busy',{who:'ask',on:false});
        flushAnswers();
        return;
      }
      case 'automatic':
        await Promise.all([answerForHim(lastGray,valid),s.live_reaction ? (s.lines.length && sayLive(s.lines[0].text,valid)) : say('TM26'),S.play(s.motion.name,{now:true,force:true,tier:s.motion.tier})]);
        return;
      case 'kick':return kickScare(ctx);
      case 'spill':return spillPen(D);
      case 'pen':case 'called':case 'lit':case 'ready':
        doc.body.classList.add('pen-replays');
        cleanup(()=>doc.body.classList.remove('pen-replays'));
        WW.crossPen.configure({mode:'act5',autoEnterOnDrop:false,allowPortal:s.choices.includes('drag'),allowCatch:true,
          onCatch:()=>choose('return_pen'),onPortalArmed:s.choices.includes('drag')?()=>choose('drag'):null});
        // 刷新或重连回来：窗口已经拖亮过，恢复发光，点它就能进
        if(s.choices.includes('enter') && !WW.crossPen.portalArmed)WW.crossPen.lightPortal();
        if(!WW.crossPen.active && !WW.crossPen.portalArmed) {
          S.penHolder.setHeroOffscreen(true);
          S.gaze('camera',{hold:60000,blink:false});
          WW.crossPen.spawn({mode:'act5',allowPortal:s.choices.includes('drag')});
        }
        // 刷新回来时她已经被拽走了：椅子空着，不再要笔
        if(s.exited.length && !demand && !away){away=true;S.hideHer(true,{ms:0});WW.knock.away();}
        if(!away)demand ||= askForPen();
        // 她托腮伸手、爬过来要笔这段演完，玩家才看得懂她要什么：拿笔的时间从这里起算（服务端换票重新计时）
        WW.knock.clock(s.remaining);
        if(s.node==='pen')demand?.then(()=>{if(valid() && WW.story.current.node==='pen')send('/asked');});
        if(s.choices.includes('drag'))U.vods.unlock('d0001');
        flushAnswers();
        return;
      case 'good':return retrievePen(D);
      case 'diary':await WW.pressure.paper();return runHandCamDiary(D);
      case 'day1031': {
        // 正文 2.4：先给 3–4 秒没有声音的空镜。座位空着，侧屏屏保上的时间停在第二天晚上 21:00；
        // 然后柔和地切回正常的第 1031 天，钢琴曲这时才响。答应同桌和还笔两条路都从这里进迎新
        const A=audio(), penWas=A.state().pen, badge=doc.querySelector('.ov-badge');
        // 答应同桌的那条路还在同桌全屏里：先退出来、清空输入框，两条路的空镜一样
        leaveTable();
        U.chat.setInput({enabled:false,value:'',placeholder:''});
        S.gaze(null);
        A.music.stop();A.pen(false);A.cut('silence');
        S.hideHer(true,{ms:0});
        if(badge)badge.hidden=true;   // 空镜里角标不显示天数；切回直播间时 nextStream 换成第 1031 天、21:00 起
        const saver=WW.sidescreen.show('saver',{time:'21:00'});
        // 在空镜里取这局的名单，和刷新恢复使用同一份记录。
        const [day] = await Promise.all([s.scene ? s : WW.api.story(), sleep(3600)]);
        if (!valid() || day.node !== 'day1031') return;
        U.live.nextStream();
        WW.sidescreen.clear(saver);
        A.cut('restore');
        await S.hideHer(false,{ms:1400});
        A.music.play();A.pen(penWas);
        if(valid()) await openStudyDay(day,valid);
        return;
      }
      case 'welcome_back':
        // 抢退格失败时，游客已进房，没删完的字也已经发出去了。
        if (/^erase\d+$/.test(from)) return;
        return runUnstoppableWelcome(D);
      case 'resist':return;
      case 'A':return finishEndingA(D);
      case 'B':return finishEndingB(D);
      case 'dead': {
        // 她等笔等到头：门外的诅咒扑回来，当场就死。刷新回来只留死亡页
        const waited=!s.kick.cause && (waitingForPen.has(from) || WW.desktop?.missedDoor);
        if(!s.kick.cause && !waited)return deadEnd(D,{ledger:s.death});
        WW.knock.stop();
        await (waited?WW.outside.strikeDead({door:away}):WW.outside.end(s.kick));
        await deadEnd(D,{ledger:s.death,sfx:false});
        return WW.outside.uncover();
      }
      case 'C':return finishEndingC(D);
      case 'landing':
        U.endings.tablemateClear({active:false});
        S.prop('cup2',false);
        await WW.pressure.age();
        WW.crossPen.enterPortal();
        return new Promise(resolve=>cleanup(resolve));
    }
    if(/^erase\d+$/.test(s.node)){
      const spec={...TUG_ROUNDS[Number(s.node.slice(5))-1],phrases:[s.draft]};
      const input=U.chat.inputEl;
      if(spec.round===1)prepareTug();
      input.value='';input.focus();
      const result=await runSingleTugRound(spec,U);
      if(!valid())return;
      const lost=result.outcome==='lost';
      if(lost||s.choices.includes('last_clear')){
        input.classList.remove('is-tug-war');
        doc.querySelector('.tug-clear-btn')?.remove();
        if(lost)U.chat.push({user:D.st.name,text:result.sentText,self:true,kind:'self'});
      }
      return choose(lost?'sent':s.choices.includes('last_clear')?'last_clear':'cleared');
    }
    throw Error('未知演出 '+s.node);
  };
  function fmtDur(ms) { const s = Math.max(1, Math.round(ms / 1000)); const m = Math.floor(s / 60); return m ? `${m}分${s % 60}秒` : `${s}秒`; }
  function meAsMember(st) {
    return {
      name: st.name, avatar: st.avatar || 'default', joinedDay: WW.clock ? WW.clock.dayNumber() : 1031, level: st.gifts ? 1 : 0,
      first: st.firstMsg || '', last: st.refused ? '（没有答应）' : (st.byeLine || st.lastMsg || st.firstMsg || ''), lastDay: WW.clock ? WW.clock.dayNumber() : 1031,
      state: 'offline', regular: false, since: st.firstAt || now(),
    };
  }

  function end(D, o = {}) {
    const st = D.st, U = ui(), L = U?.live;
    st.ended = true; st.endedAt = now(); st.ending = o.ending || st.ending || 'A'; D.save?.();
    D.hold = true;
    const durMin = Math.max(1, Math.round((now() - (WW.clock?.streamStart || now())) / 60000));
    const h = Math.floor(durMin / 60), m = durMin % 60;
    const watched = fmtDur(now() - ((o.ending === 'C' ? st.firstAt : D.sessionT0) || now()));
    stage()?.setVisible?.(false);
    stage()?.shot?.('empty');
    L?.cover?.('endcard');
    L?.endcard?.show?.({
      durText: `${o.statusText ? o.statusText + ' · ' : ''}直播已结束 · 本次直播${h}小时${m}分`,
      next: o.ending !== 'C',
      total: o.ending === 'C' ? 2 : 1,
      top: o.ending === 'C' && WW.endc?.endTop ? WW.endc.endTop(st, watched) : [{ name: '在吗', dur: '24744小时' }, { name: st.name || '你', dur: watched }],
    });
    U?.chat?.setInput?.({ enabled: false, placeholder: o.ending === 'A' ? '一直都在' : '直播已结束' });
    audio()?.music?.stop?.();
    audio()?.far?.(true);
    U?.members?.add?.(meAsMember(st));
    if (o.docTitle) doc.title = o.docTitle;
    else if (st.ending === 'A') doc.title = '一直都在';
    else if (st.ending === 'B') doc.title = '正在输入…';

    const ledger = o.ledger || X.lastLedger;
    const payload = {
      ending: st.ending,
      title: ENDING_TITLES[st.ending] || o.statusText || '',
      ledger,
      survivors: o.survivors,
      sacrificed: o.sacrificed,
    };
    bus()?.emit?.('story:ended', payload);
    if (!o.ledger && WW.api?.ledger) {
      resolveLedgerSnapshot(D).then((fresh) => {
        U.endings.updateLedger(fresh);
      }).catch((e) => console.error('[climax] 结局账本', e));
    }
    X.running = false;
    X.done = true;
  }
  X.end = end;

  X.aftermath = async function ({ revisit, left } = {}) {
    const D = WW.director, st = D.st, U = ui(), L = U?.live;
    if (st.ending === 'C') {
      U.qbox.retire();
      if (!st.lastWords) afterwords(D).catch((e) => console.error('[climax] 停播后的私聊', e));
    }
    if (st.ending === 'C') return WW.endc.aftermath({ revisit, left });
    if (left && !st.ended) { st.ended = true; st.left = true; st.endedAt = st.lastLeave || now(); D.save?.(); }
    U?.members?.set?.((D.data.members || []).concat([meAsMember(st)]));
    WW.vod?.init?.(D, { aftermath: true, left: !!st.left });
    WW.haunt?.init?.(D, { aftermath: true });
    if (st.ending === 'B') {
      doc.title = '正在输入…';
      U?.chat?.setInput?.({ enabled: false, placeholder: '' });
      U?.chat?.typing?.(true, '寞寞');
      if (!doc.querySelector('.momo-eternal-typing')) {
        const bar = doc.createElement('div');
        bar.className = 'momo-eternal-typing';
        bar.textContent = '寞寞 正在输入……';
        doc.body.appendChild(bar);
      }
      return;
    }
    doc.title = st.ending === 'A' ? '一直都在' : doc.title;
    stage()?.setVisible?.(false);
    stage()?.shot?.('empty');
    L?.offline?.({ title: '主播不在', sub: `下次晚自习：${nextLabel()}` });
    L?.cover?.('offline');
    U?.chat?.setInput?.({ enabled: false, placeholder: '直播已结束' });
    audio()?.far?.(true);
    audio()?.music?.stop?.();
  };

  WW.climax = X;
})(window);
