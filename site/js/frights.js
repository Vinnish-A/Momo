// 演出只读本局的消息和控件。页面坐标一直留在浏览器里。
(function ({ WW }) {
  const B = WW.bus, D = WW.director;
  const player = () => document.querySelector('#player');
  const input = () => WW.ui.chat.inputEl.closest('.ci-box');
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  let timer, near = false, watching = false;
  B.on('games:start', ({ kind, opts }) => {
    if (kind !== 'focus' || !opts?.storyFocus) return;
    watching = true;
    // 两版游戏都把真实剩余时间画在这里。读倒计时，不能从开场卡开始算。
    let previous = 6;
    timer = setInterval(() => {
      const match = document.querySelector('.wwg-info')?.textContent.match(/剩(\d+)秒/);
      if (!match || +match[1] >= previous) return;
      previous = +match[1];
      near = true;
      WW.audio.focusPen(previous);
    }, 80);
  });
  function normal() {
    clearInterval(timer);
    watching = false;
    if (near) WW.audio.focusPen(null);
    near = false;
  }
  B.on('games:end', ({ kind, reason, detail }) => {
    if (kind !== 'focus' || !watching) return;
    clearInterval(timer);
    if (detail?.error || reason === 'busy') normal();
    else if (near) WW.audio.focusPen(0);
  });

  // 一张位移图作用在整页上。公屏滚动位置、输入焦点和 WebGL 帧都留在原处。
  function tear() {
    if (D.st.stage !== 4 || document.getElementById('paper-split')) return;
    const box = input(), {x,y} = center(box);
    const orb = document.querySelector('#qbox-orb');
    const q = orb?.offsetWidth ? center(orb) : {x:x*.92, y:y*.76};
    const map = document.createElement('canvas');
    map.width = innerWidth;
    map.height = innerHeight;
    const g = map.getContext('2d');
    g.fillStyle = '#808080';
    g.fillRect(0,0,map.width,map.height);
    g.beginPath();
    // 浮动提问箱可以被玩家拖动。先穿过公屏，再从上向下依次穿过两个控件。
    const [a,b] = [{x,y},q].sort((u,v)=>u.y-v.y);
    g.moveTo(0, y*.16);
    for (const [u,v] of [[.32,.26],[.34,.25],[.57,.45],[.56,.47],[.78,.60],[.9,.72]]) {
      g.lineTo(x*u,y*v);
    }
    g.lineTo(a.x,a.y);
    g.lineTo(b.x,b.y);
    g.lineTo(b.x+20,innerHeight);
    g.lineTo(0,innerHeight);
    g.fillStyle = '#15da80';
    g.fill();
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.style.cssText = 'position:fixed;width:0;height:0';
    svg.innerHTML = '<filter id="paper-split" filterUnits="userSpaceOnUse" x="0" y="0" width="'+innerWidth+'" height="'+innerHeight+'" color-interpolation-filters="sRGB">'+
      '<feImage href="'+map.toDataURL()+'" preserveAspectRatio="none" result="fold"/>'+
      '<feDisplacementMap in="SourceGraphic" in2="fold" scale="14" xChannelSelector="R" yChannelSelector="G"/></filter>';
    document.body.append(svg);
    const lamp = document.createElement('div');
    lamp.style.cssText = 'position:absolute;inset:0;background:radial-gradient(ellipse at 70% 33%,#ff1747ad,transparent 50%);z-index:9;pointer-events:none';
    player().append(lamp);
    const root = document.documentElement;
    const previous = root.style.filter;
    root.style.filter = 'url(#paper-split)';
    WW.audio.sfx('paper_tear_pen', { bus: 'fx', pos: {x:0,y:-.2,z:-.45} });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.style.filter = previous;
      svg.remove();
      lamp.remove();
      if (D.st.stage === 4) box.style.translate = '2px';
    }));
  }

  let closeAt, visitor, palm;
  const center = el => {
    const r = el.getBoundingClientRect();
    return { x:r.left + r.width/2, y:r.top + r.height/2 };
  };
  document.addEventListener('click', e => {
    if (D.herAway && D.st.stage === 4 && e.target.closest('button,.mw-bg')) {
      const point = e.detail ? { x:e.clientX, y:e.clientY } : center(e.target);
      closeAt = point;
      let closed = false;
      const off = B.on('modal:close', () => { closed = true; });
      setTimeout(() => {
        off();
        if (!closed && closeAt === point) closeAt = null;
      },0);
    }
  }, true);
  function chair() {
    closeAt = null;
    if (near) WW.audio.focusPen(0,true);
  }
  // 回座途中由走路和坐下的动作控制头。回到直播机位才接管视线。
  async function back() {
    normal();
    setTimeout(WW.ui.live.curtainReturn, 12000);
    if (!closeAt) return;
    const { x,y } = closeAt;
    closeAt = null;
    const result = await WW.action.perform({id:'seat_button_gaze',args:{target:WW.stage.pagePoint(x,y),ms:8000}});
    if (!result.slot) return result;
    WW.stage.lookAtPage(x,y,{head:1,blink:false,hold:300});
    setTimeout(() => {
      if (D.st.stage === 4 && !D.herAway) WW.stage.gaze('desk',{hold:7700,follow:.94,slow:2.4});
    },300);
  }

  function clickCap() {
    const sound = () => WW.audio.sfx('cap', { gain:-8, room:true });
    WW.action.perform({id:'thumb_cap_twice',args:{onClick:sound}}).then(result => {
      if (result.slot) sound();
    });
  }
  // 只承接已上屏的剧本原句。坐标每帧重取，公屏滚走以后看最后一个可见位置。
  B.on('chat:arrived', ({id,user,text,self}) => {
    if (!id || self || typeof text !== 'string') return;
    if (palm && user==='芝士焗饭' && text==='拿到了，没事了') borrowed();
    const phrase = text.replace(/[，,。？?！!\s]/g,'');
    if (D.st.stage === 2 && (!WW.story?.current || WW.story.current.node === 'visitor') && phrase === '真就一直坐着啊脖子不累吗' && !visitor) {
      const row = document.querySelector('#chat .msg[data-id="'+CSS.escape(id)+'"]');
      if (!row) return;
      let last;
      const target = () => {
        const p = center(row);
        if (row.offsetWidth && p.y>0 && p.y<innerHeight) last = WW.stage.pagePoint(p.x,p.y);
        return last;
      };
      const args = { target, control:{release:false} };
      const turn = visitor = { args };
      turn.result = WW.action.perform({id:'visitor_stair_turn',args}, {
        onStart: () => { turn.started = performance.now(); }
      });
    }
    if (D.st.stage === 3 && (!WW.story?.current || WW.story.current.node === 'downstairs') && user === '芝士焗饭' && phrase === '太饿了下去拿个外卖很快回来' && !palm) {
      const args = { control:{release:false} };
      palm = { args, result:WW.action.perform({id:'left_palm_wait',args}) };
    }
  });
  async function release(item) {
    if (!item) return;
    item.args.control.release = true;
    const result = await item.result;
    if (result.error && !result.slot) throw Error(result.error);
  }
  async function beforeKick() {
    if (visitor?.started != null) await wait(Math.max(0,9500-(performance.now()-visitor.started)));
  }
  function kicked() { const end=release(visitor); visitor=null; return end; }
  function borrowed() { const end=release(palm); palm=null; return end; }
  B.on('story:stage', ({stage}) => {
    if (stage !== 4) input().style.translate = '';
    if (stage !== 3 && stage !== 4) normal();
    if (stage !== 2) kicked();
    if (stage !== 3) borrowed();
  });
  WW.frights = { tear, chair, back, clickCap, beforeKick, kicked, borrowed };
})(window);
