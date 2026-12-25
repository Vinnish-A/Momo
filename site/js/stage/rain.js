// rain.js: rain on the window glass, clipped to the panes, plus distant lightning.
// Lives in the room layer (behind the 3D canvas). Coordinates are normalized to the 16:9 frame.

const PRESETS = {
  // no bright dots: on a dark pane a drop with a white glint reads as a star. Drops are faint lenses (a lighter
  // rim on the side away from the light), the rain behind the glass long thin streaks.
  night: { streak: '150,162,185', drop: '150,165,190', streakA: 0.13, dropA: 0.3, flash: '205,218,255' },
  dusk: { streak: '196,204,218', drop: '200,208,222', streakA: 0.12, dropA: 0.28, flash: '235,240,250' },
  afternoon: { streak: '255,237,221', drop: '255,230,198', streakA: 0.40, dropA: 0.73, flash: '255,244,232' },   // the low sun catches the rain
  twilight: { streak: '214,190,216', drop: '216,194,220', streakA: 0.14, dropA: 0.29, flash: '236,226,250' },
  day: { streak: '220,228,240', drop: '228,234,244', streakA: 0.09, dropA: 0.24, flash: '255,255,255' },
};

export class Rain {
  constructor(parent, win, rng) {
    this.win = win; this.rng = rng;
    this.cv = document.createElement('canvas');
    Object.assign(this.cv.style, { position: 'absolute', pointerEvents: 'none' });
    parent.appendChild(this.cv);
    this.ctx = this.cv.getContext('2d');
    this.sunset = 0; this.level = 1; this.preset = PRESETS.night; this.flashT = -1; this.flashSeq = [];
    this.streaks = []; this.drops = []; this.trails = [];
    this.w = 0; this.h = 0; this.scale = 1;
  }
  setLighting(name) { this.sunset = name === 'afternoon' ? 1 : 0; this.preset = PRESETS[name] || PRESETS.night; }
  blend(a, b, k) {
    const A = PRESETS[a], B = PRESETS[b], n = (x, y) => x + (y - x) * k;
    const rgb = (x, y) => x.split(',').map((v, i) => Math.round(n(+v, +y.split(',')[i]))).join(',');
    this.sunset = n(a === 'afternoon' ? 1 : 0, b === 'afternoon' ? 1 : 0);
    this.preset = Object.fromEntries(Object.keys(A).map((q) => [q, typeof A[q] === 'string' ? rgb(A[q], B[q]) : n(A[q], B[q])]));
  }
  setLevel(k) { this.level = Math.max(0, Math.min(1.5, k)); }
  // frame size in px (the room layer size); places the canvas over the window bounding rect
  layout(fw, fh) {
    const r = this.win.rect; const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const x = r[0] * fw, y = r[1] * fh, w = Math.max(2, r[2] * fw), h = Math.max(2, r[3] * fh);
    Object.assign(this.cv.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
    this.w = this.cv.width; this.h = this.cv.height; this.scale = this.h / 350; this.fw = fw; this.fh = fh; this.ox = x; this.oy = y; this.dpr = dpr;
    // pane polygons in canvas px
    const toC = (p) => [((p[0] * fw) - x) * dpr, ((p[1] * fh) - y) * dpr];
    this.panes = (this.win.panes && this.win.panes.length ? this.win.panes : [[[r[0], r[1]], [r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]]]).map((poly) => poly.map(toC));
    const fog = this.fog = this.ctx.createLinearGradient(0, 0, 0, this.h);
    fog.addColorStop(0, 'rgba(55,67,99,.56)');
    fog.addColorStop(.29, 'rgba(104,102,134,.40)');
    fog.addColorStop(.47, 'rgba(201,142,133,.26)');
    fog.addColorStop(.67, 'rgba(151,141,167,.31)');
    fog.addColorStop(1, 'rgba(72,86,116,.32)');
    this._seed();
  }
  _seed() {
    const R = this.rng, s = this.scale;
    this.streaks = Array.from({ length: Math.round(70 * Math.max(0.5, this.w / (420 * s))) }, () => this._streak(true));
    this.drops = Array.from({ length: Math.round(55 * Math.max(0.5, this.w / (420 * s))) }, () => ({ x: R() * this.w, y: R() * this.h, r: (0.8 + R() * 1.8) * s, a: 0.4 + R() * 0.6, v: 0, slide: R() < 0.12 }));
    void s;
  }
  _streak(any) {
    const R = this.rng, s = this.scale;
    return { x: R() * this.w * 1.2 - this.w * 0.1, y: any ? R() * this.h : -R() * this.h * 0.3, len: (26 + R() * 46) * s, v: (800 + R() * 600) * s, a: 0.4 + R() * 0.6, far: R() < 0.55 };
  }
  flash() {
    // one or two quick flickers, ~150 ms total brightness
    const R = this.rng; this.flashT = 0;
    this.flashSeq = R() < 0.5 ? [[0, 0.06, 0.9], [0.09, 0.15, 0.55]] : [[0, 0.15, 1]];
  }
  draw(dt) {
    const c = this.ctx, w = this.w, h = this.h, P = this.preset, s = this.scale, L = this.level;
    if (!w) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save();
    c.beginPath();
    for (const poly of this.panes) { c.moveTo(poly[0][0], poly[0][1]); for (let i = 1; i < poly.length; i++) c.lineTo(poly[i][0], poly[i][1]); c.closePath(); }
    c.clip();
    // 云层压暗上方，地平线保留一点暖光。薄雾只落在玻璃内，随黄昏淡去。
    const sunset = this.sunset;
    if (sunset) {
      c.globalAlpha = sunset;
      c.fillStyle = this.fog;
      c.fillRect(0,0,w,h);
      c.globalAlpha = 1;
    }
    // lightning flash
    let fl = 0;
    if (this.flashT >= 0) {
      this.flashT += dt;
      for (const [a, b, k] of this.flashSeq) if (this.flashT >= a && this.flashT < b + 0.12) fl = Math.max(fl, this.flashT < b ? k : k * (1 - (this.flashT - b) / 0.12));
      if (this.flashT > 0.5) this.flashT = -1;
    }
    if (fl > 0) { c.fillStyle = `rgba(${P.flash},${0.55 * fl})`; c.fillRect(0, 0, w, h); }
    if (L > 0) {
      // falling rain behind the glass
      c.lineCap = 'round';
      const wind = -0.12;
      const speed = 1 - .48*sunset, length = 1 - .47*sunset;
      for (const st of this.streaks) {
        st.y += st.v * dt * speed * (st.far ? 0.8 : 1); st.x += st.v * dt * speed * wind * (.3+.57*sunset);
        if (st.y - st.len > h) Object.assign(st, this._streak(false));
        const a = P.streakA * st.a * (st.far ? 0.55 : 1) * L * (1 + fl * 1.5);
        if (a < 0.01) continue;
        c.strokeStyle = `rgba(${P.streak},${a})`; c.lineWidth = (st.far ? 0.5 : 0.8) * s * this.dpr * (.8 + .45*sunset);
        c.beginPath(); c.moveTo(st.x, st.y); c.lineTo(st.x - wind * st.len * length, st.y - st.len * length); c.stroke();
      }
      // drops on the glass; a few slide down and leave trails
      for (const d of this.drops) {
        if (d.slide) {
          d.v = Math.min(d.v + dt * (40 + d.r * 25) * s, 90 * s); d.y += d.v * dt; d.x += Math.sin(d.y * 0.05) * 0.15;
          if (this.rng() < dt * 6) this.trails.push({ x: d.x, y: d.y, r: d.r * 0.45, life: 1 });
          if (d.y > h + 5) { d.y = -5; d.x = this.rng() * w; d.v = 0; d.slide = this.rng() < 0.12; }
        } else if (this.rng() < dt * 0.02 * L) { d.slide = true; d.v = 0; }
        const a = P.dropA * d.a * Math.min(1, L) * (1 + fl);
        if (sunset) {
          // 近处水滴折射暗色楼影，下缘接住落日的暖光。
          const r = d.r * 1.32;
          c.fillStyle = `rgba(38,46,77,${.52*a*sunset})`;
          c.beginPath(); c.ellipse(d.x,d.y-.28*r,r,r*(d.slide?1.65:1.17),0,0,Math.PI*2); c.fill();
          if (d.slide) {
            c.strokeStyle = `rgba(236,222,220,${.23*a*sunset})`;
            c.lineWidth = Math.max(.6,r*.58);
            c.beginPath(); c.moveTo(d.x,d.y-r); c.lineTo(d.x+.22*r,d.y-8*r); c.stroke();
          }
        }
        c.fillStyle = `rgba(${P.drop},${a * 0.16})`;
        c.beginPath(); c.ellipse(d.x, d.y, d.r, d.r * (d.slide ? 1.25 : 1), 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = `rgba(${P.drop},${a * (.34+.63*sunset)})`; c.lineWidth = Math.max(0.6, d.r * (.28+.21*sunset));
        c.beginPath(); c.arc(d.x, d.y, d.r * (.82+.25*sunset), 0.25 * Math.PI, 0.85 * Math.PI); c.stroke();
      }
      for (let i = this.trails.length - 1; i >= 0; i--) {
        const t = this.trails[i]; t.life -= dt * 0.35;
        if (t.life <= 0) { this.trails.splice(i, 1); continue; }
        c.fillStyle = `rgba(${P.drop},${0.12 * t.life * L})`; c.beginPath(); c.ellipse(t.x, t.y, t.r * 0.8, t.r * 2.2, 0, 0, Math.PI * 2); c.fill();
      }
      if (this.trails.length > 400) this.trails.splice(0, this.trails.length - 400);
      // spawn new drops landing on the glass
      if (this.rng() < dt * 8 * L) { const d = this.drops[Math.floor(this.rng() * this.drops.length)]; if (d && !d.slide) { d.x = this.rng() * w; d.y = this.rng() * h; d.r = (0.8 + this.rng() * 1.8) * s; } }
    }
    c.restore();
  }
}
