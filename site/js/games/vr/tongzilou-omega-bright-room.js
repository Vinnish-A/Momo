// Ω《光荣的进化》：推开真门的一瞬间时间停住。女鬼、手和整栋楼依次化成飞灰，
// 白里亮起这一局的星环：五幕和楼里各占一段弧，走过的路被金线依次点亮，本局的断点可以点回去重玩。
// 这里只管画面、声音和点选；剧情数据和回到断点都由服务端给出。

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const easeInOut = u => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(u));

// 时间都从推开门那一刻算起（秒）
const HOLD = 1.25;                                 // 完全定住，只剩高音
const WRAITH = { start: 1.25, dur: 1.9, band: 0.32, power: 1.0 };
const HANDS = { start: 2.35, dur: 1.25, band: 0.12, power: 1.0 };
const WORLD = { start: 3.0, dur: 6.0, band: 0.9, power: 1.45, reach: 32 };
const WHITE = [3.2, 9.4];                          // 雾、天色和曝光从黑推到白
const SPACE = [8.2, 10.2];                         // 地面和倒影浮出来
const GLOW_AT = 10.2;                              // 星环那一侧先亮起光
// 星环自己的时间轴，从光亮起来算
const TILT = [0.8, 7.2];
const STARS = [1.8, 5.6];
const PATH_AT = 6.0;

const ACTS = ['I', 'II', 'III', 'IV', 'V', 'B'];
const ACT_NAME = { I: '第一幕', II: '第二幕', III: '第三幕', IV: '第四幕', V: '第五幕', B: '楼里' };
const PATCHABLE = new Set([
  'MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshBasicMaterial', 'MeshLambertMaterial',
  'MeshPhongMaterial', 'MeshToonMaterial', 'MeshMatcapMaterial', 'LineBasicMaterial', 'PointsMaterial',
]);

const ASH_GLSL = `
uniform vec3 uAshCenter;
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
`;

export function createOmegaBrightRoom(THREE, o) {
  const { renderer, scene, camera, vmScene, vmCamera, worldGroup, monsterRig, hands, audio, action, story, hemiLight } = o;
  const canvas = renderer.domElement;
  const lights = [];
  const groups = [];
  let active = false, t = 0, compiled = false, ringStart = null, ring = null, layout = null;
  let freezeRot = null, eye = null, floorY = 0, worldGone = false, handsGone = false;
  const looseRoots = [];
  let pointer = { x: 0.5, y: 0.5, inside: false }, hover = -1, confirmOpen = false, leaving = false;
  let ui = null, ashPoints = null, sky = null, floor = null, mirror = null, ringGroup = null;
  let starMat = null, lineMat = null, pathMat = null, labelSprites = [];
  const parallax = { yaw: 0, pitch: 0 };
  const bgFrom = new THREE.Color(), fogFrom = new THREE.Color(), skyFrom = new THREE.Color(), groundFrom = new THREE.Color();
  let hemiFrom = 0;
  const WHITE_BG = new THREE.Color(0xf6f5f1);

  // ---------------------------------------------------------------- dissolve
  function ashUniforms(center, timing) {
    return {
      timing,
      u: {
        uAshCenter: { value: center.clone() },
        uAshRadius: { value: -100 },
        uAshBand: { value: timing.band },
        uAshTint: { value: new THREE.Color(0xe9e5dc) },
      },
    };
  }
  // 半径走到 rMax + band 时，这一组的表面全部散完
  function radiusAt(g, time) {
    const { start, dur, power, band } = g.timing;
    if (time < start) return -100;
    return (g.rMax + band) * Math.pow(clamp01((time - start) / dur), power);
  }
  const patched = new Map();
  function patchMaterial(mat, g) {
    if (patched.has(mat)) return true;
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
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${ASH_GLSL}
void main() {
  float ashN = ashNoise(vAshWorld * 7.0) * 0.6 + ashNoise(vAshWorld * 1.9) * 0.4;
  float ashK = (uAshRadius - distance(vAshWorld, uAshCenter)) / uAshBand;
  if (ashK > ashN) discard;
  float ashEdge = 1.0 - smoothstep(0.0, 0.14, ashN - ashK);`)
        .replace(/}\s*$/, '  gl_FragColor.rgb = mix(gl_FragColor.rgb, uAshTint, ashEdge * 0.85);\n}');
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

  // 在网格表面按面积取点；toWorld 把第一人称场景里的点换到世界里
  function sample(meshes, budget, g, opts) {
    const v = new THREE.Vector3();
    const entries = [];
    let total = 0;
    for (const mesh of meshes) {
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      const world = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        if (opts.toWorld) opts.toWorld(v);
        world[i * 3] = v.x; world[i * 3 + 1] = v.y; world[i * 3 + 2] = v.z;
      }
      const index = geo.index;
      const tris = index ? index.count / 3 : pos.count / 3;
      const cum = new Float64Array(tris);
      for (let f = 0; f < tris; f++) {
        const a = index ? index.getX(f * 3) : f * 3, b = index ? index.getX(f * 3 + 1) : f * 3 + 1, c = index ? index.getX(f * 3 + 2) : f * 3 + 2;
        const ax = world[a * 3], ay = world[a * 3 + 1], az = world[a * 3 + 2];
        const ux = world[b * 3] - ax, uy = world[b * 3 + 1] - ay, uz = world[b * 3 + 2] - az;
        const wx = world[c * 3] - ax, wy = world[c * 3 + 1] - ay, wz = world[c * 3 + 2] - az;
        const cx = uy * wz - uz * wy, cy = uz * wx - ux * wz, cz = ux * wy - uy * wx;
        const area = 0.5 * Math.sqrt(cx * cx + cy * cy + cz * cz);
        const mx = ax + (ux + wx) / 3 - g.u.uAshCenter.value.x;
        const my = ay + (uy + wy) / 3 - g.u.uAshCenter.value.y;
        const mz = az + (uz + wz) / 3 - g.u.uAshCenter.value.z;
        const d = Math.sqrt(mx * mx + my * my + mz * mz);
        total += opts.reach && d > opts.reach ? 0 : area * (opts.weight ? opts.weight(d) : 1);
        cum[f] = total;
      }
      entries.push({ mesh, world, index, cum, end: total });
    }
    const out = { pos: [], color: [], dir: [], delay: [], life: [], seed: [] };
    if (total <= 0) return out;
    const c = new THREE.Color();
    const center = g.u.uAshCenter.value;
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
      const x = world[ia * 3] * wa + world[ib * 3] * wb + world[ic * 3] * wc;
      const y = world[ia * 3 + 1] * wa + world[ib * 3 + 1] * wb + world[ic * 3 + 1] * wc;
      const z = world[ia * 3 + 2] * wa + world[ib * 3 + 2] * wb + world[ic * 3 + 2] * wc;
      const dx = x - center.x, dy = y - center.y, dz = z - center.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (opts.reach && d > opts.reach) continue;
      const mat = materialFor(mesh, f);
      if (!mat || mat.visible === false || (mat.transparent && mat.opacity < 0.05)) continue;
      const uv = mesh.geometry.attributes.uv;
      surfaceColor(mat, uv ? uv.getX(ia) * wa + uv.getX(ib) * wb + uv.getX(ic) * wc : null,
        uv ? uv.getY(ia) * wa + uv.getY(ib) * wb + uv.getY(ic) * wc : null, c);
      // 碎屑在溶解边缘经过它的那一刻飞出
      const reachR = d + Math.random() * g.timing.band;
      const u = Math.pow(Math.min(1.08, reachR / (g.rMax + g.timing.band)), 1 / g.timing.power);
      const inv = 1 / Math.max(0.05, d);
      out.pos.push(x, y, z);
      out.color.push(c.r, c.g, c.b);
      out.dir.push(dx * inv * opts.out, dy * inv * opts.out * 0.4, dz * inv * opts.out);
      out.delay.push(g.timing.start + g.timing.dur * u);
      out.life.push(opts.life[0] + Math.random() * (opts.life[1] - opts.life[0]));
      out.seed.push(Math.random());
    }
    return out;
  }

  function meshesUnder(root, filter) {
    const list = [];
    root.updateMatrixWorld(true);
    root.traverseVisible(obj => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      if (mats.every(m => !m.visible || (m.transparent && m.opacity < 0.05))) return;
      if (!filter || filter(obj)) list.push(obj);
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
    geo.setAttribute('aDir', join('dir', 3));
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
        uAsh: { value: new THREE.Color(0xd9d5cc) },
      },
      vertexShader: `
        attribute vec3 aColor; attribute vec3 aDir; attribute float aDelay; attribute float aLife; attribute float aSeed;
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
          vec3 q = position * 0.55 + vec3(aSeed * 7.0, -uTime * 0.21, 0.0);
          vec3 swirl = curl(q) * 0.42 + curl(q * 2.3 + 4.7) * 0.18;
          float ease = smoothstep(0.0, 0.7, age);
          vec3 p = position + aDir * age + vec3(0.0, 1.0, 0.0) * (0.2 + aSeed * 0.22) * age * ease
                 + vec3(0.0, 0.09, 0.0) * age * age + swirl * age * ease;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float size = mix(0.022, 0.042, aSeed) * (1.0 - 0.55 * k);
          gl_PointSize = clamp(size * uScale / -mv.z, 0.0, 22.0);
          vec3 lit = aColor * mix(0.22, 1.0, uLift);
          vColor = mix(lit, uAsh, smoothstep(0.02, 0.55, k));
          vAlpha = smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.5, 1.0, k));
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d) * 2.0;
          if (r > 1.0) discard;
          gl_FragColor = vec4(vColor, vAlpha * smoothstep(1.0, 0.55, r));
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
        side: THREE.BackSide, depthWrite: false, transparent: true, fog: false,
        uniforms: {
          uFade: { value: 0 }, uGlow: { value: 0 }, uGlowDir: { value: new THREE.Vector3(0, 1, 0) },
          uHorizon: { value: new THREE.Color(0xf8f7f3) }, uZenith: { value: new THREE.Color(0xdfe0e2) },
          uWarm: { value: new THREE.Color(0xfff4dc) }, uGround: { value: new THREE.Color(0xeeece6) },
        },
        vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uFade; uniform float uGlow; uniform vec3 uGlowDir; uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uWarm; uniform vec3 uGround;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 col = d.y >= 0.0 ? mix(uHorizon, uZenith, smoothstep(0.05, 0.95, d.y) * uGlow) : mix(uHorizon, uGround, smoothstep(0.0, 0.25, -d.y));
            float g = max(dot(d, uGlowDir), 0.0);
            col = mix(col, uWarm, (pow(g, 10.0) * 0.75 + pow(g, 60.0) * 0.5) * uGlow);
            gl_FragColor = vec4(col, uFade);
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
            gl_FragColor = vec4(uColor, uFade * (0.84 - 0.5 * far));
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
      // 去掉回头的边，按最长路径分层；同一层的节点沿半径排开，分支就成了分叉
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
    const gap = 0.13;
    const totalDepth = arcs.reduce((s, a) => s + a.depth, 0);
    const span = Math.PI * 2 - gap * arcs.length;
    let angle = Math.PI / 2 + gap / 2 + 0.2;
    const R = 3.3;
    for (const [ai, arc] of arcs.entries()) {
      const width = span * arc.depth / totalDepth;
      arc.from = angle; arc.to = angle - width;
      const byLayer = new Map();
      for (const n of arc.nodes) {
        const l = arc.layer.get(n.id);
        if (!byLayer.has(l)) byLayer.set(l, []);
        byLayer.get(l).push(n);
      }
      for (const [l, list] of byLayer) {
        list.sort((a, b) => a.index - b.index);
        const a = angle - width * (l + 0.5) / arc.depth;
        list.forEach((n, j) => {
          const off = (j - (list.length - 1) / 2) * Math.min(0.3, 1.2 / list.length);
          n.angle = a; n.radius = R + off;
          n.local = new THREE.Vector3(Math.cos(a) * n.radius, Math.sin(a) * n.radius, off * 0.25);
          n.appear = STARS[0] + (STARS[1] - STARS[0]) * (ai + (l + 0.5) / arc.depth) / arcs.length;
        });
      }
      arc.mid = angle - width / 2;
      angle -= width + gap;
    }
    return { byId, arcs, R };
  }

  // 两个节点之间的光线：相邻的直连，跨得远的从环里穿过去，回头的从环外绕
  function edgePoints(a, b, R) {
    let da = Math.abs(a.angle - b.angle);
    if (da > Math.PI) da = Math.PI * 2 - da;
    const back = a.arc === b.arc && b.angle > a.angle + 1e-6;
    if (!back && da < 0.55) return [a.local, b.local];
    const mid = a.local.clone().add(b.local).multiplyScalar(0.5);
    const ctrl = back
      ? mid.clone().setZ(0).normalize().multiplyScalar(R + 0.55 + da * 0.3).setZ(mid.z)
      : mid.clone().multiplyScalar(Math.max(0.05, 0.8 - da * 0.35));
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const s = i / 18;
      pts.push(new THREE.Vector3()
        .addScaledVector(a.local, (1 - s) * (1 - s))
        .addScaledVector(ctrl, 2 * s * (1 - s))
        .addScaledVector(b.local, s * s));
    }
    return pts;
  }

  function textSprite(text) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.font = '28px "Noto Serif CJK SC", "Songti SC", "STSong", serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8a816f';
    ctx.fillText(text.split('').join(' '), 128, 34);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, fog: false, toneMapped: false }));
    sprite.scale.set(0.84, 0.21, 1);
    sprite.renderOrder = 2;
    return sprite;
  }

  function buildRing(data) {
    layout = layoutRing(data);
    const { byId, arcs, R } = layout;
    const path = data.path.filter((id, i) => id !== data.path[i - 1]);
    const firstAt = new Map();
    for (const c of data.checkpoints) if (!firstAt.has(c.node)) firstAt.set(c.node, c.at);
    const here = path[path.length - 1];
    // 金线匀速走完这一局的路，经过的节点依次点亮
    const steps = [];
    let length = 0;
    for (let i = 1; i < path.length; i++) {
      const pts = edgePoints(byId.get(path[i - 1]), byId.get(path[i]), R);
      let l = 0;
      for (let k = 1; k < pts.length; k++) l += pts[k].distanceTo(pts[k - 1]);
      steps.push({ pts, l, from: length });
      length += l;
    }
    const pathDur = Math.min(8.5, Math.max(4.0, length / 2.2));
    const pace = pathDur / Math.max(0.001, length);
    const litAt = new Map([[path[0], PATH_AT]]);
    for (const [i, s] of steps.entries()) if (!litAt.has(path[i + 1])) litAt.set(path[i + 1], PATH_AT + (s.from + s.l) * pace);
    layout.pathEnd = PATH_AT + pathDur;
    layout.picks = [];

    ringGroup = new THREE.Group();
    ringGroup.position.copy(o.ringCenter);
    ringGroup.lookAt(eye);
    ringGroup.rotateX(-0.52);
    ringGroup.updateMatrixWorld(true);

    // 星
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
      if (can) layout.picks.push({ node: n, at: firstAt.get(n.id), world: n.local.clone().applyMatrix4(ringGroup.matrixWorld), screen: new THREE.Vector2() });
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
        uDim: { value: new THREE.Color(0x9c9588) }, uGold: { value: new THREE.Color(0xb07f22) }, uHalo: { value: new THREE.Color(0xe7c36f) },
      },
      vertexShader: `
        attribute float aAppear; attribute float aLit; attribute float aCheck; attribute float aPhase; attribute float aIndex;
        uniform float uTime; uniform float uBreath; uniform float uHover; uniform float uScale;
        varying float vAppear; varying float vLit; varying float vCheck; varying float vBreath; varying float vHover;
        void main() {
          vAppear = smoothstep(aAppear, aAppear + 0.7, uTime);
          vLit = smoothstep(aLit, aLit + 0.35, uTime);
          vHover = abs(aIndex - uHover) < 0.5 ? 1.0 : 0.0;
          float on = smoothstep(uBreath, uBreath + 1.2, uTime) * aCheck;
          vCheck = on;
          vBreath = 0.5 + 0.5 * sin(uTime * 2.2 + aPhase);
          float px = mix(5.0, 8.0, vLit) + on * (7.0 + 3.0 * vBreath) + vHover * 7.0;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = px * uScale * (1.0 + 0.6 * (1.0 - vAppear) * vAppear);
        }`,
      fragmentShader: `
        uniform vec3 uDim; uniform vec3 uGold; uniform vec3 uHalo;
        varying float vAppear; varying float vLit; varying float vCheck; varying float vBreath; varying float vHover;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          if (r > 1.0) discard;
          float core = smoothstep(0.42, 0.18, r);
          float halo = exp(-r * r * 5.0);
          float ring = smoothstep(0.1, 0.0, abs(r - 0.78)) * vCheck * (0.35 + 0.45 * vBreath);
          vec3 col = mix(uDim, uGold, max(vLit, vHover));
          col = mix(col, uHalo, halo * 0.35 * max(vLit, vCheck));
          float a = core * mix(0.55, 1.0, vLit) + halo * (0.12 + 0.4 * vLit) + ring + vHover * halo * 0.4;
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * vAppear);
          #include <colorspace_fragment>
        }`,
    });
    const stars = new THREE.Points(sGeo, starMat);
    stars.frustumCulled = false;
    stars.renderOrder = 4;

    // 所有可能的路：细光线
    const lPos = [], lAppear = [];
    for (const n of nodes) for (const to of n.to) {
      if (to === n.id) continue;
      const m = byId.get(to);
      const pts = edgePoints(n, m, R);
      const appear = Math.max(n.appear, m.appear);
      for (let k = 1; k < pts.length; k++) {
        lPos.push(pts[k - 1].x, pts[k - 1].y, pts[k - 1].z, pts[k].x, pts[k].y, pts[k].z);
        lAppear.push(appear, appear);
      }
    }
    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(lPos, 3));
    lGeo.setAttribute('aAppear', new THREE.Float32BufferAttribute(lAppear, 1));
    lineMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false,
      uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xa39b8c) } },
      vertexShader: `attribute float aAppear; uniform float uTime; varying float vA;
        void main() { vA = smoothstep(aAppear, aAppear + 1.0, uTime); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA; void main() { gl_FragColor = vec4(uColor, 0.42 * vA);
        #include <colorspace_fragment>
      }`,
    });
    const lines = new THREE.LineSegments(lGeo, lineMat);
    lines.frustumCulled = false;
    lines.renderOrder = 3;

    // 这一局的路：一条在环面上的金色细带，按到达时间显形
    const normal = new THREE.Vector3(0, 0, 1);
    const pPos = [], pT = [];
    const side = new THREE.Vector3(), dir = new THREE.Vector3();
    for (const s of steps) {
      let at = s.from;
      for (let k = 1; k < s.pts.length; k++) {
        const a = s.pts[k - 1], b = s.pts[k];
        const l = a.distanceTo(b);
        dir.subVectors(b, a).normalize();
        side.crossVectors(dir, normal).normalize().multiplyScalar(0.016);
        const t0 = PATH_AT + at * pace, t1 = PATH_AT + (at + l) * pace;
        const a0 = a.clone().add(side), a1 = a.clone().sub(side), b0 = b.clone().add(side), b1 = b.clone().sub(side);
        for (const [p, tt] of [[a0, t0], [a1, t0], [b0, t1], [b0, t1], [a1, t0], [b1, t1]]) { pPos.push(p.x, p.y, p.z); pT.push(tt); }
        at += l;
      }
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
    pGeo.setAttribute('aT', new THREE.Float32BufferAttribute(pT, 1));
    pathMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uGold: { value: new THREE.Color(0xc4922e) }, uHead: { value: new THREE.Color(0xfff1c8) } },
      vertexShader: `attribute float aT; varying float vT; void main() { vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform vec3 uGold; uniform vec3 uHead; varying float vT;
        void main() {
          float lag = uTime - vT;
          if (lag < 0.0) discard;
          float head = 1.0 - smoothstep(0.0, 0.35, lag);
          gl_FragColor = vec4(mix(uGold, uHead, head * 0.8), 0.92);
          #include <colorspace_fragment>
        }`,
    });
    const pathMesh = new THREE.Mesh(pGeo, pathMat);
    pathMesh.frustumCulled = false;
    pathMesh.renderOrder = 3;

    ringGroup.add(lines, pathMesh, stars);
    for (const arc of arcs) {
      const sprite = textSprite(ACT_NAME[arc.key]);
      sprite.position.set(Math.cos(arc.mid) * (R + 0.95), Math.sin(arc.mid) * (R + 0.95), 0);
      sprite.userData.appear = STARS[0] + (STARS[1] - STARS[0]) * (ACTS.indexOf(arc.key) + 0.5) / ACTS.length;
      labelSprites.push(sprite);
      ringGroup.add(sprite);
    }
    scene.add(ringGroup);

    // 倒影：沿地面翻过来，共用同一份几何和材质
    const reflected = new THREE.Group();
    reflected.matrixAutoUpdate = false;
    reflected.matrix.copy(ringGroup.matrixWorld);
    reflected.add(lines.clone(), pathMesh.clone(), stars.clone());
    mirror.add(reflected);
  }

  // ---------------------------------------------------------------- ui
  function buildUi() {
    const style = document.createElement('style');
    style.textContent = `
      body.omega #reticle, body.omega #diegetic-hint, body.omega #touch-controls, body.omega #btn-safe314-next-dance { display: none !important; }
      body.omega #film-grain { animation-play-state: paused !important; }
      #omega-ui { position: fixed; inset: 0; pointer-events: none; z-index: 60; font-family: "Noto Serif CJK SC", "Songti SC", "STSong", serif; color: #4e4331; }
      #omega-ui .omega-title { position: absolute; left: 0; right: 0; bottom: 3.5vh; text-align: center; opacity: 0; transform: translateY(10px); filter: blur(6px);
        transition: opacity 2.6s ease, transform 2.6s ease, filter 2.6s ease; }
      #omega-ui .omega-title.on { opacity: 1; transform: none; filter: none; }
      #omega-ui .omega-title h1 { margin: 0; font-weight: 500; font-size: 40px; letter-spacing: 0.55em; padding-left: 0.55em; color: #5a4a2c; }
      #omega-ui .omega-title hr { width: 64px; margin: 18px auto 0; border: 0; border-top: 1px solid rgba(176, 127, 34, 0.55); }
      #omega-ui .omega-ledger { margin-top: 18px; pointer-events: auto; background: none; border: 0; font: inherit; font-size: 14px; letter-spacing: 0.2em;
        color: #8a7a58; cursor: pointer; opacity: 0; transition: opacity 1.6s ease, color 0.3s; }
      #omega-ui .omega-ledger.on { opacity: 1; }
      #omega-ui .omega-ledger:hover { color: #5a4a2c; }
      #omega-ui .omega-tip { position: absolute; padding: 8px 12px 7px; background: rgba(252, 250, 245, 0.92); border: 1px solid rgba(176, 127, 34, 0.35);
        border-radius: 4px; box-shadow: 0 6px 24px rgba(80, 64, 32, 0.12); white-space: nowrap; opacity: 0; transition: opacity 0.18s; transform: translate(14px, -50%); }
      #omega-ui .omega-tip.on { opacity: 1; }
      #omega-ui .omega-tip b { display: block; font-weight: 600; font-size: 15px; letter-spacing: 0.08em; color: #4b3d22; }
      #omega-ui .omega-tip small { display: block; margin-top: 2px; font-size: 12px; letter-spacing: 0.18em; color: #9a8b6a; }
      #omega-ui .omega-ask { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); min-width: 300px; padding: 26px 30px 22px; text-align: center;
        background: rgba(252, 250, 245, 0.95); border: 1px solid rgba(176, 127, 34, 0.32); border-radius: 6px; box-shadow: 0 20px 60px rgba(80, 64, 32, 0.16);
        pointer-events: auto; display: none; }
      #omega-ui .omega-ask.on { display: block; }
      #omega-ui .omega-ask p { margin: 0 0 6px; font-size: 20px; letter-spacing: 0.12em; color: #3e3220; }
      #omega-ui .omega-ask small { display: block; margin-bottom: 20px; font-size: 13px; letter-spacing: 0.14em; color: #9a8b6a; }
      #omega-ui .omega-ask button { font: inherit; font-size: 14px; letter-spacing: 0.2em; padding: 8px 18px; margin: 0 6px; border-radius: 3px; cursor: pointer;
        border: 1px solid rgba(176, 127, 34, 0.6); background: transparent; color: #6b5628; }
      #omega-ui .omega-ask button.go { background: #b58a33; border-color: #b58a33; color: #fffaf0; }
      #omega-ui .omega-ask button:disabled { opacity: 0.5; cursor: default; }
    `;
    document.head.append(style);
    const root = document.createElement('div');
    root.id = 'omega-ui';
    root.innerHTML = `
      <div class="omega-title"><h1>光荣的进化</h1><hr><button type="button" class="omega-ledger">这一局的账本</button></div>
      <div class="omega-tip"><b></b><small></small></div>
      <div class="omega-ask" role="dialog" aria-modal="true"><p>回到这里重新玩？</p><small></small>
        <button type="button" class="go">回到这里</button><button type="button" class="stay">再看看</button></div>`;
    document.body.append(root);
    ui = {
      root,
      title: root.querySelector('.omega-title'),
      ledger: root.querySelector('.omega-ledger'),
      tip: root.querySelector('.omega-tip'),
      ask: root.querySelector('.omega-ask'),
    };
    ui.ledger.addEventListener('click', () => { leaving = true; o.onLedger(); });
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
    canvas.addEventListener('click', () => {
      if (!interactive() || hover < 0) return;
      const pick = layout.picks[hover];
      confirmOpen = true;
      ui.ask.pick = pick;
      ui.ask.querySelector('small').textContent = pick.node.title + ' · ' + actLabel(pick.node);
      ui.ask.classList.add('on');
      ui.tip.classList.remove('on');
    });
  }
  const actLabel = n => (n.arc === 'B' ? '第五幕 · 楼里' : ACT_NAME[n.act]);
  const interactive = () => active && ring && !confirmOpen && !leaving && t - ringStart > layout.pathEnd + 0.6;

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
    floorY = ground;

    const wraith = ashUniforms(new THREE.Vector3(), WRAITH);
    const handsG = ashUniforms(new THREE.Vector3(), HANDS);
    const world = ashUniforms(door, WORLD);
    groups.push(wraith, handsG, world);

    // 她：从胸口向外碎掉
    const wraithMeshes = meshesUnder(monsterRig.root);
    const box = new THREE.Box3().setFromObject(monsterRig.root, true);
    box.getCenter(wraith.u.uAshCenter.value).y += 0.18;
    wraith.rMax = box.getSize(new THREE.Vector3()).length() * 0.62;
    dissolveTree(monsterRig.root, wraith);
    // 手：在第一人称场景里，以笔为中心碎掉；碎屑按视角换到世界里
    vmCamera.updateMatrixWorld(true);
    hands.penGroup.getWorldPosition(handsG.u.uAshCenter.value);
    const handBox = new THREE.Box3().setFromObject(hands.fpvRoot, true);
    handsG.rMax = Math.max(handBox.min.distanceTo(handsG.u.uAshCenter.value), handBox.max.distanceTo(handsG.u.uAshCenter.value));
    dissolveTree(hands.fpvRoot, handsG);
    const fovK = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(vmCamera.fov / 2));
    const toWorld = v => { v.applyMatrix4(vmCamera.matrixWorldInverse); v.x *= fovK; v.y *= fovK; v.applyMatrix4(camera.matrixWorld); };
    // 楼：从真门向外
    world.rMax = WORLD.reach;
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
    const sets = [
      sample(wraithMeshes, 9000, wraith, { life: [2.6, 4.6], out: 0.32 }),
      sample(handMeshes, 2600, handsG, { life: [1.6, 2.8], out: 0.18, toWorld }),
      sample(worldMeshes, 40000, world, { life: [2.4, 4.4], out: 0.26, reach: WORLD.reach, weight: d => 1 / (1 + (d / 6) * (d / 6)) }),
    ];
    ashPoints = buildAsh(sets);
    scene.add(ashPoints);
    monsterRig.root.updateMatrixWorld(true);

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

    // 星环挂在门那一侧的头顶上
    const fwd = new THREE.Vector3(-Math.sin(freezeRot.y), 0, -Math.cos(freezeRot.y));
    o.ringCenter = eye.clone().addScaledVector(fwd, 6.2).add(new THREE.Vector3(0, 4.7, 0));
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
  function update(dt) {
    if (!compiled) t = Math.min(t + dt, HOLD);
    else t += dt;
    for (const g of groups) g.u.uAshRadius.value = radiusAt(g, t);
    for (const { obj, g } of wholeObjects) {
      const c = obj.getWorldPosition(new THREE.Vector3());
      if (c.distanceTo(g.u.uAshCenter.value) < g.u.uAshRadius.value) obj.visible = false;
    }
    for (const l of lights) {
      const r = l.g.u.uAshRadius.value;
      l.light.intensity = l.base * (1 - smooth(l.d - 0.4, l.d + 0.6, r));
    }
    ashPoints.material.uniforms.uTime.value = t;
    const w = smooth(WHITE[0], WHITE[1], t);
    ashPoints.material.uniforms.uLift.value = w;
    scene.background.copy(bgFrom).lerp(WHITE_BG, w);
    scene.fog.color.copy(fogFrom).lerp(WHITE_BG, w);
    scene.fog.density = 0.068 + (0.03 - 0.068) * w;
    hemiLight.color.copy(skyFrom).lerp(WHITE_BG, w);
    hemiLight.groundColor.copy(groundFrom).lerp(WHITE_BG, w);
    hemiLight.intensity = hemiFrom + (2.8 - hemiFrom) * w;
    renderer.toneMappingExposure = 1.06 + 0.5 * w;
    const fade = 1 - w;
    document.getElementById('vignette-layer').style.opacity = String(fade);
    document.getElementById('film-grain').style.opacity = String(fade);

    // 碎开的洞后面先透出白光；楼全散了就收掉
    sky.material.uniforms.uFade.value = smooth(WORLD.start - 0.2, WORLD.start + 0.8, t);
    if (!handsGone && t > HANDS.start + HANDS.dur + 0.1) handsGone = true;
    if (!worldGone && t > WORLD.start + WORLD.dur + 0.3) {
      worldGone = true;
      worldGroup.visible = false;
      for (const root of looseRoots) root.visible = false;
      monsterRig.root.visible = false;
      action.endTrack('wraith');
    }
    if (t > WRAITH.start + WRAITH.dur + 0.1) monsterRig.root.visible = false;
    const space = smooth(SPACE[0], SPACE[1], t);
    floor.material.uniforms.uFade.value = space;

    // 光先亮，视线跟着慢慢抬上去
    let pitch = freezeRot.x, roll = freezeRot.z * (1 - w);
    if (ring && t >= GLOW_AT && ringStart === null) ringStart = t;
    const rt = ringStart === null ? -1 : t - ringStart;
    if (rt >= 0) {
      sky.material.uniforms.uGlow.value = smooth(0, 3.2, rt);
      const target = Math.atan2(o.ringCenter.y - eye.y, Math.hypot(o.ringCenter.x - eye.x, o.ringCenter.z - eye.z)) - 0.13;
      pitch = freezeRot.x + (target - freezeRot.x) * easeInOut((rt - TILT[0]) / (TILT[1] - TILT[0]));
      starMat.uniforms.uTime.value = rt;
      lineMat.uniforms.uTime.value = rt;
      pathMat.uniforms.uTime.value = rt;
      starMat.uniforms.uBreath.value = layout.pathEnd;
      for (const s of labelSprites) s.material.opacity = 0.8 * smooth(s.userData.appear, s.userData.appear + 1.2, rt);
      if (rt > layout.pathEnd + 0.5) ui.title.classList.add('on');
      if (rt > layout.pathEnd + 2.2) ui.ledger.classList.add('on');
    }
    // 看完以后，视线随鼠标轻轻偏一点，像人自己在抬头看
    const settle = rt >= 0 ? smooth(TILT[1], TILT[1] + 1.5, rt) : 0;
    const k = 1 - Math.exp(-dt * 3);
    parallax.yaw += ((0.5 - pointer.x) * 0.09 * settle - parallax.yaw) * k;
    parallax.pitch += ((0.5 - pointer.y) * 0.06 * settle - parallax.pitch) * k;
    camera.position.copy(eye);
    camera.rotation.set(pitch + parallax.pitch, freezeRot.y + parallax.yaw, roll, 'YXZ');
    camera.updateMatrixWorld(true);
    sky.position.copy(eye);

    const scale = renderer.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    ashPoints.material.uniforms.uScale.value = scale;
    if (starMat) starMat.uniforms.uScale.value = renderer.getPixelRatio();
    pick();
  }

  function pick() {
    if (!interactive()) return;
    const w = window.innerWidth, h = window.innerHeight;
    let best = -1, bestD = 20;
    for (const [i, p] of layout.picks.entries()) {
      const v = p.world.clone().project(camera);
      p.screen.set((v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h);
      const d = pointer.inside ? Math.hypot(p.screen.x - pointer.px, p.screen.y - pointer.py) : Infinity;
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
      pathEnd: layout?.pathEnd ?? null, interactive: interactive(), hover,
      picks: layout?.picks?.map(p => ({ node: p.node.id, title: p.node.title, act: actLabel(p.node), at: p.at, x: Math.round(p.screen.x), y: Math.round(p.screen.y) })) ?? [],
      particles: ashPoints ? ashPoints.geometry.attributes.position.count : 0,
    };
  }

  return { begin, update, render, status, get active() { return active; } };
}
