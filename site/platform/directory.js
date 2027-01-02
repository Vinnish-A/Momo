// 榜单按直播间人气排，封面显示房内实际在线人数，两项数字独立。
import {records,historyCard} from './history.js';
import {rooms} from './rooms.js';

const tags = [...new Set(['全部','游戏','音乐','美食','助眠','自习','慢直播', ...Object.values(rooms).map(r=>r.tag)])];
const featuredHeat = {momo:1286000, game:327000, sing:182000, asmr:96000, kitchen:68000, study:8300, gunmu:1, lantern:43000, vinyl:82000, tide:24000};
const picks = Object.keys(featuredHeat);
const score = id => rooms[id].heat ?? featuredHeat[id];
const ranking = Object.keys(rooms).sort((a,b)=>score(b)-score(a));
const recommended = picks.concat(ranking.filter(id=>!picks.includes(id)));

const flame = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.7 1c.5 5.1-3.8 5.9-3.6 10.1-2.1-1-2.7-2.4-2.8-4-2.5 2.6-4 5.6-4 8.2 0 4.4 3.8 7.5 8.7 7.5s8.7-3.5 8.7-8.3c0-5.2-2.6-10.1-7-13.5Z"/><path fill="#fff" d="M9 19.4c0-2 2.6-3.5 3-6.2 1.3 1.3 3.1 3.3 3.1 6.1a3.1 3.1 0 0 1-6.1.1"/></svg>`;
const people = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`;
const avatar = id => `<i class="avatar ${id}" style="background-image:url(${id==='momo'?'/avatar.png':id+'.jpg'})"></i>`;
const badge = id => `<span class="badge">${rooms[id].tag}</span>`;

function leaderboard(haunt,offAir) {
  const rows=ranking.filter(id=>!offAir(id)).map((id,i)=>{
    const shown=haunt?'momo':id;
    const n=score(id);
    return `<button data-rank="${id}">
      <span class="place">${i+1}</span>${avatar(shown)}<b>${rooms[shown].name}</b>${badge(shown)}
      <span class="heat">${flame}${n>=10000?(n/10000).toFixed(1)+'万':n.toLocaleString('en-US')}</span>
    </button>`;
  }).join('');
  return `<section class="ranking"><h2>${flame}全站人气榜</h2><div class="ladder">${rows}</div></section>`;
}

export function listing({section, filter, query, featured, following, haunt, offAir, rejected, day, cover}) {
  const title = id => id==='momo' ? '陪你学习的第 '+day+' 天' : rooms[id].title;
  function preview(id) {
    if (offAir(id)) return `<div class="picture offline" style="background-image:${cover(id)}"><span>已下播</span></div>`;
    const image=id==='momo' ? (haunt?'vacant':rejected?'watching':id) : id;
    return `<div class="picture" style="background-image:${cover(image)}">
      ${rooms[id].clip ? '' : '<span class="live"><i></i>直播中</span>'}
      <span class="people">${people}<span data-count="${id}">${rooms[id].people.toLocaleString('en-US')}</span></span>
    </div>`;
  }
  function card(id,label='') {
    return `<button class="card" data-room="${id}" ${offAir(id)?'disabled':''} title="${title(id)}">
      ${preview(id)}
      <b>${title(id)}</b><div class="info">${avatar(id)}<span>${rooms[id].name}</span>${label||badge(id)}</div>
    </button>`;
  }
  const full=section==='home' && filter==='全部';
  const heading={home:'正在直播', history:'最近看过', following:'我的关注', search:'搜索'}[section];
  const tabs=section==='home' ? `<div class="tabs">${tags.map(tag=>
    `<button data-filter="${tag}" aria-pressed="${filter===tag}" class="${filter===tag?'on':''}">${tag}</button>`).join('')}</div>` : '';
  const headline=`<div class="headline"><h1><i aria-hidden="true"></i>${heading}</h1>${tabs}</div>`;
  let list=recommended;
  if (section==='history'){
    const entries=records(rooms,haunt);
    if(entries.length)return headline+'<div class="catalog history-list">'+entries.map(row=>historyCard(row,card,avatar)).join('')+'</div>';
    list=[];
  }
  if (section==='following') list=list.filter(following);
  if (section==='search') {
    const index=str=>str.toLowerCase().replace(/\s+/g,'');
    const term=index(query);
    list=list.filter(id=>{
      const r=rooms[id];
      return [r.name,r.title,r.tag,title(id),r.subject,id==='momo'?'momo':''].some(s=>s && index(s).includes(term));
    });
  }
  if (filter!=='全部') list=list.filter(id=>rooms[id].tag===filter);
  if(!list.length) {
    const empty={history:'还没有观看记录', following:'还没有关注的主播', search:'没有找到相关直播'};
    return headline+`<p class="empty">${empty[section]}</p>`;
  }
  const hero = full ? `<div class="showcase"><section class="spot">
    <button class="featured" data-room="${featured}">
      ${preview(featured)}
      <div class="caption">${avatar(featured)}<div><h2>${title(featured)}</h2><p>${rooms[featured].name}<i></i>${rooms[featured].tag}</p></div></div>
    </button>
    <div class="dots">${picks.filter(id=>!offAir(id)).map(id =>
      `<button data-feature="${id}" class="${featured===id?'on':''}" title="${rooms[id].title}" aria-label="${rooms[id].name}" aria-pressed="${featured===id}"></button>`).join('')}</div>
  </section>${leaderboard(haunt,offAir)}</div>` : '';
  return headline + hero + `<div class="catalog">${list.filter(id=>!full || id!==featured).map(id=>card(id)).join('')}</div>`;
}
