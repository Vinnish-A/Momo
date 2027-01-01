// 同源平台保留房间、草稿和音轨。切回实机只收起目录，不卸载两个页面。
(() => {
  'use strict';
  const WW = window.WW = window.WW || {};
  let frame, catalog, target = null, visible = true, knocking = false, muted = false, people;

  function makeRail(rooms, current, navigate) {
    const {el} = WW.ui._;
    const rail = el('nav', {id:'nm-rail', 'aria-label':'正在直播'});
    for (const [id, room] of Object.entries(rooms)) {
      if (id === current) continue;
      const tile = el('button', {type:'button', 'data-room':id, title:room.title});
      tile.append(
        el('img', {src:'/platform/' + id + '.jpg', alt:''}),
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
  }

  function init() {
    addRail();
    frame = document.createElement('iframe');
    frame.id = 'desktop-platform';
    frame.title = '能猫直播';
    frame.allow = 'autoplay; fullscreen';
    frame.src = '/platform/catalog.html';
    frame.addEventListener('load', () => {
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
    init, makeRail,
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
