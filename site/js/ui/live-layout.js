// 直播间只留一份模板。取原始骨架时，舞台、公屏、提问箱和私信都还没装入。
(function (WW) {
  'use strict';
  const {ui} = WW;
  const {el, t, esc, icon} = ui._;
  const skeleton = document.querySelector('#view-live .live-row').cloneNode(true);
  const below = document.querySelector('#view-live .below').cloneNode(true);
  // 普通房只用自己的推荐和会员资料，克隆时剔除寞寞的回放、作品入口。
  below.querySelector('.below-main').replaceChildren();
  below.querySelector('.sec-more').remove();
  const page = () => el('main', {id: 'view-live', class: 'view'}, skeleton.cloneNode(true), below.cloneNode(true));

  function overlay() {
    const $ = {};
    $.badge = el('div', { class: 'ov ov-badge', hidden: true },
      el('span', { class: 'live', html: '<i></i>' + esc(t('badgeLive')) }),
      el('span', { class: 'txt' }, ($.badgeText = el('span', { class: 'bt' })), ($.up = el('span', { class: 'up tnum' }))));
    $.right = el('div', { class: 'ov ov-right' },
      ($.mic = el('span', { class: 'ov-chip ov-mic', hidden: true })),
      ($.count = el('span', { class: 'ov-chip ov-count', hidden: true })));
    return $;
  }
  function controls() {
    const ctl = el('div', { class: 'ctl', role: 'toolbar', 'aria-label': t('ctl.settings') });
    const cb = (name, label, onclick) => el('button', { class: 'cb', type: 'button', 'aria-label': label, title: label, html: icon(name), onclick });
    return {ctl, cb};
  }
  function hostBar(bar, avatar, fold, extras = [], bell) {
    const titleEl = el('h1', { id: 'stream-title' });
    const tagsEl = el('div', { class: 'ib-meta' });
    const likeBtn = el('button', { class: 'act act-like', type: 'button', 'aria-label': t('likeAria') });
    const followersEl = el('span', { class: 'followers' });
    const followBtn = el('button', { class: 'act act-follow', type: 'button' },
      el('span', { class: 'follow-off', html: icon('plus') + esc(t('follow')) }),
      el('span', { class: 'follow-on', html: icon('check') + esc(t('followed')) }));
    bar.append(
      el('div', { class: 'ib-host' },
        el('div', { class: 'ib-av' }, avatar, el('span', { class: 'lv', text: t('liveDot') })),
        el('div', { class: 'ib-main' }, titleEl, tagsEl),
        fold),
      el('div', { class: 'ib-actions' }, likeBtn, ...extras, followersEl, followBtn, bell));
    return {titleEl, tagsEl, likeBtn, followersEl, followBtn};
  }

  function publicChat() {
    const head = el('div', { class: 'chat-head' });
    const tabBar = el('div', { class: 'chat-tabs', role: 'tablist', 'aria-label': '互动栏切换' });
    const tabPublicBtn = el('button', { class: 'ctab is-on', type: 'button', role: 'tab', 'data-ctab': 'public', 'aria-selected': 'true', text: t('tabPublic') || '公屏' });
    const bodyWrap = el('div', { class: 'chat-body' });
    const list = el('div', { class: 'chat-list', role: 'log', 'aria-live': 'off', tabindex: '0' });
    return {head, tabBar, tabPublicBtn, bodyWrap, list};
  }
  function composer(input, ghostMirror, ghostTake) {
    const ciField = el('div', { class: 'ci-field' }, input, ghostMirror);
    const messageLimit = 2000;
    const cc = el('span', { class: 'cc tnum', text: '0/' + messageLimit });
    const sendBtn = el('button', { class: 'ci-send', type: 'button', disabled: true, 'aria-label': t('send'), title: t('send'), html: icon('send') });
    const ciBox = el('div', { class: 'ci-box' }, ciField, cc, ghostTake, sendBtn);

    const emoBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': t('emotePanel'), title: t('emotePanel'), 'aria-haspopup': 'dialog', html: icon('smile') });
    return {ciField, messageLimit, cc, sendBtn, ciBox, emoBtn};
  }
  ui.liveLayout = {page, hostBar, overlay, controls, publicChat, composer};
})(window.WW);
