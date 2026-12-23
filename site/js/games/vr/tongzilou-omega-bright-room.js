// Ω《光荣的进化》：推开真门的一瞬间时间停住。女鬼从手和头发开始散，接着整栋楼从真门向外一圈一圈剥落成灰，
// 白里亮起悬在头顶的星环：五幕和楼里各占一段弧，走过的路被金线依次点亮，本局的断点可以点回去重玩。
// 这里只管画面、声音和点选；剧情数据和回到断点都由服务端给出。

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const easeInOut = u => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(u));
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

// 时间都从推开门那一刻算起（秒）
const HOLD = 1.3;                                  // 完全定住，只剩高音
const LOOK = [0.35, 1.7];                          // 视线自己偏过去看她
const WRAITH = { start: 1.5, dur: 2.6, band: 0.22, power: 1.0, pulses: 0 };
const HANDS = { start: 3.2, dur: 1.2, band: 0.1, power: 1.0, pulses: 0 };
const LOOK_BACK = [3.5, 5.0];                      // 再转回真门
const WORLD = { start: 3.9, dur: 6.9, band: 0.5, power: 1.6, pulses: 5, reach: 16 };
const WHITE = [4.4, 10.8];                         // 背景从黑推到白
const SPACE = [9.8, 11.6];                         // 地面和倒影浮出来
const GLOW_AT = 11.6;                              // 头顶先亮起光
// 星环自己的时间轴，从光亮起来算
const TILT = [0.6, 6.4];
const STARS = [1.6, 5.4];
const PATH_AT = 5.8;
const SPIN = 0.012;                                // 星环自转，弧度每秒

const SEEDS = 5;
const ACTS = ['I', 'II', 'III', 'IV', 'V', 'B'];
const ACT_NAME = { I: '第一幕', II: '第二幕', III: '第三幕', IV: '第四幕', V: '第五幕', B: '楼里' };
const PATCHABLE = new Set([
  'MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshBasicMaterial', 'MeshLambertMaterial',
  'MeshPhongMaterial', 'MeshToonMaterial', 'MeshMatcapMaterial', 'LineBasicMaterial', 'PointsMaterial',
]);

const ASH_GLSL = `
uniform vec3 uAshSeeds[${SEEDS}];
uniform float uAshRadius;
uniform float uAshBand;
uniform vec3 uAshTint;
varying vec3 vAshWorld;
float ashHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ashNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ashHash(i), ashHash(i + vec3(1, 0, 0)), f.x), mix(ashHash(i + vec3(0, 1, 0)), ashHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(ashHash(i + vec3(0, 0, 1)), ashHash(i + vec3(1, 0, 1)), f.x), mix(ashHash(i + vec3(0, 1, 1)), ashHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float ashDist(vec3 p) {
  float d = 1e9;
  for (int i = 0; i < ${SEEDS}; i++) d = min(d, distance(p, uAshSeeds[i]));
  return d;
}
`;

export function createOmegaBrightRoom(THREE, o) {
  const { renderer, scene, camera, vmScene, vmCamera, worldGroup, monsterRig, hands, audio, action, story, hemiLight } = o;
  const canvas = renderer.domElement;
  const lights = [];
  const groups = [];
  let active = false, t = 0, compiled = false, ringStart = null, ring = null, layout = null;
  let freezeRot = null, eye = null, floorY = 0, worldGone = false, handsGone = false, lookTurn = 0, lookDip = 0;
  const looseRoots = [];
  let pointer = { x: 0.5, y: 0.5, inside: false }, hover = -1, confirmOpen = false, leaving = false, listOpen = false;
  let ui = null, ashPoints = null, sky = null, floor = null, mirror = null, ringGroup = null, ringYaw = 0;
  let starMat = null, lineMat = null, pathMat = null;
  const parallax = { yaw: 0, pitch: 0 };
  const bgFrom = new THREE.Color(), fogFrom = new THREE.Color(), skyFrom = new THREE.Color(), groundFrom = new THREE.Color();
  let hemiFrom = 0, exposureFrom = 1, fogDensityFrom = 0;
  const WHITE_BG = new THREE.Color(0xf6f5f1);
  const ASH = new THREE.Color(0xd8d4cb);

  // ---------------------------------------------------------------- dissolve
  // 每一组从几个种子点同时向外散：她从双手和发梢，楼从真门
  function ashGroup(seeds, timing) {
    const list = Array.from({ length: SEEDS }, (_, i) => seeds[i % seeds.length].clone());
    return {
      timing,
      seeds: list,
      dist: p => Math.min(...list.map(s => s.distanceTo(p))),
      u: {
        uAshSeeds: { value: list },
        uAshRadius: { value: -100 },
        uAshBand: { value: timing.band },
        uAshTint: { value: ASH.clone() },
      },
    };
  }
  // 楼是一圈一圈剥落的：半径按台阶往外推，每一圈先快后停
  function fraction(g, u) {
    const f = Math.pow(clamp01(u), g.timing.power);
    const n = g.timing.pulses;
    return n ? f - Math.sin(2 * Math.PI * f * n) / (2 * Math.PI * n) * 0.85 : f;
  }
  function radiusAt(g, time) {
    const { start, dur, band } = g.timing;
    if (time < start) return -100;
    return (g.rMax + band) * fraction(g, (time - start) / dur);
  }
  function timeAt(g, r) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if ((g.rMax + g.timing.band) * fraction(g, mid) < r) lo = mid; else hi = mid;
    }
    return g.timing.start + g.timing.dur * hi;
  }
  const patched = new Map();
  const MAIN = /void\s+main\s*\(\s*(void)?\s*\)\s*\{/;
  const ASH_DISCARD = `
  float ashN = ashNoise(vAshWorld * 9.0) * 0.55 + ashNoise(vAshWorld * 2.3) * 0.45;
  float ashK = (uAshRadius - ashDist(vAshWorld)) / uAshBand;
  if (ashK > ashN) discard;
  float ashEdge = 1.0 - smoothstep(0.0, 0.35, ashN - ashK);`;
  const ASH_TINT = '  gl_FragColor.rgb = mix(gl_FragColor.rgb, uAshTint * (0.35 + 0.65 * dot(gl_FragColor.rgb, vec3(0.6))) + uAshTint * 0.18, ashEdge * 0.8);\n}';
  // 楼里自己写的着色器（窗外夜景、雨）也一样从边缘剥掉
  function patchShader(mat, g) {
    if (!MAIN.test(mat.vertexShader) || !MAIN.test(mat.fragmentShader)) throw Error('化灰找不到着色器入口');
    Object.assign(mat.uniforms, g.u);
    mat.vertexShader = mat.vertexShader.replace(MAIN, 'varying vec3 vAshWorld;\nvoid main() {\n  vAshWorld = (modelMatrix * vec4(position, 1.0)).xyz;');
    mat.fragmentShader = ASH_GLSL + mat.fragmentShader.replace(MAIN, 'void main() {' + ASH_DISCARD).replace(/}\s*$/, ASH_TINT);
    mat.needsUpdate = true;
  }
  function patchMaterial(mat, g) {
    if (patched.has(mat)) return true;
    if (mat.isShaderMaterial && !mat.isRawShaderMaterial) {
      patched.set(mat, g);
      patchShader(mat, g);
      return true;
    }
    if (!PATCHABLE.has(mat.type)) return false;
    patched.set(mat, g);
    const before = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey;
    mat.onBeforeCompile = (shader, r) => {
      before.call(mat, shader, r);
      Object.assign(shader.uniforms, g.u);
      if (!shader.vertexShader.includes('#include <project_vertex>')) throw Error('化灰找不到顶点位置 ' + mat.type);
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying vec3 vAshWorld;\nvoid main() {')
        .replace('#include <project_vertex>', '#include <project_vertex>\n  vAshWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      // 边缘先褪成灰，再剥掉；还没轮到的地方保持原样
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', ASH_GLSL + '\nvoid main() {' + ASH_DISCARD)
        .replace(/}\s*$/, ASH_TINT);
    };
    mat.customProgramCacheKey = () => key.call(mat) + '|ash';
    mat.needsUpdate = true;
    return true;
  }
  // 不能改着色器的东西（精灵、自定义着色器）在灰烬推到它中心时整件收起
  const wholeObjects = [];
  function dissolveTree(root, g) {
    root.traverse(obj => {
      if (!obj.material || !(obj.isMesh || obj.isLine || obj.isPoints || obj.isSprite)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.every(m => patchMaterial(m, g))) return;
      wholeObjects.push({ obj, g });
    });
  }

  // ---------------------------------------------------------------- sampling
  const texels = new Map();
  function texelsOf(image) {
    if (texels.has(image)) return texels.get(image);
    const w = Math.max(1, Math.min(64, image.width || image.videoWidth || 64));
    const h = Math.max(1, Math.min(64, image.height || image.videoHeight || 64));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0, w, h);
    const entry = { w, h, data: ctx.getImageData(0, 0, w, h).data };
    texels.set(image, entry);
    return entry;
  }
  const tmpColor = new THREE.Color();
  function surfaceColor(mat, uvx, uvy, out) {
    out.copy(mat.color || tmpColor.setRGB(1, 1, 1));
    const map = mat.map;
    if (map && map.image && (map.image.width || map.image.videoWidth) && uvx !== null) {
      if (map.matrixAutoUpdate) map.updateMatrix();
      const e = map.matrix.elements;
      let u = e[0] * uvx + e[3] * uvy + e[6];
      let v = e[1] * uvx + e[4] * uvy + e[7];
      u -= Math.floor(u); v -= Math.floor(v);
      const px = texelsOf(map.image);
      const x = Math.min(px.w - 1, Math.floor(u * px.w));
      const y = Math.min(px.h - 1, Math.floor((map.flipY ? 1 - v : v) * px.h));
      const i = (y * px.w + x) * 4;
      tmpColor.setRGB(px.data[i] / 255, px.data[i + 1] / 255, px.data[i + 2] / 255, THREE.SRGBColorSpace);
      out.multiply(tmpColor);
    }
    if (mat.emissive && mat.emissiveIntensity > 0) {
      tmpColor.copy(mat.emissive).multiplyScalar(Math.min(1.2, mat.emissiveIntensity));
      out.add(tmpColor);
    }
    return out;
  }
  function materialFor(mesh, tri) {
    if (!Array.isArray(mesh.material)) return mesh.material;
    const at = tri * 3;
    const group = mesh.geometry.groups.find(gr => at >= gr.start && at < gr.start + gr.count);
    return group ? mesh.material[group.materialIndex] : null;
  }

  function worldVertices(mesh, toWorld) {
    const v = new THREE.Vector3();
    const pos = mesh.geometry.attributes.position;
    const world = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      if (toWorld) toWorld(v);
      world[i * 3] = v.x; world[i * 3 + 1] = v.y; world[i * 3 + 2] = v.z;
    }
    return world;
  }

  // 在网格表面按面积取点；每一粒记住表面的颜色和朝向，灰烬边缘经过时从表面剥起来
  function sample(meshes, budget, g, opts) {
    const p = new THREE.Vector3();
    const entries = [];
    let total = 0;
    for (const mesh of meshes) {
      const world = worldVertices(mesh, opts.toWorld);
      const index = mesh.geometry.index;
      const tris = index ? index.count / 3 : world.length / 9;
      const cum = new Float64Array(tris);
      for (let f = 0; f < tris; f++) {
        const a = index ? index.getX(f * 3) : f * 3, b = index ? index.getX(f * 3 + 1) : f * 3 + 1, c = index ? index.getX(f * 3 + 2) : f * 3 + 2;
        const ax = world[a * 3], ay = world[a * 3 + 1], az = world[a * 3 + 2];
        const ux = world[b * 3] - ax, uy = world[b * 3 + 1] - ay, uz = world[b * 3 + 2] - az;
        const wx = world[c * 3] - ax, wy = world[c * 3 + 1] - ay, wz = world[c * 3 + 2] - az;
        const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
        const area = 0.5 * Math.sqrt(cx * cx + cy * cy + cz * cz);
        p.set(ax + (ux + wx) / 3, ay + (uy + wy) / 3, az + (uz + wz) / 3);
        const d = g.dist(p);
        total += opts.reach && d > opts.reach ? 0 : area * (opts.weight ? opts.weight(d, p) : 1);
        cum[f] = total;
      }
      entries.push({ mesh, world, index, cum, end: total });
    }
    const out = { pos: [], color: [], normal: [], drift: [], delay: [], life: [], seed: [] };
    if (total <= 0) return out;
    const c = new THREE.Color();
    for (let n = 0; n < budget; n++) {
      const r = Math.random() * total;
      let lo = 0, hi = entries.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (entries[mid].end < r) lo = mid + 1; else hi = mid; }
      const { mesh, world, index, cum } = entries[lo];
      lo = 0; hi = cum.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
      const f = lo;
      const ia = index ? index.getX(f * 3) : f * 3, ib = index ? index.getX(f * 3 + 1) : f * 3 + 1, ic = index ? index.getX(f * 3 + 2) : f * 3 + 2;
      const su = Math.sqrt(Math.random()), sv = Math.random();
      const wa = 1 - su, wb = su * (1 - sv), wc = su * sv;
      p.set(
        world[ia * 3] * wa + world[ib * 3] * wb + world[ic * 3] * wc,
        world[ia * 3 + 1] * wa + world[ib * 3 + 1] * wb + world[ic * 3 + 1] * wc,
        world[ia * 3 + 2] * wa + world[ib * 3 + 2] * wb + world[ic * 3 + 2] * wc);
      const d = g.dist(p);
      if (opts.reach && d > opts.reach) continue;
      const mat = materialFor(mesh, f);
      if (!mat || mat.visible === false || (mat.transparent && mat.opacity < 0.05)) continue;
      const uv = mesh.geometry.attributes.uv;
      surfaceColor(mat, uv ? uv.getX(ia) * wa + uv.getX(ib) * wb + uv.getX(ic) * wc : null,
        uv ? uv.getY(ia) * wa + uv.getY(ib) * wb + uv.getY(ic) * wc : null, c);
      // 表面朝向：朝着看的人那一面剥起来
      const ux = world[ib * 3] - world[ia * 3], uy = world[ib * 3 + 1] - world[ia * 3 + 1], uz = world[ib * 3 + 2] - world[ia * 3 + 2];
      const wx = world[ic * 3] - world[ia * 3], wy = world[ic * 3 + 1] - world[ia * 3 + 1], wz = world[ic * 3 + 2] - world[ia * 3 + 2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;
      if (nx * (eye.x - p.x) + ny * (eye.y - p.y) + nz * (eye.z - p.z) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      // 往外飘：离种子越远的越往外
      const near = g.seeds.reduce((best, s) => (s.distanceTo(p) < best.distanceTo(p) ? s : best));
      const ox = p.x - near.x, oz = p.z - near.z, ol = Math.hypot(ox, oz) || 1;
      out.pos.push(p.x, p.y, p.z);
      out.color.push(c.r, c.g, c.b);
      out.normal.push(nx, ny, nz);
      out.drift.push(ox / ol * opts.out, 0, oz / ol * opts.out);
      out.delay.push(timeAt(g, d + Math.random() * g.timing.band));
      out.life.push(opts.life[0] + Math.random() * (opts.life[1] - opts.life[0]));
      out.seed.push(Math.random());
    }
    return out;
  }

  function meshesUnder(root) {
    const list = [];
    root.updateMatrixWorld(true);
    root.traverseVisible(obj => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.every(m => !m.visible || (m.transparent && m.opacity < 0.05))) return;
      list.push(obj);
    });
    return list;
  }

  function buildAsh(sets) {
    const n = sets.reduce((s, x) => s + x.delay.length, 0);
    const geo = new THREE.BufferGeometry();
    const join = (key, size) => {
      const arr = new Float32Array(n * size);
      let off = 0;
      for (const s of sets) { arr.set(s[key], off); off += s[key].length; }
      return new THREE.BufferAttribute(arr, size);
    };
    geo.setAttribute('position', join('pos', 3));
    geo.setAttribute('aColor', join('color', 3));
    geo.setAttribute('aNormal', join('normal', 3));
    geo.setAttribute('aDrift', join('drift', 3));
    geo.setAttribute('aDelay', join('delay', 1));
    geo.setAttribute('aLife', join('life', 1));
    geo.setAttribute('aSeed', join('seed', 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uLift: { value: 0 },
        uScale: { value: 1 },
        uAsh: { value: ASH.clone() },
      },
      vertexShader: `
        attribute vec3 aColor; attribute vec3 aNormal; attribute vec3 aDrift; attribute float aDelay; attribute float aLife; attribute float aSeed;
        uniform float uTime; uniform float uLift; uniform float uScale; uniform vec3 uAsh;
        varying vec3 vColor; varying float vAlpha;
        vec3 curl(vec3 p) {
          const vec3 A = vec3(1.13, 0.71, -0.92), B = vec3(-0.83, 1.27, 0.64), C = vec3(0.57, -0.98, 1.21);
          float a = dot(p, A), b = dot(p, B), c = dot(p, C);
          return vec3(C.y * cos(c) - B.z * cos(b), A.z * cos(a) - C.x * cos(c), B.x * cos(b) - A.y * cos(a));
        }
        void main() {
          float age = uTime - aDelay;
          float k = age / aLife;
          if (age <= 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vAlpha = 0.0; return; }
          // 先从表面翘起来一点，再被气流带着往上、往外飘
          float peel = smoothstep(0.0, 0.5, age);
          float ease = smoothstep(0.15, 1.2, age);
          vec3 q = position * 0.6 + vec3(aSeed * 7.0, -uTime * 0.18, 0.0);
          vec3 swirl = curl(q) * 0.3 + curl(q * 2.3 + 4.7) * 0.12;
          vec3 p = position + aNormal * (0.015 + 0.05 * aSeed) * peel
                 + (aDrift + vec3(0.0, 0.1 + 0.16 * aSeed, 0.0)) * age * ease
                 + vec3(0.0, 0.05, 0.0) * age * age + swirl * age * ease;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float depth = -mv.z;
          float size = mix(0.005, 0.016, aSeed * aSeed) * (1.0 - 0.45 * k);
          gl_PointSize = clamp(size * uScale / depth, 1.2, 6.0);
          vec3 lit = aColor * mix(0.2, 1.0, uLift);
          vColor = mix(lit, uAsh * mix(0.2, 1.0, uLift), smoothstep(0.3, 0.95, k));
          // 贴着眼睛的碎屑不画，免得糊成一片
          vAlpha = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.55, 1.0, k)) * smoothstep(0.2, 0.55, depth);
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d) * 2.0;
          if (r > 1.0) discard;
          gl_FragColor = vec4(vColor, vAlpha * smoothstep(1.0, 0.45, r));
          #include <colorspace_fragment>
        }`,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 5;
    return points;
  }

  // ---------------------------------------------------------------- white space
  function buildSpace() {
    sky = new THREE.Mesh(
      new THREE.SphereGeometry(38, 48, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: {
          uBase: { value: new THREE.Color() }, uGlow: { value: 0 }, uGlowDir: { value: new THREE.Vector3(0, 1, 0) },
          uZenith: { value: new THREE.Color(0xe6e3dc) }, uWarm: { value: new THREE.Color(0xfff2d6) },
        },
        vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        // 底色就是此刻的雾色，碎开的洞后面和远处没碎的楼之间不会有分界线；星环出来以后头顶再暖起来
        fragmentShader: `
          uniform vec3 uBase; uniform float uGlow; uniform vec3 uGlowDir; uniform vec3 uZenith; uniform vec3 uWarm;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 col = mix(uBase, uZenith, smoothstep(0.1, 0.9, d.y) * uGlow * 0.8);
            float g = max(dot(d, uGlowDir), 0.0);
            col = mix(col, uWarm, (pow(g, 6.0) * 0.7 + pow(g, 40.0) * 0.4) * uGlow);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    floor = new THREE.Mesh(
      new THREE.CircleGeometry(36, 64).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, fog: false,
        uniforms: { uFade: { value: 0 }, uColor: { value: new THREE.Color(0xf0efea) }, uCenter: { value: new THREE.Vector3() } },
        vertexShader: `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `
          uniform float uFade; uniform vec3 uColor; uniform vec3 uCenter; varying vec3 vWorld;
          void main() {
            float far = smoothstep(4.0, 30.0, distance(vWorld.xz, uCenter.xz));
            gl_FragColor = vec4(uColor, uFade * (0.86 - 0.5 * far));
            #include <colorspace_fragment>
          }`,
      }),
    );
    floor.renderOrder = -8;
    // 地面下倒着再画一份星环和飞灰，隔着半透明的地面只剩很淡的倒影
    mirror = new THREE.Group();
    mirror.renderOrder = -9;
    scene.add(sky, mirror, floor);
  }

  // ---------------------------------------------------------------- ring
  // 星环平放在头顶上方。环面里 a = 0 在最远处，顺着 a 减小的方向，从看的人头顶开始顺时针排五幕和楼里
  const R = 4.1;
  const ringPoint = (a, r, out = new THREE.Vector3()) => out.set(Math.sin(a) * r, 0, -Math.cos(a) * r);

  function layoutRing(data) {
    const byId = new Map(data.nodes.map((n, i) => [n.id, { ...n, index: i }]));
    // 楼里：从试播画面或一楼门外落地以后还能走到的节点
    const building = new Set();
    const queue = ['shortcut', 'landing'];
    while (queue.length) {
      const id = queue.shift();
      if (building.has(id)) continue;
      building.add(id);
      queue.push(...byId.get(id).to);
    }
    for (const n of byId.values()) n.arc = building.has(n.id) ? 'B' : n.act;
    const arcs = ACTS.map(key => {
      const nodes = [...byId.values()].filter(n => n.arc === key);
      const ids = new Set(nodes.map(n => n.id));
      // 去掉回头的边，按最长路径分层；同一层的节点沿半径错开，分支就成了分叉
      const state = new Map(), forward = new Map(nodes.map(n => [n.id, []]));
      const visit = id => {
        state.set(id, 1);
        for (const to of byId.get(id).to) {
          if (!ids.has(to) || to === id) continue;
          if (state.get(to) === 1) continue;
          forward.get(id).push(to);
          if (!state.has(to)) visit(to);
        }
        state.set(id, 2);
      };
      const incoming = new Set(nodes.flatMap(n => n.to.filter(to => ids.has(to) && to !== n.id)));
      for (const n of nodes) if (!incoming.has(n.id) && !state.has(n.id)) visit(n.id);
      for (const n of nodes) if (!state.has(n.id)) visit(n.id);
      const layer = new Map(nodes.map(n => [n.id, 0]));
      const order = [];
      const seen = new Set();
      const topo = id => { if (seen.has(id)) return; seen.add(id); for (const to of forward.get(id)) topo(to); order.unshift(id); };
      for (const n of nodes) topo(n.id);
      for (const id of order) for (const to of forward.get(id)) layer.set(to, Math.max(layer.get(to), layer.get(id) + 1));
      const depth = Math.max(0, ...layer.values()) + 1;
      return { key, nodes, layer, depth };
    });
    const gap = 0.16;
    const totalDepth = arcs.reduce((s, a) => s + Math.max(2.5, a.depth), 0);
    const span = Math.PI * 2 - gap * arcs.length;
    let angle = Math.PI - 0.35;
    for (const [ai, arc] of arcs.entries()) {
      arc.index = ai;
      const width = span * Math.max(2.5, arc.depth) / totalDepth;
      const byLayer = new Map();
      for (const n of arc.nodes) {
        const l = arc.layer.get(n.id);
        if (!byLayer.has(l)) byLayer.set(l, []);
        byLayer.get(l).push(n);
      }
      for (const [l, list] of byLayer) {
        list.sort((a, b) => a.index - b.index);
        const a = angle - width * (l + 0.5) / arc.depth;
        const step = Math.min(0.34, 1.3 / list.length);
        list.forEach((n, j) => {
          n.a = a;
          n.r = R + (j - (list.length - 1) / 2) * step;
          n.local = ringPoint(a, n.r);
          n.appear = STARS[0] + (STARS[1] - STARS[0]) * (ai + (l + 0.5) / arc.depth) / arcs.length;
        });
      }
      arc.mid = angle - width / 2;
      angle -= width + gap;
    }
    return { byId, arcs };
  }

  // 两个节点之间的光线都顺着环走：同一段弧和相邻两幕之间贴着环，回头的从外侧绕，
  // 隔了几幕才接上的从环内侧弯过去，不穿过中心
  function edgeOf(a, b) {
    const ia = ACTS.indexOf(a.arc), ib = ACTS.indexOf(b.arc);
    const delta = wrapAngle(b.a - a.a);
    const hop = Math.min(Math.abs(ia - ib), ACTS.length - Math.abs(ia - ib));
    let bulge = 0, kind = 'ring';
    if (a.arc === b.arc && delta > 1e-6) { bulge = 0.42; kind = 'back'; }
    else if (hop > 1) { bulge = -R * 0.36; kind = 'inner'; }
    const steps = Math.max(4, Math.ceil(Math.abs(delta) * 28));
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      pts.push(ringPoint(a.a + delta * s, a.r + (b.r - a.r) * s + bulge * Math.sin(Math.PI * s)));
    }
    return { pts, kind };
  }

  function buildRing(data) {
    layout = layoutRing(data);
    const { byId, arcs } = layout;
    const path = data.path.filter((id, i) => id !== data.path[i - 1]);
    const firstAt = new Map();
    for (const c of data.checkpoints) if (!firstAt.has(c.node)) firstAt.set(c.node, c.at);
    const here = path[path.length - 1];
    // 金线匀速走完这一局的路，经过的节点依次点亮
    const steps = [];
    let length = 0;
    for (let i = 1; i < path.length; i++) {
      const { pts } = edgeOf(byId.get(path[i - 1]), byId.get(path[i]));
      let l = 0;
      for (let k = 1; k < pts.length; k++) l += pts[k].distanceTo(pts[k - 1]);
      steps.push({ pts, l, from: length });
      length += l;
    }
    const pathDur = Math.min(8.5, Math.max(4.0, length / 3.0));
    const pace = pathDur / Math.max(0.001, length);
    const litAt = new Map([[path[0], PATH_AT]]);
    for (const [i, s] of steps.entries()) if (!litAt.has(path[i + 1])) litAt.set(path[i + 1], PATH_AT + (s.from + s.l) * pace);
    layout.pathEnd = PATH_AT + pathDur;
    layout.picks = [];

    ringGroup = new THREE.Group();
    ringGroup.position.copy(o.ringCenter);
    ringYaw = freezeRot.y;
    ringGroup.rotation.set(0, ringYaw, 0);
    ringGroup.updateMatrixWorld(true);

    // 星：没走到的暗而小，走过的亮起来带光晕，本局的断点再大一圈、慢慢呼吸
    const nodes = [...byId.values()];
    const sPos = [], sAppear = [], sLit = [], sCheck = [], sPhase = [], sIndex = [];
    for (const [i, n] of nodes.entries()) {
      n.star = i;
      sPos.push(n.local.x, n.local.y, n.local.z);
      sAppear.push(n.appear);
      sLit.push(litAt.has(n.id) ? litAt.get(n.id) : 1e6);
      const can = firstAt.has(n.id) && n.id !== here;
      sCheck.push(can ? 1 : 0);
      sPhase.push(Math.random() * 6.28);
      sIndex.push(i);
      if (can) layout.picks.push({ node: n, at: firstAt.get(n.id), world: new THREE.Vector3(), screen: new THREE.Vector2(), visible: false });
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sGeo.setAttribute('aAppear', new THREE.Float32BufferAttribute(sAppear, 1));
    sGeo.setAttribute('aLit', new THREE.Float32BufferAttribute(sLit, 1));
    sGeo.setAttribute('aCheck', new THREE.Float32BufferAttribute(sCheck, 1));
    sGeo.setAttribute('aPhase', new THREE.Float32BufferAttribute(sPhase, 1));
    sGeo.setAttribute('aIndex', new THREE.Float32BufferAttribute(sIndex, 1));
    starMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false,
      uniforms: {
        uTime: { value: 0 }, uBreath: { value: 1e6 }, uHover: { value: -1 }, uScale: { value: 1 },
        uDim: { value: new THREE.Color(0x8f887b) }, uGold: { value: new THREE.Color(0xc0861e) },
        uCore: { value: new THREE.Color(0xfffaf0) }, uHalo: { value: new THREE.Color(0xf1c766) },
      },
      vertexShader: `
        attribute float aAppear; attribute float aLit; attribute float aCheck; attribute float aPhase; attribute float aIndex;
        uniform float uTime; uniform float uBreath; uniform float uHover; uniform float uScale;
        varying float vAppear; varying float vLit; varying float vCheck; varying float vBreath; varying float vHover;
        void main() {
          vAppear = smoothstep(aAppear, aAppear + 0.7, uTime);
          vLit = smoothstep(aLit, aLit + 0.35, uTime);
          vHover = abs(aIndex - uHover) < 0.5 ? 1.0 : 0.0;
          vCheck = smoothstep(uBreath, uBreath + 1.2, uTime) * aCheck;
          vBreath = 0.5 + 0.5 * sin(uTime * 2.0 + aPhase);
          float px = mix(8.0, 18.0, vLit) + vCheck * (6.0 + 4.0 * vBreath) + vHover * 8.0;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = px * uScale * (1.0 + 0.6 * (1.0 - vAppear) * vAppear) * clamp(8.0 / -mv.z, 0.7, 1.4);
        }`,
      fragmentShader: `
        uniform vec3 uDim; uniform vec3 uGold; uniform vec3 uCore; uniform vec3 uHalo;
        varying float vAppear; varying float vLit; varying float vCheck; varying float vBreath; varying float vHover;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          if (r > 1.0) discard;
          float lit = max(vLit, vHover);
          // 暗星：一颗小而实的点，外面一点点光
          float dimCore = smoothstep(0.42, 0.26, r);
          float dimHalo = exp(-r * r * 9.0) * 0.35;
          // 亮星：白热的核、金色的边和一圈柔光
          float core = smoothstep(0.16, 0.06, r);
          float rim = smoothstep(0.3, 0.14, r);
          float halo = exp(-r * r * 6.0);
          float ring = smoothstep(0.07, 0.0, abs(r - 0.82)) * vCheck * (0.45 + 0.5 * vBreath);
          vec3 lc = mix(uGold, uCore, core);
          lc = mix(uHalo, lc, rim);
          vec3 col = mix(uDim, lc, lit);
          float a = mix(dimCore * 0.85 + dimHalo, max(rim, halo * (0.38 + 0.18 * vBreath * vCheck)), lit) + ring;
          col = mix(col, uGold, ring * (1.0 - rim));
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * vAppear);
          #include <colorspace_fragment>
        }`,
    });
    const stars = new THREE.Points(sGeo, starMat);
    stars.frustumCulled = false;
    stars.renderOrder = 4;

    // 所有可能的路：细光线，环内侧的跨幕弧更淡
    const lPos = [], lAppear = [], lAlpha = [];
    for (const n of nodes) for (const to of n.to) {
      if (to === n.id) continue;
      const m = byId.get(to);
      const { pts, kind } = edgeOf(n, m);
      const appear = Math.max(n.appear, m.appear);
      const alpha = kind === 'inner' ? 0.2 : kind === 'back' ? 0.3 : 0.5;
      for (let k = 1; k < pts.length; k++) {
        lPos.push(pts[k - 1].x, pts[k - 1].y, pts[k - 1].z, pts[k].x, pts[k].y, pts[k].z);
        lAppear.push(appear, appear);
        lAlpha.push(alpha, alpha);
      }
    }
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
    lGeo.setAttribute('aAppear', new THREE.Float32BufferAttribute(lAppear, 1));
    lGeo.setAttribute('aAlpha', new THREE.Float32BufferAttribute(lAlpha, 1));
    lineMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x968e7f) } },
      vertexShader: `attribute float aAppear; attribute float aAlpha; uniform float uTime; varying float vA;
        void main() { vA = smoothstep(aAppear, aAppear + 1.0, uTime) * aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA; void main() { gl_FragColor = vec4(uColor, vA);
        #include <colorspace_fragment>
      }`,
    });
    const lines = new THREE.LineSegments(lGeo, lineMat);
    lines.frustumCulled = false;
    lines.renderOrder = 3;

    // 这一局的路：平放在环面上的金带，中间实、两边是柔光，按到达时间显形
    const up = new THREE.Vector3(0, 1, 0);
    const pPos = [], pT = [], pEdge = [];
    const side = new THREE.Vector3(), dir = new THREE.Vector3();
    const HALF = 0.09;
    for (const s of steps) {
      let at = s.from;
      for (let k = 1; k < s.pts.length; k++) {
        const a = s.pts[k - 1], b = s.pts[k];
        const l = a.distanceTo(b);
        dir.subVectors(b, a).normalize();
        side.crossVectors(dir, up).normalize().multiplyScalar(HALF);
        const t0 = PATH_AT + at * pace, t1 = PATH_AT + (at + l) * pace;
        const a0 = a.clone().add(side), a1 = a.clone().sub(side), b0 = b.clone().add(side), b1 = b.clone().sub(side);
        for (const [p, tt, e] of [[a0, t0, 1], [a1, t0, -1], [b0, t1, 1], [b0, t1, 1], [a1, t0, -1], [b1, t1, -1]]) {
          pPos.push(p.x, p.y + 0.002, p.z); pT.push(tt); pEdge.push(e);
        }
        at += l;
      }
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
    pGeo.setAttribute('aT', new THREE.Float32BufferAttribute(pT, 1));
    pGeo.setAttribute('aEdge', new THREE.Float32BufferAttribute(pEdge, 1));
    pathMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uGold: { value: new THREE.Color(0xc0861e) }, uHalo: { value: new THREE.Color(0xf0c25e) }, uHead: { value: new THREE.Color(0xfff6dc) } },
      vertexShader: `attribute float aT; attribute float aEdge; varying float vT; varying float vEdge;
        void main() { vT = aT; vEdge = aEdge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform vec3 uGold; uniform vec3 uHalo; uniform vec3 uHead; varying float vT; varying float vEdge;
        void main() {
          float lag = uTime - vT;
          if (lag < 0.0) discard;
          float e = abs(vEdge);
          float core = smoothstep(0.34, 0.2, e);
          float glow = exp(-e * e * 4.5) * 0.4;
          float head = 1.0 - smoothstep(0.0, 0.5, lag);
          vec3 col = mix(uHalo, uGold, core);
          col = mix(col, uHead, head * core * 0.85);
          gl_FragColor = vec4(col, max(core, glow) * (0.96 + 0.04 * head));
          #include <colorspace_fragment>
        }`,
    });
    const pathMesh = new THREE.Mesh(pGeo, pathMat);
    pathMesh.frustumCulled = false;
    pathMesh.renderOrder = 3;

    ringGroup.add(lines, pathMesh, stars);
    scene.add(ringGroup);

    fillList(path, byId);

    // 幕名写在每一段弧外侧
    layout.labels = arcs.map(arc => {
      const el = document.createElement('div');
      el.className = 'omega-act';
      el.textContent = ACT_NAME[arc.key];
      ui.root.append(el);
      return { el, local: ringPoint(arc.mid, R + 1.0), appear: STARS[0] + (STARS[1] - STARS[0]) * (arc.index + 0.5) / arcs.length };
    });

    // 倒影：沿地面翻过来，共用同一份几何和材质
    const reflected = new THREE.Group();
    reflected.matrixAutoUpdate = false;
    reflected.matrix.copy(ringGroup.matrixWorld);
    reflected.add(lines.clone(), pathMesh.clone(), stars.clone());
    layout.reflected = reflected;
    mirror.add(reflected);
  }

  // ---------------------------------------------------------------- ui
  function buildUi() {
    const style = document.createElement('style');
    style.textContent = `
      body.omega #reticle, body.omega #diegetic-hint, body.omega #touch-controls, body.omega #btn-safe314-next-dance { display: none !important; }
      body.omega #film-grain { animation-play-state: paused !important; }
      #omega-ui { position: fixed; inset: 0; pointer-events: none; z-index: 60; font-family: "Noto Serif CJK SC", "Songti SC", "STSong", serif; color: #4e4331; }
      #omega-ui .omega-act { position: absolute; left: 0; top: 0; font-size: 15px; letter-spacing: 0.32em; color: #6c5f49; white-space: nowrap; opacity: 0;
        text-shadow: 0 0 6px rgba(255, 252, 244, 0.95), 0 0 2px rgba(255, 252, 244, 0.95); will-change: transform; }
      #omega-ui .omega-title { position: absolute; left: 0; right: 0; bottom: 5vh; text-align: center; opacity: 0; transform: translateY(8px);
        transition: opacity 2.2s ease, transform 2.2s ease; }
      #omega-ui .omega-title.on { opacity: 1; transform: none; }
      #omega-ui .omega-title h1 { margin: 0; font-weight: 600; font-size: 40px; letter-spacing: 0.5em; padding-left: 0.5em; color: #4a3b1f;
        text-shadow: 0 0 18px rgba(255, 250, 236, 0.9); }
      #omega-ui .omega-title hr { width: 64px; margin: 16px auto 0; border: 0; border-top: 1px solid rgba(176, 127, 34, 0.6); }
      #omega-ui .omega-nodes { margin-top: 14px; pointer-events: none; background: none; border: 0; font: inherit; font-size: 15px; letter-spacing: 0.24em;
        color: #7d6a42; cursor: pointer; opacity: 0; transition: opacity 1.6s ease, color 0.3s; }
      #omega-ui .omega-nodes.on { opacity: 1; pointer-events: auto; }
      #omega-ui .omega-nodes:hover { color: #4a3b1f; }
      #omega-ui .omega-tip { position: absolute; padding: 8px 12px 7px; background: rgba(252, 250, 245, 0.92); border: 1px solid rgba(176, 127, 34, 0.35);
        border-radius: 4px; box-shadow: 0 6px 24px rgba(80, 64, 32, 0.12); white-space: nowrap; opacity: 0; transition: opacity 0.18s; transform: translate(14px, -50%); }
      #omega-ui .omega-tip.on { opacity: 1; }
      #omega-ui .omega-tip b { display: block; font-weight: 600; font-size: 15px; letter-spacing: 0.08em; color: #4b3d22; }
      #omega-ui .omega-tip small { display: block; margin-top: 2px; font-size: 12px; letter-spacing: 0.18em; color: #9a8b6a; }
      #omega-ui .omega-ask { position: absolute; z-index: 2; left: 50%; top: 50%; transform: translate(-50%, -50%); min-width: 300px; padding: 26px 30px 22px; text-align: center;
        background: rgba(252, 250, 245, 0.95); border: 1px solid rgba(176, 127, 34, 0.32); border-radius: 6px; box-shadow: 0 20px 60px rgba(80, 64, 32, 0.16);
        pointer-events: auto; display: none; }
      #omega-ui .omega-ask.on { display: block; }
      #omega-ui .omega-ask p { margin: 0 0 6px; font-size: 20px; letter-spacing: 0.12em; color: #3e3220; }
      #omega-ui .omega-ask small { display: block; margin-bottom: 20px; font-size: 13px; letter-spacing: 0.14em; color: #9a8b6a; }
      #omega-ui .omega-ask button { font: inherit; font-size: 14px; letter-spacing: 0.2em; padding: 8px 18px; margin: 0 6px; border-radius: 3px; cursor: pointer;
        border: 1px solid rgba(176, 127, 34, 0.6); background: transparent; color: #6b5628; }
      #omega-ui .omega-ask button.go { background: #b58a33; border-color: #b58a33; color: #fffaf0; }
      #omega-ui .omega-ask button:disabled { opacity: 0.5; cursor: default; }
      #omega-ui .omega-list { position: absolute; inset: 0; z-index: 1; display: none; flex-direction: column; align-items: center; gap: 18px; padding: 7vh 20px 4vh;
        background: #fcfaf5; pointer-events: auto; }
      #omega-ui .omega-list.on { display: flex; }
      #omega-ui .omega-list > div { flex: 1; width: min(760px, 100%); overflow-y: auto; }
      #omega-ui .omega-list h2 { margin: 22px 0 10px; font-size: 15px; font-weight: 600; letter-spacing: 0.24em; color: #9a8b6a; }
      #omega-ui .omega-list ol { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; }
      #omega-ui .omega-list button { font: inherit; font-size: 15px; padding: 7px 14px; border: 1px solid rgba(176, 127, 34, 0.35); border-radius: 4px;
        background: #fffdf8; color: #4b3d22; cursor: pointer; }
      #omega-ui .omega-list button:hover { border-color: #b58a33; }
    `;
    document.head.append(style);
    const root = document.createElement('div');
    root.id = 'omega-ui';
    root.innerHTML = `
      <div class="omega-title"><h1>光荣的进化</h1><hr><button type="button" class="omega-nodes">流程节点</button></div>
      <div class="omega-list" role="dialog" aria-modal="true" aria-label="流程节点"><div></div><button type="button">回到星环</button></div>
      <div class="omega-tip"><b></b><small></small></div>
      <div class="omega-ask" role="dialog" aria-modal="true"><p>回到这里重新玩？</p><small></small>
        <button type="button" class="go">回到这里</button><button type="button" class="stay">再看看</button></div>`;
    document.body.append(root);
    ui = {
      root,
      title: root.querySelector('.omega-title'),
      nodes: root.querySelector('.omega-nodes'),
      list: root.querySelector('.omega-list'),
      tip: root.querySelector('.omega-tip'),
      ask: root.querySelector('.omega-ask'),
    };
    ui.nodes.addEventListener('click', () => {
      listOpen = true;
      ui.tip.classList.remove('on');
      ui.list.classList.add('on');
    });
    ui.list.querySelector(':scope > button').addEventListener('click', () => {
      listOpen = false;
      ui.list.classList.remove('on');
    });
    ui.ask.querySelector('.stay').addEventListener('click', () => { confirmOpen = false; ui.ask.classList.remove('on'); });
    ui.ask.querySelector('.go').addEventListener('click', async e => {
      const pick = ui.ask.pick;
      e.currentTarget.disabled = true;
      ui.ask.querySelector('.stay').disabled = true;
      leaving = true;
      await story.rewind(pick.at);
      o.onRewound(pick.node.id);
    });
    window.addEventListener('pointermove', e => {
      pointer.x = e.clientX / window.innerWidth;
      pointer.y = e.clientY / window.innerHeight;
      pointer.px = e.clientX; pointer.py = e.clientY;
      pointer.inside = true;
    });
    canvas.addEventListener('click', () => { if (interactive() && hover >= 0) ask(layout.picks[hover]); });
  }
  function ask(pick) {
    confirmOpen = true;
    ui.ask.pick = pick;
    ui.ask.querySelector('small').textContent = pick.node.title + ' · ' + actLabel(pick.node);
    ui.ask.classList.add('on');
    ui.tip.classList.remove('on');
  }
  // 这一局走过的节点，按先后排，一幕一段。点了就问要不要回去
  function fillList(path, byId) {
    const box = ui.list.firstElementChild;
    let act = '', ol;
    for (const id of new Set(path)) {
      const n = byId.get(id), label = actLabel(n), pick = layout.picks.find(p => p.node === n);
      if (!pick) continue;
      if (label !== act) {
        act = label;
        const h = document.createElement('h2');
        h.textContent = act;
        ol = document.createElement('ol');
        box.append(h, ol);
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = n.title;
      b.addEventListener('click', () => ask(pick));
      const li = document.createElement('li');
      li.append(b);
      ol.append(li);
    }
  }
  const actLabel = n => (n.arc === 'B' ? '第五幕 · 楼里' : ACT_NAME[n.act]);
  const interactive = () => active && ring && !confirmOpen && !leaving && !listOpen && t - ringStart > layout.pathEnd + 0.6;

  // ---------------------------------------------------------------- begin
  function begin({ door, floorY: ground }) {
    if (active) throw Error('明亮的房间已经开始了');
    active = true;
    t = 0;
    document.body.classList.add('omega');
    if (document.pointerLockElement) document.exitPointerLock();
    // 定格前的最后一帧留在画布上
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(vmScene, vmCamera);

    // 声音一下切断，只剩高音
    audio.cutToSilence(0.025);
    audio.playSample('apex_wraith_shatter', { gain: 0.9, rate: 1.0, wet: 0.45 });

    camera.updateMatrixWorld(true);
    eye = camera.position.clone();
    freezeRot = camera.rotation.clone();
    bgFrom.copy(scene.background);
    fogFrom.copy(scene.fog.color);
    skyFrom.copy(hemiLight.color);
    groundFrom.copy(hemiLight.groundColor);
    hemiFrom = hemiLight.intensity;
    exposureFrom = renderer.toneMappingExposure;
    fogDensityFrom = scene.fog.density;
    floorY = ground;

    // 她：从双手和发梢开始散
    monsterRig.root.updateMatrixWorld(true);
    const bone = name => {
      const b = monsterRig.root.getObjectByName(name);
      if (!b) throw Error('女鬼没有骨骼 ' + name);
      return b.getWorldPosition(new THREE.Vector3());
    };
    const tips = ['hairSideL', 'hairSideR', 'hairBackC'].map(name => bone(name).add(new THREE.Vector3(0, -0.3, 0)));
    const wraith = ashGroup([bone('handL'), bone('handR'), ...tips], WRAITH);
    const wraithMeshes = meshesUnder(monsterRig.root);
    wraith.rMax = 0;
    const v = new THREE.Vector3();
    for (const mesh of wraithMeshes) {
      const w = worldVertices(mesh);
      for (let i = 0; i < w.length; i += 9) wraith.rMax = Math.max(wraith.rMax, wraith.dist(v.set(w[i], w[i + 1], w[i + 2])));
    }
    dissolveTree(monsterRig.root, wraith);
    // 视线先偏过去看她一眼
    const chest = bone('head').add(bone('hips')).multiplyScalar(0.5);
    const yawTo = Math.atan2(-(chest.x - eye.x), -(chest.z - eye.z));
    const delta = wrapAngle(yawTo - freezeRot.y);
    lookTurn = Math.sign(delta) * Math.min(Math.abs(delta) * 0.7, 0.62);
    lookDip = (Math.atan2(bone('head').y - 0.12 - eye.y, Math.hypot(chest.x - eye.x, chest.z - eye.z)) - freezeRot.x) * 0.6;

    // 手：在第一人称场景里，以笔为中心碎掉；碎屑按视角换到世界里
    vmCamera.updateMatrixWorld(true);
    const pen = hands.penGroup.getWorldPosition(new THREE.Vector3());
    const handsG = ashGroup([pen], HANDS);
    const handBox = new THREE.Box3().setFromObject(hands.fpvRoot, true);
    handsG.rMax = Math.max(handBox.min.distanceTo(pen), handBox.max.distanceTo(pen));
    dissolveTree(hands.fpvRoot, handsG);
    const fovK = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(vmCamera.fov / 2));
    const toWorld = p => { p.applyMatrix4(vmCamera.matrixWorldInverse); p.x *= fovK; p.y *= fovK; p.applyMatrix4(camera.matrixWorld); };

    // 楼：从真门向外
    const world = ashGroup([door], WORLD);
    world.rMax = WORLD.reach;
    groups.push(wraith, handsG, world);
    dissolveTree(worldGroup, world);
    for (const child of scene.children) {
      if (child === worldGroup || child === monsterRig.root || child === camera || child.isLight) continue;
      dissolveTree(child, world);
      looseRoots.push(child);
    }
    scene.traverse(obj => {
      if (!obj.isLight || obj === hemiLight) return;
      const p = obj.getWorldPosition(new THREE.Vector3());
      const inHand = obj.parent === camera || o.handLights.includes(obj);
      lights.push({ light: obj, base: obj.intensity, d: inHand ? 0 : p.distanceTo(door), g: inHand ? handsG : world });
    });

    const worldMeshes = meshesUnder(worldGroup).concat(
      scene.children.filter(c => c !== worldGroup && c !== monsterRig.root && c !== camera && c.visible).flatMap(c => meshesUnder(c)));
    const handMeshes = meshesUnder(hands.fpvRoot);
    // 离眼睛近的地方多取一些，远处的碎屑本来就小
    const sets = [
      sample(wraithMeshes, 3500, wraith, { life: [2.4, 4.0], out: 0.12 }),
      sample(handMeshes, 1200, handsG, { life: [1.4, 2.4], out: 0.08, toWorld }),
      sample(worldMeshes, 26000, world, { life: [2.8, 4.6], out: 0.16, reach: WORLD.reach,
        weight: (d, p) => 1 / (1 + Math.pow(p.distanceTo(eye) / 5, 2)) }),
    ];
    ashPoints = buildAsh(sets);
    scene.add(ashPoints);

    buildSpace();
    buildUi();
    sky.position.copy(eye);
    floor.position.set(eye.x, floorY - 0.004, eye.z);
    floor.material.uniforms.uCenter.value.copy(eye);
    mirror.matrixAutoUpdate = false;
    mirror.matrix.makeTranslation(0, 2 * floorY, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    const ashMirror = new THREE.Points(ashPoints.geometry, ashPoints.material);
    ashMirror.frustumCulled = false;
    mirror.add(ashMirror);

    // 星环平放在门那一侧的头顶上，抬头能看到整个环
    const fwd = new THREE.Vector3(-Math.sin(freezeRot.y), 0, -Math.cos(freezeRot.y));
    o.ringCenter = eye.clone().addScaledVector(fwd, 7.0).add(new THREE.Vector3(0, 5.4, 0));
    sky.material.uniforms.uGlowDir.value.subVectors(o.ringCenter, eye).normalize();

    // 先把改过的着色器编好，再让画面动起来
    renderer.compileAsync(scene, camera).then(() => renderer.compileAsync(vmScene, vmCamera)).then(() => { compiled = true; });
    story.settle()
      .then(() => story.ring())
      .then(data => {
        ring = data;
        buildRing(data);
      });
  }

  // ---------------------------------------------------------------- update
  const tmp = new THREE.Vector3();
  function update(dt) {
    if (!compiled) t = Math.min(t + dt, HOLD);
    else t += dt;
    for (const g of groups) g.u.uAshRadius.value = radiusAt(g, t);
    for (const { obj, g } of wholeObjects) {
      if (g.dist(obj.getWorldPosition(tmp)) < g.u.uAshRadius.value) obj.visible = false;
    }
    for (const l of lights) {
      const r = l.g.u.uAshRadius.value;
      // 灯等周围的墙碎得差不多了才灭，还没碎的地方保持原来的光
      l.light.intensity = l.base * (1 - smooth(l.d + 1.4, l.d + 3.0, r));
    }
    // 背景、雾和天色一起从黑推到白；还没碎的东西的光照晚一点才跟上
    const w = smooth(WHITE[0], WHITE[1], t);
    const lit = w * w;
    ashPoints.material.uniforms.uTime.value = t;
    ashPoints.material.uniforms.uLift.value = w;
    scene.background.copy(bgFrom).lerp(WHITE_BG, w);
    scene.fog.color.copy(fogFrom).lerp(WHITE_BG, w);
    // 雾跟着变浓，远处还没轮到的楼慢慢沉进白里，和背后的天色没有分界线
    scene.fog.density = fogDensityFrom + (0.13 - fogDensityFrom) * smooth(WORLD.start + 0.5, WORLD.start + 3.5, t);
    sky.material.uniforms.uBase.value.copy(scene.fog.color);
    for (const g of groups) g.u.uAshTint.value.copy(ASH).multiplyScalar(0.45 + 0.55 * w);
    hemiLight.color.copy(skyFrom).lerp(WHITE_BG, lit);
    hemiLight.groundColor.copy(groundFrom).lerp(WHITE_BG, lit);
    hemiLight.intensity = hemiFrom + (2.8 - hemiFrom) * lit;
    renderer.toneMappingExposure = exposureFrom + (1.5 - exposureFrom) * lit;
    const fade = 1 - w;
    document.getElementById('vignette-layer').style.opacity = String(fade);
    document.getElementById('film-grain').style.opacity = String(fade);

    if (!handsGone && t > HANDS.start + HANDS.dur + 0.1) handsGone = true;
    if (t > WRAITH.start + WRAITH.dur + 0.1) monsterRig.root.visible = false;
    if (!worldGone && t > WORLD.start + WORLD.dur + 0.3) {
      worldGone = true;
      worldGroup.visible = false;
      for (const root of looseRoots) root.visible = false;
      monsterRig.root.visible = false;
      action.endTrack('wraith');
    }
    floor.material.uniforms.uFade.value = smooth(SPACE[0], SPACE[1], t);

    // 先偏过去看她碎掉，再转回真门；光亮起来以后视线跟着慢慢抬上去
    const glance = easeInOut((t - LOOK[0]) / (LOOK[1] - LOOK[0])) - easeInOut((t - LOOK_BACK[0]) / (LOOK_BACK[1] - LOOK_BACK[0]));
    let yaw = freezeRot.y + lookTurn * glance;
    let pitch = freezeRot.x * (1 - easeInOut((t - LOOK_BACK[0]) / (LOOK_BACK[1] - LOOK_BACK[0]))) + lookDip * glance;
    const roll = freezeRot.z * (1 - w);
    if (ring && t >= GLOW_AT && ringStart === null) ringStart = t;
    const rt = ringStart === null ? -1 : t - ringStart;
    if (rt >= 0) {
      sky.material.uniforms.uGlow.value = smooth(0, 3.2, rt);
      const target = Math.atan2(o.ringCenter.y - eye.y, Math.hypot(o.ringCenter.x - eye.x, o.ringCenter.z - eye.z)) + 0.1;
      pitch += (target - pitch) * easeInOut((rt - TILT[0]) / (TILT[1] - TILT[0]));
      ringYaw += SPIN * dt;
      ringGroup.rotation.y = ringYaw;
      ringGroup.updateMatrixWorld(true);
      layout.reflected.matrix.copy(ringGroup.matrixWorld);
      starMat.uniforms.uTime.value = rt;
      lineMat.uniforms.uTime.value = rt;
      pathMat.uniforms.uTime.value = rt;
      starMat.uniforms.uBreath.value = layout.pathEnd;
      if (rt > layout.pathEnd + 0.5) ui.title.classList.add('on');
      if (rt > layout.pathEnd + 2.2) ui.nodes.classList.add('on');
    }
    // 看完以后，视线随鼠标轻轻偏一点，像人自己在抬头看
    const settle = rt >= 0 ? smooth(TILT[1], TILT[1] + 1.5, rt) : 0;
    const k = 1 - Math.exp(-dt * 3);
    parallax.yaw += ((0.5 - pointer.x) * 0.08 * settle - parallax.yaw) * k;
    parallax.pitch += ((0.5 - pointer.y) * 0.05 * settle - parallax.pitch) * k;
    camera.position.copy(eye);
    camera.rotation.set(pitch + parallax.pitch, yaw + parallax.yaw, roll, 'YXZ');
    camera.updateMatrixWorld(true);
    sky.position.copy(eye);

    const scale = renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    ashPoints.material.uniforms.uScale.value = scale;
    if (rt >= 0) {
      starMat.uniforms.uScale.value = renderer.getPixelRatio();
      placeLabels(rt);
      pick();
    }
  }

  const project = (local, out) => {
    tmp.copy(local).applyMatrix4(ringGroup.matrixWorld).project(camera);
    out.set((tmp.x * 0.5 + 0.5) * window.innerWidth, (0.5 - tmp.y * 0.5) * window.innerHeight);
    return tmp.z < 1;
  };
  const labelAt = new THREE.Vector2();
  function placeLabels(rt) {
    for (const l of layout.labels) {
      const seen = project(l.local, labelAt);
      l.el.style.transform = `translate(${labelAt.x.toFixed(1)}px, ${labelAt.y.toFixed(1)}px) translate(-50%, -50%)`;
      l.el.style.opacity = seen ? String(smooth(l.appear, l.appear + 1.2, rt)) : '0';
    }
  }

  function pick() {
    for (const p of layout.picks) p.visible = project(p.node.local, p.screen);
    if (!interactive()) return;
    let best = -1, bestD = 20;
    for (const [i, p] of layout.picks.entries()) {
      const d = pointer.inside && p.visible ? Math.hypot(p.screen.x - pointer.px, p.screen.y - pointer.py) : Infinity;
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best !== hover) {
      hover = best;
      starMat.uniforms.uHover.value = best < 0 ? -1 : layout.picks[best].node.star;
      canvas.style.cursor = best < 0 ? '' : 'pointer';
      if (best >= 0) {
        const n = layout.picks[best].node;
        ui.tip.querySelector('b').textContent = n.title;
        ui.tip.querySelector('small').textContent = actLabel(n);
      }
      ui.tip.classList.toggle('on', best >= 0);
    }
    if (hover >= 0) {
      const s = layout.picks[hover].screen;
      ui.tip.style.left = s.x + 'px';
      ui.tip.style.top = s.y + 'px';
    }
  }

  function render() {
    if (!compiled) return;
    renderer.clear();
    renderer.render(scene, camera);
    if (!handsGone) {
      renderer.clearDepth();
      renderer.render(vmScene, vmCamera);
    }
  }

  function status() {
    return {
      active, t: Number(t.toFixed(2)), compiled, ring: Boolean(ring),
      ringTime: ringStart === null ? null : Number((t - ringStart).toFixed(2)),
      pathEnd: layout?.pathEnd ?? null, interactive: interactive(), hover, listOpen,
      picks: layout?.picks?.map(p => ({ node: p.node.id, title: p.node.title, act: actLabel(p.node), at: p.at, x: Math.round(p.screen.x), y: Math.round(p.screen.y) })) ?? [],
      particles: ashPoints ? ashPoints.geometry.attributes.position.count : 0,
    };
  }

  return { begin, update, render, status, get active() { return active; } };
}
