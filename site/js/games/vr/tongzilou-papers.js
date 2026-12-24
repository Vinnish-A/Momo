// 楼里贴的两张公文纸：水电催缴单、消杀通知。墙上的贴图和凑近看用同一套排版，
// 按给的宽度和字号折行，表格列宽跟着纸走，字不会出框。
const SERIF = '"Noto Serif CJK SC","Songti SC","SimSun",serif';
const SANS = '"Noto Sans CJK SC","PingFang SC","Microsoft YaHei",sans-serif';
const HAND = '"LXGW WenKai","Kaiti SC","KaiTi","STKaiti","Noto Serif CJK SC",serif';

function wrap(g, text, width, indent = 0) {
  const lines = [];
  let line = '', room = width - indent;
  for (const ch of text) {
    if (line && g.measureText(line + ch).width > room && !'，。、；：！？）”·'.includes(ch)) {
      lines.push(line); line = ''; room = width;
    }
    line += ch;
  }
  return lines.concat(line);
}

// 先量一遍算出高度，再照着画一遍
function sheet(width, base, draw) {
  const probe = document.createElement('canvas').getContext('2d');
  const height = Math.ceil(draw(probe, true));
  const c = document.createElement('canvas');
  c.width = width * 2; c.height = height * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = base; g.fillRect(0, 0, width, height);
  let n = 7;
  const r = () => ((n = (n * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {   // 受潮的印子
    const x = r() * width, y = r() * height, s = 30 + r() * 90, k = g.createRadialGradient(x, y, 0, x, y, s);
    k.addColorStop(0, i % 3 ? 'rgba(92,80,72,.13)' : 'rgba(255,255,255,.22)'); k.addColorStop(1, 'rgba(92,80,72,0)');
    g.fillStyle = k; g.fillRect(x - s, y - s, s * 2, s * 2);
  }
  for (let i = 0; i < width * height / 22; i++) {
    g.fillStyle = i % 2 ? 'rgba(50,40,36,.07)' : 'rgba(255,255,255,.10)';
    g.fillRect(r() * width, r() * height, 1.2, 1.2);
  }
  g.strokeStyle = 'rgba(60,48,44,.28)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(0, height * .49); g.lineTo(width, height * .49); g.stroke();
  draw(g, false, height);
  return c;
}

function table(g, x, y, width, cols, rows, { row, font, head, line, ink, headInk }) {
  const edge = [x];
  for (const c of cols) edge.push(edge.at(-1) + c * width);
  g.strokeStyle = line; g.lineWidth = 1; g.textBaseline = 'middle';
  rows.forEach((cells, i) => {
    g.font = i ? font : head; g.fillStyle = i ? ink : headInk;
    cells.forEach((t, k) => {
      const room = edge[k + 1] - edge[k] - 8, w = g.measureText(t).width;
      g.save(); g.translate(edge[k] + 5, y + row / 2);
      if (w > room) g.scale(room / w, 1);
      g.fillText(t, 0, 0); g.restore();
    });
    g.strokeRect(x, y, width, row);
    y += row;
  });
  const top = y - rows.length * row;
  for (const e of edge.slice(1, -1)) { g.beginPath(); g.moveTo(e, top); g.lineTo(e, y); g.stroke(); }
  g.textBaseline = 'alphabetic';
  return y;
}

export function utilityBill(width, fs) {
  const red = '#9c2f34', blue = '#26306f', ink = '#33282a';
  return sheet(width, '#e3cdca', (g, dry, height) => {
    const x = fs * 2, w = width - x * 2;
    let y = fs * 2.3;
    if (!dry) for (const side of [fs * .8, width - fs * .8])   // 连续纸两边的孔
      for (let hy = fs * 1.4; hy < height - 8; hy += fs * 2.6) {
        g.fillStyle = 'rgba(96,80,80,.62)'; g.beginPath(); g.arc(side, hy, fs * .36, 0, 7); g.fill();
      }
    g.textAlign = 'center'; g.fillStyle = red;
    for (const t of ['市自来水公司 / 供电局', '住户水电费催缴单（第二联）']) {
      g.font = `bold ${fs * 1.32}px ${SERIF}`; g.fillText(t, width / 2, y); y += fs * 1.75;
    }
    g.textAlign = 'left'; g.fillStyle = ink; g.font = `${fs * .95}px ${SANS}`;
    for (const t of ['楼栋地址：建华路筒子楼 中段户', '表箱编号：TZL-M17　打印日期：2026-12-11']) { g.fillText(t, x, y); y += fs * 1.5; }
    y -= fs * .6;
    const rows = [['抄表账期', '用水量(吨)', '水费(元)', '用电量(度)', '电费/状态']];
    for (let m = 0; m < 12; m++) rows.push([m ? `2026-${String(m).padStart(2, '0')}` : '2025-12', '0.00 吨', '0.00', '142 度', '79.52 (未缴)']);
    y = table(g, x, y, w, [.19, .2, .16, .19, .26], rows,
      { row: fs * 1.75, font: `${fs}px ${SANS}`, head: `bold ${fs * .92}px ${SANS}`, line: red, ink: blue, headInk: red });
    const box = (h, fill) => { g.strokeStyle = red; g.lineWidth = 1.4; g.strokeRect(x, y, w, h); fill(); y += h; };
    const pad = fs * .6;
    g.font = `bold ${fs * .95}px ${SANS}`;
    const sum = ['累计欠费账期：连续 12 期　累计用水：0.00 吨', '每期恒定用电：142 度（单盏台灯+台式机负荷）'].flatMap(t => wrap(g, t, w - pad * 2));
    box(sum.length * fs * 1.5 + pad, () => { g.fillStyle = blue; sum.forEach((t, i) => g.fillText(t, x + pad, y + fs * 1.45 + i * fs * 1.5)); });
    y += fs * .8;
    g.font = `${fs * 1.12}px ${HAND}`;
    const note = ['敲门屋内有人应声但未开，听见里面一直在写字。', '电表正常走字（恒定 142 度），水表全年未动，暂缓停电。'].flatMap(t => wrap(g, t, w - pad * 3));
    box(fs * (2.2 + note.length * 1.6 + 2), () => {
      g.fillStyle = red; g.font = `bold ${fs * .95}px ${SANS}`; g.fillText('抄表员现场核实备注：', x + pad, y + fs * 1.5);
      g.save(); g.translate(x + pad * 1.6, y + fs * 3.2); g.rotate(.008);
      g.fillStyle = '#3b438c'; g.font = `${fs * 1.12}px ${HAND}`;
      note.forEach((t, i) => g.fillText(t, 0, i * fs * 1.6));
      g.textAlign = 'right'; g.fillText('—— 抄表员 李 12.10 夜', w - pad * 3.2, note.length * fs * 1.6 + fs * .1);
      g.restore(); g.textAlign = 'left';
    });
    return y + fs * 1.6;
  });
}

const HOUSEHOLDS = [['0304', '屋内应声・免开门'], ['0308', '23:14已归・勿扰'], ['0311', '屋内应声・免开门'], ['0402', '门缝递单・正常'],
  ['0405', '屋内应声・免开门'], ['0409', '桌灯常亮・在户'], ['0414', '屋内应声・免开门'], ['0503', '水表0.00・正常'], ['0507', '桌灯常亮・在户'],
  ['0511', '治丧在户・勿敲'], ['0512', '屋内应声・免开门'], ['0604', '桌灯常亮・在户'], ['0608', '屋内写字声・在户'], ['0613', '长期在户（共14户）']];

export function disinfectNotice(width, fs) {
  const red = '#8d1d1c', ink = '#1f1d1b';
  return sheet(width, '#d9d5c9', (g, dry) => {
    const x = fs * 1.5, w = width - x * 2, step = fs * 1.55;
    let y = fs * 2.2;
    g.textAlign = 'left'; g.fillStyle = red; g.font = `bold ${fs * 1.1}px ${SERIF}`;
    g.fillText('建华路社区居委会 · 楼院物业通知', x, y);
    y += fs * .8; g.strokeStyle = red;
    for (const [dy, lw] of [[0, 2], [3.5, .8]]) { g.lineWidth = lw; g.beginPath(); g.moveTo(x, y + dy); g.lineTo(x + w, y + dy); g.stroke(); }
    y += fs * 2.3; g.fillStyle = ink; g.font = `bold ${fs * 1.35}px ${SERIF}`;
    for (const t of wrap(g, '关于开展本栋夜间常规消杀及住户复核的通知', w)) { g.fillText(t, x, y); y += fs * 1.85; }
    g.font = `bold ${fs * 1.05}px ${SERIF}`; g.fillText('本栋各住户（0101—0616 室）：', x, y); y += step * 1.1;
    g.font = `${fs}px ${SERIF}`;
    const pen = '在场人数，请保持面对面回应，切勿背身交谈。';
    for (const p of ['一、即日起每日 21:30 统一检查各层公共洗漱水房、东西两侧楼梯间及水电表箱，请各户自行清理门前鞋架与纸箱杂物，保持通道畅通。',
      '二、楼内老式声控照明线路检修中，夜间上下楼请放轻脚步，切勿在楼梯半层转角及空置房门前长时间逗留。',
      '三、22:00 后楼道进行常规消杀与人员复核，请勿频繁出入；如遇工作人员敲门核对' + pen,
      '四、附页所列 14 户已完成长期居家登记，无需下楼采购，由本楼统一保障供电与网络。']) {
      let at = 0; const mark = p.indexOf(pen);
      wrap(g, p, w, fs * 2).forEach((t, i) => {
        const lx = x + (i ? 0 : fs * 2);
        g.fillText(t, lx, y);
        if (mark >= 0 && at + t.length > mark) {   // 有人用圆珠笔在这句下面划了线
          const from = g.measureText(t.slice(0, Math.max(0, mark - at))).width;
          g.strokeStyle = 'rgba(40,48,120,.8)'; g.lineWidth = 1.3;
          g.beginPath(); g.moveTo(lx + from, y + fs * .3); g.lineTo(lx + g.measureText(t).width, y + fs * .24); g.stroke();
        }
        at += t.length; y += step;
      });
      y += fs * .45;
    }
    y += fs * .6; g.textAlign = 'right';
    g.fillText('建华路社区居委会 / 物业管理处', x + w, y); g.fillText('二〇二六年十二月', x + w - fs * 1.5, y + step);
    if (!dry) {
      g.save(); g.translate(x + w - fs * 5.4, y + fs * .5); g.rotate(-.16);
      g.strokeStyle = 'rgba(176,40,36,.62)'; g.fillStyle = 'rgba(176,40,36,.62)'; g.lineWidth = 1.8;
      const R = fs * 3.1; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke();
      g.textAlign = 'center'; g.font = `bold ${fs * .72}px ${SERIF}`;
      [...'建华路社区居委会'].forEach((ch, i) => { g.save(); g.rotate((i - 3.5) * .36); g.fillText(ch, 0, -R * .74); g.restore(); });
      g.font = `${fs * 1.6}px ${SANS}`; g.fillText('★', 0, fs * .55); g.restore();
    }
    y += step * 1.9; g.textAlign = 'left'; g.fillStyle = ink; g.font = `bold ${fs * .95}px ${SANS}`;
    for (const t of wrap(g, '附表：本栋已完成长期居家登记住户核对表（免下楼采购 / 统一供电供网）', w)) { g.fillText(t, x, y); y += fs * 1.45; }
    y = table(g, x, y - fs * .6, w, [.17, .21, .25, .37], [['房号', '登记状态', '供电 / 网络', '夜间复核备注'],
      ...HOUSEHOLDS.map(([r, note]) => [r + ' 室', '长期居家', '142度/常通', note])],
      { row: fs * 1.5, font: `${fs * .92}px ${SANS}`, head: `bold ${fs * .92}px ${SANS}`, line: 'rgba(40,40,40,.7)', ink, headInk: ink });
    return y + fs * 1.4;
  });
}
