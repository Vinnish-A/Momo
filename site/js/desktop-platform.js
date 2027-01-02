// 同源平台保留房间、草稿和音轨。切回实机只收起目录，不卸载两个页面。
(() => {
  'use strict';
  const WW = window.WW = window.WW || {};
  let frame, catalog, target = null, visible = true, knocking = false, muted = false, people;

  // 牌子随这一局走。摘下只影响下次开口前的显示，切房不会重新佩戴。
  let removed = false;
  function moliLabel() {
    const level = WW.story.current?.room.moli?.level;
    if (!level) return null;
    return WW.ui._.t('fanBadge') + ' Lv.' + Math.max(level, Math.min(20, WW.perks.cocoaSent()));
  }
  const moli = () => removed ? null : moliLabel();
  function paintMoli(button, label) {
    button.hidden = !label;
    if (!label) return;
    const action = removed ? '佩戴' : '取消佩戴';
    button.title = action;
    button.setAttribute('aria-label', action + label);
    button.setAttribute('aria-pressed', String(!removed));
    button.innerHTML = WW.ui._.badgeHtml(label);
  }
  function refreshMoli() {
    const label = moliLabel();
    if (!label) removed = false;
    WW.ui.chat.setSelf({badge:WW.perks.badges()});
    // 小窗会搬走整块公屏，始终从输入框找它。普通房换台时则会重建工具条。
    const main = WW.ui.chat.inputEl.closest('.chat-input').querySelector('.nm-moli');
    paintMoli(main, label);
    const other = frame.contentDocument?.querySelector('.nm-moli');
    if (other) paintMoli(other, label);
    const roster=frame.contentDocument?.querySelector('.channel-self-badge');
    if (roster) roster.innerHTML=WW.ui._.badgeHtml(moli());
  }
  function revealMoli() {
    if (removed) {
      removed = false;
      refreshMoli();
    }
    return moli();
  }
  function moliButton() {
    const button = WW.ui._.el('button', {class:'nm-moli', type:'button'});
    button.onclick = () => {
      removed = !removed;
      refreshMoli();
    };
    paintMoli(button, moliLabel());
    return button;
  }

  // 首页、侧栏和推荐共享三张实景封面。缩略图不启动独立的直播时钟。
  const cover = id=>'var(--nm-cover-'+id+',url(/platform/'+id+'.jpg))';
  function makeRail(rooms, current, navigate) {
    const {el} = WW.ui._;
    const offAir = WW.store.get('nmOffAir',[]);
    const rail = el('nav', {id:'nm-rail', 'aria-label':'正在直播'});
    for (const [id, room] of Object.entries(rooms)) {
      if (id === current || room.clip) continue;
      const tile = el('button', {type:'button', 'data-room':id, title:room.title});
      tile.disabled = offAir.includes(id);
      tile.append(
        el('span', {class:'nm-cover', style:{backgroundImage:cover(id)}}),
        el('span', {}, el('b', {text:room.name}),
          el('small', {}, el('span', {text:room.tag + ' · '}), el('span', {class:'nm-viewers', 'data-count':id, text:room.people.toLocaleString('en-US')}), ' 人')),
      );
      tile.onclick = () => navigate(id);
      rail.append(tile);
    }
    return rail;
  }

  async function addRail() {
    const {rooms} = await import('/platform/rooms.js');
    document.getElementById('info-bar').after(makeRail(rooms, 'momo', id => WW.desktop.leave(id)));
    catalog?.paintDirectory();
  }

  async function loadQuietViewers(){
    const response=await fetch('/data/quiet_viewers.json');
    if(!response.ok)throw Error('寞寞观众名单 '+response.status);
    const {names}=await response.json();
    const icons=['cat','star','default','lamp','umbrella','cocoa'];
    WW.ui.viewers.setRegulars(names.map((name,i)=>({
      name,avatar:icons[(name.codePointAt(0)+i)%icons.length],
      since:Date.now()-(180+(i*137)%837)*86400000,
      follows:1+(i*31+36)%151
    })));
  }

  function init() {
    loadQuietViewers();
    addRail();
    document.querySelector('#chat .ci-tools').append(moliButton());
    WW.bus.on('story:sync', refreshMoli);
    WW.bus.on('gift:send', refreshMoli);
    frame = document.createElement('iframe');
    frame.id = 'desktop-platform';
    frame.title = '寞寞';
    frame.allow = 'autoplay; fullscreen';
    frame.src = '/platform/catalog.html';
    frame.addEventListener('load', () => {
      WW.desktopMark.attach(frame.contentDocument);
      catalog = frame.contentWindow.catalog;
      catalog.setMuted(muted);
      if (people != null) catalog.setCount(people);
      if (visible) catalog.show(target);
      catalog.door(knocking);
    });
    frame.hidden = !visible;
    document.body.append(frame);
  }

  WW.desktopPlatform = {
    returning:()=>catalog?.returning(),
    init, makeRail, cover, moli, moliButton, revealMoli,
    show(room = null) {
      visible = true;
      target = room;
      if (frame) {
        frame.hidden = false;
        frame.focus({preventScroll:true});
      }
      catalog?.show(room);
    },
    hide() {
      visible = false;
      if (frame) frame.hidden = true;
      catalog?.hide();
    },
    room: () => visible ? (catalog ? catalog.room() : target) : null,
    door(on) {
      if (knocking === on) return;
      knocking = on;
      catalog?.door(on);
    },
    setMuted(on) {
      muted = on;
      catalog?.setMuted(on);
    },
    setCount(n) {
      people = n;
      catalog?.setCount(n);
    },
  };
})();
