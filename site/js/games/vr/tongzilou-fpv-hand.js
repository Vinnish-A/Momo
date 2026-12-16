// ============================================================================
// ANATOMICAL CATMULL-CLARK MANIFOLD DUAL-HAND FPV SYSTEM
// - Right Hand: 17-Bone 2-Manifold Hand + 1990s Yellow Hero Ballpoint Pen (Steady Glow)
// - Left Hand:  17-Bone 2-Manifold Hand + 3D 1990s Chrome/Postal-Green Iron Flashlight
// - Seamless 3D Procedural Dermal Shader + Acute-Angle Smooth Wrist Curvature Solver
// - Full Act-5 Procedural Animations: Locomotion, Wall Retract, 6-State Mailbox Tugs,
//   Brass Key Pinch & 90° Lock Turn, Keypad Press, 1.0s Viscous True Door Push,
//   and Ending C 3.0s Stacked-Hand High-Damping Pen Drag
// ============================================================================

function createAnatomicalFpvSystem(THREE, renderer, maxAniso, pbrOrRustTex) {
  'use strict';

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) {
    const t = clamp01((x - e0) / ((e1 - e0) || 1e-6));
    return t * t * (3 - 2 * t);
  }
  function gauss(x, mu, sig) {
    const d = (x - mu) / sig;
    return Math.exp(-0.5 * d * d);
  }
  function gauss2(x, y, mx, my, sx, sy) {
    const dx = (x - mx) / sx, dy = (y - my) / sy;
    return Math.exp(-0.5 * (dx * dx + dy * dy));
  }
  function segDistSq2D(px, pz, ax, az, bx, bz) {
    const vx = bx - ax, vz = bz - az;
    const wx = px - ax, wz = pz - az;
    const L2 = vx * vx + vz * vz || 1e-9;
    const t = clamp01((wx * vx + wz * vz) / L2);
    const dx = px - (ax + t * vx), dz = pz - (az + t * vz);
    return { d2: dx * dx + dz * dz, t: t };
  }

  function setTexSRGB(tex) {
    if (!tex) return tex;
    if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
    else if ('encoding' in tex && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    if (maxAniso) tex.anisotropy = maxAniso;
    return tex;
  }

  const NUM_BONES = 17;

  const FINGER_SPECS = [
    { name: 'index',  col: 0, mcp: [-0.0295, 0.0012, -0.0820], yaw: -0.028, lengths: [0.0420, 0.0250, 0.0182], radii: [0.0095, 0.0082, 0.0070, 0.0055], bones: [5, 6, 7] },
    { name: 'middle', col: 2, mcp: [-0.0098, 0.0034, -0.0865], yaw:  0.000, lengths: [0.0460, 0.0278, 0.0192], radii: [0.0100, 0.0086, 0.0073, 0.0057], bones: [8, 9, 10] },
    { name: 'ring',   col: 4, mcp: [ 0.0098, 0.0015, -0.0815], yaw:  0.036, lengths: [0.0425, 0.0255, 0.0182], radii: [0.0092, 0.0080, 0.0068, 0.0053], bones: [11, 12, 13] },
    { name: 'pinky',  col: 6, mcp: [ 0.0280,-0.0028, -0.0730], yaw:  0.086, lengths: [0.0340, 0.0206, 0.0158], radii: [0.0081, 0.0069, 0.0059, 0.0047], bones: [14, 15, 16] }
  ];

  const THUMB_SPEC = {
    cmc: [-0.0275, -0.0108, -0.0195],
    dir: [-0.675, -0.220, -0.704],
    lengths: [0.0360, 0.0300, 0.0240],
    radii: [0.0150, 0.0112, 0.0096, 0.0082],
    bones: [2, 3, 4]
  };

  const REST_LANDMARKS = (function () {
    const fingers = FINGER_SPECS.map((fs) => {
      const sY = Math.sin(fs.yaw), cY = Math.cos(fs.yaw);
      const [L1, L2, L3] = fs.lengths;
      const mcp = fs.mcp.slice();
      const pip = [mcp[0] - sY * L1, mcp[1] - 0.0006, mcp[2] - cY * L1];
      const dip = [pip[0] - sY * L2, pip[1] - 0.0005, pip[2] - cY * L2];
      const tip = [dip[0] - sY * L3, dip[1] - 0.0004, dip[2] - cY * L3];
      return { spec: fs, mcp, pip, dip, tip, dirX: -sY, dirZ: -cY };
    });
    const td = new THREE.Vector3(THUMB_SPEC.dir[0], THUMB_SPEC.dir[1], THUMB_SPEC.dir[2]).normalize();
    const [tL1, tL2, tL3] = THUMB_SPEC.lengths;
    const cmc = THUMB_SPEC.cmc.slice();
    const tmcp = [cmc[0] + td.x * tL1, cmc[1] + td.y * tL1, cmc[2] + td.z * tL1];
    const tipJ = [tmcp[0] + td.x * tL2, tmcp[1] + td.y * tL2, tmcp[2] + td.z * tL2];
    const ttip = [tipJ[0] + td.x * tL3, tipJ[1] + td.y * tL3, tipJ[2] + td.z * tL3];
    return { fingers, thumb: { cmc, mcp: tmcp, ip: tipJ, tip: ttip, dir: td } };
  })();

  // --------------------------------------------------------------------------
  // 1. CATMULL-CLARK SUBDIVISION
  // --------------------------------------------------------------------------
  function catmullClarkSubdivide(cage, levels) {
    let verts = cage.verts;
    let quads = cage.quads;
    const numBones = verts[0].w.length;

    function avgAttrs(indices, weights) {
      let px = 0, py = 0, pz = 0, ao = 0;
      const bw = new Float32Array(numBones);
      let wSum = 0;
      for (let i = 0; i < indices.length; i++) {
        const vt = verts[indices[i]];
        const wt = weights ? weights[i] : 1.0;
        wSum += wt;
        px += vt.p[0] * wt; py += vt.p[1] * wt; pz += vt.p[2] * wt;
        ao += vt.ao * wt;
        for (let b = 0; b < numBones; b++) bw[b] += vt.w[b] * wt;
      }
      const inv = 1.0 / (wSum || 1);
      let bwSum = 0;
      for (let b = 0; b < numBones; b++) { bw[b] *= inv; bwSum += bw[b]; }
      if (bwSum > 1e-6) for (let b = 0; b < numBones; b++) bw[b] /= bwSum;
      return { p: [px * inv, py * inv, pz * inv], ao: ao * inv, w: bw };
    }

    for (let lv = 0; lv < levels; lv++) {
      const V = verts.length, F = quads.length;
      const facePts = new Array(F);
      for (let f = 0; f < F; f++) facePts[f] = avgAttrs(quads[f], null);

      const edgeMap = new Map();
      const edges = [];
      const vertFaces = Array.from({ length: V }, () => []);
      const vertEdges = Array.from({ length: V }, () => []);

      function getEdgeId(a, b) {
        const lo = a < b ? a : b, hi = a < b ? b : a;
        const key = lo * 131072 + hi;
        let eid = edgeMap.get(key);
        if (eid === undefined) {
          eid = edges.length;
          edgeMap.set(key, eid);
          edges.push({ a: lo, b: hi, faces: [] });
          vertEdges[lo].push(eid);
          vertEdges[hi].push(eid);
        }
        return eid;
      }

      const quadEdges = new Array(F);
      for (let f = 0; f < F; f++) {
        const q = quads[f];
        const qe = new Array(4);
        for (let k = 0; k < 4; k++) {
          vertFaces[q[k]].push(f);
          const eid = getEdgeId(q[k], q[(k + 1) & 3]);
          edges[eid].faces.push(f);
          qe[k] = eid;
        }
        quadEdges[f] = qe;
      }

      const newVerts = new Array(V + F + edges.length);
      for (let i = 0; i < V; i++) {
        const vf = vertFaces[i], ve = vertEdges[i];
        const n = vf.length;
        const orig = verts[i];
        if (n < 3 || ve.length !== n) {
          newVerts[i] = { p: orig.p.slice(), ao: orig.ao, w: new Float32Array(orig.w) };
          continue;
        }
        let fx = 0, fy = 0, fz = 0;
        for (let k = 0; k < n; k++) {
          const fp = facePts[vf[k]].p;
          fx += fp[0]; fy += fp[1]; fz += fp[2];
        }
        fx /= n; fy /= n; fz /= n;

        let ex = 0, ey = 0, ez = 0;
        const nIdx = [i], nW = [n * 1.5];
        for (let k = 0; k < ve.length; k++) {
          const e = edges[ve[k]];
          const pa = verts[e.a].p, pb = verts[e.b].p;
          ex += 0.5 * (pa[0] + pb[0]);
          ey += 0.5 * (pa[1] + pb[1]);
          ez += 0.5 * (pa[2] + pb[2]);
          nIdx.push(e.a === i ? e.b : e.a);
          nW.push(0.25);
        }
        ex /= n; ey /= n; ez /= n;

        const c1 = 1.0 / n, c2 = 2.0 / n, c3 = (n - 3.0) / n;
        const blended = avgAttrs(nIdx, nW);
        blended.p = [
          c1 * fx + c2 * ex + c3 * orig.p[0],
          c1 * fy + c2 * ey + c3 * orig.p[1],
          c1 * fz + c2 * ez + c3 * orig.p[2]
        ];
        newVerts[i] = blended;
      }

      for (let f = 0; f < F; f++) newVerts[V + f] = facePts[f];

      const edgeOffset = V + F;
      for (let eIdx = 0; eIdx < edges.length; eIdx++) {
        const e = edges[eIdx];
        const midAttr = avgAttrs([e.a, e.b], [1, 1]);
        if (e.faces.length === 2) {
          const fp0 = facePts[e.faces[0]].p, fp1 = facePts[e.faces[1]].p;
          const pa = verts[e.a].p, pb = verts[e.b].p;
          midAttr.p = [
            0.25 * (pa[0] + pb[0] + fp0[0] + fp1[0]),
            0.25 * (pa[1] + pb[1] + fp0[1] + fp1[1]),
            0.25 * (pa[2] + pb[2] + fp0[2] + fp1[2])
          ];
        }
        newVerts[edgeOffset + eIdx] = midAttr;
      }

      const newQuads = new Array(F * 4);
      let qi = 0;
      for (let f = 0; f < F; f++) {
        const q = quads[f], qe = quadEdges[f], fpIdx = V + f;
        const e0 = edgeOffset + qe[0], e1 = edgeOffset + qe[1], e2 = edgeOffset + qe[2], e3 = edgeOffset + qe[3];
        newQuads[qi++] = [q[0], e0, fpIdx, e3];
        newQuads[qi++] = [e0, q[1], e1, fpIdx];
        newQuads[qi++] = [fpIdx, e1, q[2], e2];
        newQuads[qi++] = [e3, fpIdx, e2, q[3]];
      }
      verts = newVerts;
      quads = newQuads;
    }
    return { verts, quads };
  }

  // --------------------------------------------------------------------------
  // 2. BUILD MANIFOLD QUAD CAGE & ANATOMICAL SCULPTING
  // --------------------------------------------------------------------------
  function makeWeights(pairs) {
    const w = new Float32Array(NUM_BONES);
    let s = 0;
    for (let i = 0; i < pairs.length; i++) { w[pairs[i][0]] += pairs[i][1]; s += pairs[i][1]; }
    if (s > 1e-6) for (let b = 0; b < NUM_BONES; b++) w[b] /= s;
    return w;
  }

  function buildRightHandManifoldCage() {
    const verts = [], quads = [];
    function addVert(p, ao, wPairs) {
      const idx = verts.length;
      verts.push({ p, ao, w: makeWeights(wPairs) });
      return idx;
    }
    function addQuad(a, b, c, d) { quads.push([a, b, c, d]); }

    const NX = 7, NY = 2, NZ = 6;
    const grid = [];
    const xKnuckle = [-0.0398, -0.0202, -0.0182, -0.0009, 0.0009, 0.0182, 0.0202, 0.0372];
    const xWrist   = [-0.0265, -0.0130, -0.0110, -0.0006, 0.0006, 0.0110, 0.0130, 0.0275];
    const xForearm = [-0.0312, -0.0150, -0.0128, -0.0007, 0.0007, 0.0128, 0.0150, 0.0322];
    const zSlices  = [0.095, 0.034, 0.004, -0.019, -0.047, -0.067, -0.0835];

    for (let iz = 0; iz <= NZ; iz++) {
      grid[iz] = [];
      for (let iy = 0; iy <= NY; iy++) {
        grid[iz][iy] = [];
        for (let ix = 0; ix <= NX; ix++) {
          const ux = ix / NX;
          let x;
          if (iz === 0) x = xForearm[ix];
          else if (iz === 1) x = xForearm[ix] * 0.42 + xWrist[ix] * 0.58;
          else if (iz === 2) x = xWrist[ix] * 0.95;
          else {
            const fp = smoothstep(2, 6, iz);
            x = xWrist[ix] * (1 - fp) + xKnuckle[ix] * fp;
          }

          if (ix <= 2 && (iz === 3 || iz === 4)) {
            const radW = 1.0 - ix / 2.5;
            x -= (iz === 3 ? 0.0080 : 0.0086) * radW * (iy === 0 ? 1.15 : (iy === 1 ? 1.0 : 0.62));
          }
          if (ix >= 6 && iz >= 3 && iz <= 5) x += 0.0025 * ((ix - 5) / 2);
          if (ix === 7 && (iz === 1 || iz === 2) && iy >= 1) x += (iz === 1 ? 0.0032 : 0.0020);

          let z = zSlices[iz];
          const archStagger = (ix <= 1 ? -0.0005 : (ix <= 3 ? -0.0032 : (ix <= 5 ? +0.0014 : +0.0096)));
          if (iz >= 4) z += archStagger * ((iz - 3) / 3);
          if (iz === 6 && ix >= 1 && ix <= 6) {
            if (iy === 2) z += 0.0036;
            if (iy === 0) z -= 0.0044;
          }

          const halfThick = [0.0248, 0.0196, 0.0166, 0.0174, 0.0160, 0.0142, 0.0122][iz];
          const edgeRound = (ix === 0 || ix === NX) ? 0.54 : ((ix === 1 || ix === NX - 1) ? 0.85 : 1.0);
          let y = (iy - 1) * halfThick * edgeRound;

          if (iz >= 2) {
            const pAmt = smoothstep(1.5, 5.5, iz);
            y -= Math.pow(Math.max(0, ux - 0.26), 1.65) * 0.0090 * pAmt;
            if (iy === 0 && iz >= 3 && iz <= 5) {
              y += Math.sin(ux * Math.PI) * (iz === 4 ? 0.0064 : 0.0038);
            }
            if (iy === 0 && (iz === 3 || iz === 4) && ix <= 2) {
              y -= (1 - ix / 2.4) * (iz === 3 ? 0.0076 : 0.0062);
            }
            if (iy === 0 && iz >= 3 && iz <= 5 && ix >= 5) {
              y -= ((ix - 4.5) / 2.5) * 0.0045;
            }
          }

          let ao = 1.0;
          if (iz === 0) ao = 0.30;
          else if (iz === 1) ao = 0.68;
          if (iy === 0 && iz >= 3 && iz <= 5 && ix >= 1 && ix <= 6) ao *= 0.64;
          if (iz === 6 && ix >= 1 && ix <= 6 && iy <= 1) ao *= 0.58;

          // Smooth C2 weight blending across forearm (bone 0) -> wrist/palm (bone 1) so wrist curvature never kinks!
          let wPairs;
          if (iz === 0) wPairs = [[0, 1.0]];
          else if (iz === 1) wPairs = [[0, 0.72], [1, 0.28]];
          else if (iz === 2) wPairs = [[0, 0.34], [1, 0.66]];
          else {
            const forearmTail = (iz === 3) ? 0.10 : 0.0;
            const thInf = (ix <= 2 && iy <= 1 && (iz === 3 || iz === 4))
              ? (1.0 - ix / 2.5) * (iy === 0 ? 0.52 : 0.36)
              : 0.0;
            if (thInf > 0.01) {
              wPairs = forearmTail > 0
                ? [[0, forearmTail], [1, 1.0 - thInf - forearmTail], [2, thInf]]
                : [[1, 1.0 - thInf], [2, thInf]];
            } else {
              wPairs = forearmTail > 0 ? [[0, forearmTail], [1, 1.0 - forearmTail]] : [[1, 1.0]];
            }
          }
          grid[iz][iy][ix] = addVert([x, y, z], ao, wPairs);
        }
      }
    }

    for (let iz = 0; iz < NZ; iz++) {
      for (let ix = 0; ix < NX; ix++) {
        addQuad(grid[iz][2][ix], grid[iz][2][ix + 1], grid[iz + 1][2][ix + 1], grid[iz + 1][2][ix]);
        addQuad(grid[iz][0][ix], grid[iz + 1][0][ix], grid[iz + 1][0][ix + 1], grid[iz][0][ix + 1]);
      }
    }
    for (let iz = 0; iz < NZ; iz++) {
      for (let iy = 0; iy < NY; iy++) {
        addQuad(grid[iz][iy][NX], grid[iz + 1][iy][NX], grid[iz + 1][iy + 1][NX], grid[iz][iy + 1][NX]);
      }
    }
    for (let iz = 0; iz < NZ; iz++) {
      if (iz === 3) continue;
      for (let iy = 0; iy < NY; iy++) {
        addQuad(grid[iz][iy][0], grid[iz][iy + 1][0], grid[iz + 1][iy + 1][0], grid[iz + 1][iy][0]);
      }
    }
    for (let iy = 0; iy < NY; iy++) {
      for (let ix = 0; ix < NX; ix++) {
        addQuad(grid[0][iy][ix], grid[0][iy][ix + 1], grid[0][iy + 1][ix + 1], grid[0][iy + 1][ix]);
      }
    }
    for (let ix = 0; ix < NX; ix++) {
      if (ix === 0 || ix === 2 || ix === 4 || ix === 6) continue;
      for (let iy = 0; iy < NY; iy++) {
        addQuad(grid[NZ][iy][ix], grid[NZ][iy + 1][ix], grid[NZ][iy + 1][ix + 1], grid[NZ][iy][ix + 1]);
      }
    }

    for (let fIdx = 0; fIdx < FINGER_SPECS.length; fIdx++) {
      const fs = FINGER_SPECS[fIdx];
      const c = fs.col;
      let prevLoop = [
        grid[NZ][0][c], grid[NZ][1][c], grid[NZ][2][c],
        grid[NZ][2][c + 1], grid[NZ][1][c + 1], grid[NZ][0][c + 1]
      ];
      const [L1, L2, L3] = fs.lengths;
      const totL = L1 + L2 + L3;
      const uPip = L1 / totL, uDip = (L1 + L2) / totL;
      const [bMcp, bPip, bDip] = fs.bones;
      const sFracs = [0.09, 0.24, 0.40, 0.47, 0.61, 0.72, 0.78, 0.90, 1.00];
      const sinY = Math.sin(fs.yaw), cosY = Math.cos(fs.yaw);

      for (let r = 0; r < sFracs.length; r++) {
        const u = sFracs[r];
        const dist = u * totL;
        const cx = fs.mcp[0] - sinY * dist;
        const cy = fs.mcp[1] - 0.0014 * u;
        const cz = fs.mcp[2] - cosY * dist;

        let baseR;
        if (u < uPip) baseR = fs.radii[0] + (fs.radii[1] - fs.radii[0]) * (u / uPip);
        else if (u < uDip) baseR = fs.radii[1] + (fs.radii[2] - fs.radii[1]) * ((u - uPip) / (uDip - uPip));
        else baseR = fs.radii[2] + (fs.radii[3] - fs.radii[2]) * ((u - uDip) / (1 - uDip));

        const pipW = 1.0 + 0.082 * gauss(u, uPip, 0.052);
        const dipW = 1.0 + 0.058 * gauss(u, uDip, 0.045);
        const tipDome = (r === sFracs.length - 1) ? 0.56 : ((r === sFracs.length - 2) ? 0.88 : 1.0);

        const rx = baseR * pipW * dipW * tipDome;
        const ryDorsal = baseR * 0.82 * (1.0 + 0.055 * gauss(u, uPip, 0.05)) * tipDome;
        const padBelly = 1.0 + 0.13 * gauss(u, uPip * 0.52, 0.09)
                       + 0.11 * gauss(u, (uPip + uDip) * 0.50, 0.07)
                       + 0.14 * gauss(u, uDip + 0.11, 0.06)
                       - 0.09 * gauss(u, uPip, 0.032) - 0.08 * gauss(u, uDip, 0.028);
        const ryPalmar = baseR * 0.88 * padBelly * tipDome;

        function fWeights(isDorsal) {
          const shift = isDorsal ? 0.036 : -0.016;
          const uEff = u - shift;
          if (uEff < 0.02) return [[1, 0.30], [bMcp, 0.70]];
          if (uEff < uPip - 0.048) return [[bMcp, 1.0]];
          if (uEff < uPip + 0.048) {
            const t = smoothstep(uPip - 0.048, uPip + 0.048, uEff);
            return [[bMcp, 1 - t], [bPip, t]];
          }
          if (uEff < uDip - 0.042) return [[bPip, 1.0]];
          if (uEff < uDip + 0.042) {
            const t = smoothstep(uDip - 0.042, uDip + 0.042, uEff);
            return [[bPip, 1 - t], [bDip, t]];
          }
          return [[bDip, 1.0]];
        }

        const localPts = [
          [-rx * 0.74, -ryPalmar],
          [-rx * 1.04, -ryPalmar * 0.05],
          [-rx * 0.76, +ryDorsal],
          [+rx * 0.76, +ryDorsal],
          [+rx * 1.04, -ryPalmar * 0.05],
          [+rx * 0.74, -ryPalmar]
        ];
        const nextLoop = new Array(6);
        for (let k = 0; k < 6; k++) {
          const lx = localPts[k][0], ly = localPts[k][1];
          const wx = cx + cosY * lx, wy = cy + ly, wz = cz + sinY * lx;
          const isDorsal = (k === 2 || k === 3);
          const isPalmar = (k === 0 || k === 5);
          const innerSide = (k === 1 && fIdx > 0) || (k === 4 && fIdx < 3);
          let ao = innerSide ? (0.60 + 0.16 * u) : 0.96;
          if (isPalmar) {
            ao *= 0.68;
            if (Math.abs(u - uPip) < 0.055 || Math.abs(u - uDip) < 0.05) ao *= 0.74;
          }
          nextLoop[k] = addVert([wx, wy, wz], ao, fWeights(isDorsal));
        }
        for (let k = 0; k < 6; k++) {
          addQuad(prevLoop[k], prevLoop[(k + 1) % 6], nextLoop[(k + 1) % 6], nextLoop[k]);
        }
        prevLoop = nextLoop;
      }
      addQuad(prevLoop[0], prevLoop[1], prevLoop[4], prevLoop[5]);
      addQuad(prevLoop[1], prevLoop[2], prevLoop[3], prevLoop[4]);
    }

    {
      let prevThumb = [
        grid[3][0][0], grid[3][1][0], grid[3][2][0],
        grid[4][2][0], grid[4][1][0], grid[4][0][0]
      ];
      const dir = REST_LANDMARKS.thumb.dir;
      const dorsalRef = new THREE.Vector3(-0.34, 0.90, 0.27).normalize();
      const sideAxis = new THREE.Vector3().crossVectors(dorsalRef, dir).normalize();
      const upAxis = new THREE.Vector3().crossVectors(dir, sideAxis).normalize();

      const [tL1, tL2, tL3] = THUMB_SPEC.lengths;
      const totTL = tL1 + tL2 + tL3;
      const uMcp = tL1 / totTL, uIp = (tL1 + tL2) / totTL;
      const [bCmc, bTmcp, bTip] = THUMB_SPEC.bones;
      const tFracs = [0.14, 0.33, 0.45, 0.61, 0.73, 0.88, 1.00];

      for (let r = 0; r < tFracs.length; r++) {
        const u = tFracs[r];
        const dist = u * totTL;
        const cx = THUMB_SPEC.cmc[0] + dir.x * dist;
        const cy = THUMB_SPEC.cmc[1] + dir.y * dist;
        const cz = THUMB_SPEC.cmc[2] + dir.z * dist;

        let baseR;
        if (u < uMcp) baseR = THUMB_SPEC.radii[0] + (THUMB_SPEC.radii[1] - THUMB_SPEC.radii[0]) * (u / uMcp);
        else if (u < uIp) baseR = THUMB_SPEC.radii[1] + (THUMB_SPEC.radii[2] - THUMB_SPEC.radii[1]) * ((u - uMcp) / (uIp - uMcp));
        else baseR = THUMB_SPEC.radii[2] + (THUMB_SPEC.radii[3] - THUMB_SPEC.radii[2]) * ((u - uIp) / (1 - uIp));

        const cond = 1.0 + 0.085 * gauss(u, uMcp, 0.06) + 0.085 * gauss(u, uIp, 0.055);
        const dome = (r === tFracs.length - 1) ? 0.58 : ((r === tFracs.length - 2) ? 0.90 : 1.0);
        const rs = baseR * cond * dome;
        const rUp = baseR * 0.82 * dome;
        const rPad = baseR * (0.90 + 0.15 * gauss(u, 0.85, 0.08)) * dome;

        function tWeights(isDorsal) {
          const uEff = u - (isDorsal ? 0.032 : -0.015);
          if (uEff < uMcp - 0.055) return [[bCmc, 1.0]];
          if (uEff < uMcp + 0.055) {
            const t = smoothstep(uMcp - 0.055, uMcp + 0.055, uEff);
            return [[bCmc, 1 - t], [bTmcp, t]];
          }
          if (uEff < uIp - 0.050) return [[bTmcp, 1.0]];
          if (uEff < uIp + 0.050) {
            const t = smoothstep(uIp - 0.050, uIp + 0.050, uEff);
            return [[bTmcp, 1 - t], [bTip, t]];
          }
          return [[bTip, 1.0]];
        }

        const ringOffsets = [
          [+rs * 0.76, -rPad],
          [+rs * 1.05, -rPad * 0.05],
          [+rs * 0.76, +rUp],
          [-rs * 0.76, +rUp],
          [-rs * 1.05, -rPad * 0.05],
          [-rs * 0.76, -rPad]
        ];
        const nextLoop = new Array(6);
        for (let k = 0; k < 6; k++) {
          const sOff = ringOffsets[k][0], uOff = ringOffsets[k][1];
          const wx = cx + sideAxis.x * sOff + upAxis.x * uOff;
          const wy = cy + sideAxis.y * sOff + upAxis.y * uOff;
          const wz = cz + sideAxis.z * sOff + upAxis.z * uOff;
          const isDorsal = (k === 2 || k === 3);
          const isPalmar = (k === 0 || k === 5);
          let ao = (k === 4 || k === 5) ? (u < 0.42 ? 0.64 : 0.78) : 0.98;
          if (isPalmar) ao *= 0.80;
          nextLoop[k] = addVert([wx, wy, wz], ao, tWeights(isDorsal));
        }
        for (let k = 0; k < 6; k++) {
          addQuad(prevThumb[k], prevThumb[(k + 1) % 6], nextLoop[(k + 1) % 6], nextLoop[k]);
        }
        prevThumb = nextLoop;
      }
      addQuad(prevThumb[0], prevThumb[1], prevThumb[4], prevThumb[5]);
      addQuad(prevThumb[1], prevThumb[2], prevThumb[3], prevThumb[4]);
    }

    return { verts, quads };
  }

  function sculptSubdividedHand(sub) {
    const V = sub.verts.length;
    const normals = Array.from({ length: V }, () => [0, 0, 0]);
    for (let f = 0; f < sub.quads.length; f++) {
      const [a, b, c, d] = sub.quads[f];
      const pa = sub.verts[a].p, pb = sub.verts[b].p, pc = sub.verts[c].p, pd = sub.verts[d].p;
      const ux = pc[0] - pa[0], uy = pc[1] - pa[1], uz = pc[2] - pa[2];
      const vx = pd[0] - pb[0], vy = pd[1] - pb[1], vz = pd[2] - pb[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      normals[a][0] += nx; normals[a][1] += ny; normals[a][2] += nz;
      normals[b][0] += nx; normals[b][1] += ny; normals[b][2] += nz;
      normals[c][0] += nx; normals[c][1] += ny; normals[c][2] += nz;
      normals[d][0] += nx; normals[d][1] += ny; normals[d][2] += nz;
    }

    for (let i = 0; i < V; i++) {
      const vt = sub.verts[i];
      const p = vt.p;
      const nl = Math.hypot(normals[i][0], normals[i][1], normals[i][2]) || 1;
      const nx = normals[i][0] / nl, ny = normals[i][1] / nl, nz = normals[i][2] / nl;
      vt.n = [nx, ny, nz];

      let disp = 0.0;
      const dorsalMask = clamp01((ny - 0.12) / 0.65);
      const palmarMask = clamp01((-ny - 0.12) / 0.65);

      if (dorsalMask > 0.001) {
        for (let f = 0; f < REST_LANDMARKS.fingers.length; f++) {
          const fl = REST_LANDMARKS.fingers[f];
          const kPeak = gauss2(p[0], p[2], fl.mcp[0], fl.mcp[2] + 0.0045, 0.0066, 0.0082);
          disp += kPeak * 0.0024 * dorsalMask;

          const wx0 = fl.mcp[0] * 0.24, wz0 = 0.008;
          const sd = segDistSq2D(p[0], p[2], wx0, wz0, fl.mcp[0], fl.mcp[2] + 0.003);
          const tendonBell = Math.exp(-sd.d2 / (0.0022 * 0.0022)) * smoothstep(0.05, 0.30, sd.t) * (1.0 - 0.15 * sd.t);
          disp += tendonBell * 0.00085 * dorsalMask;

          const pipPeak = gauss2(p[0], p[2], fl.pip[0], fl.pip[2], 0.0052, 0.0048);
          const dipPeak = gauss2(p[0], p[2], fl.dip[0], fl.dip[2], 0.0044, 0.0040);
          disp += (pipPeak * 0.00095 + dipPeak * 0.00060) * dorsalMask;

          const nailCx = (fl.dip[0] * 0.30 + fl.tip[0] * 0.70);
          const nailCz = (fl.dip[2] * 0.30 + fl.tip[2] * 0.70);
          const nailW = fl.spec.radii[3] * 0.74;
          const nailL = fl.spec.lengths[2] * 0.34;
          const rN = Math.hypot((p[0] - nailCx) / nailW, (p[2] - nailCz) / nailL);
          if (rN < 1.35) {
            const bed = smoothstep(1.05, 0.72, rN);
            const fold = gauss(rN, 1.04, 0.14) * clamp01((p[2] - nailCz + nailL * 0.4) / nailL);
            disp += (-0.00055 * bed + 0.00032 * fold) * dorsalMask;
            if (fold > 0.25) vt.ao *= (1.0 - 0.16 * fold);
          }
        }

        for (let f = 0; f < 3; f++) {
          const mA = REST_LANDMARKS.fingers[f].mcp, mB = REST_LANDMARKS.fingers[f + 1].mcp;
          const vx = 0.5 * (mA[0] + mB[0]), vz = 0.5 * (mA[2] + mB[2]) + 0.003;
          const val = gauss2(p[0], p[2], vx, vz, 0.0042, 0.012);
          disp -= val * 0.0014 * dorsalMask;
          vt.ao *= (1.0 - val * 0.18 * dorsalMask);
        }

        const fdi = gauss2(p[0], p[2], -0.0355, -0.049, 0.0105, 0.0165);
        disp += fdi * 0.0026 * clamp01((ny + 0.25) / 0.8);

        const styloid = gauss2(p[0], p[2], 0.0255, 0.020, 0.0060, 0.0075);
        disp += styloid * 0.0022 * dorsalMask;

        const v1 = segDistSq2D(p[0], p[2], -0.011, 0.018, -0.019, -0.056);
        const v2 = segDistSq2D(p[0], p[2],  0.009, 0.022,  0.001, -0.058);
        const v3 = segDistSq2D(p[0], p[2],  0.009, 0.015,  0.017, -0.052);
        const veinH = Math.exp(-v1.d2 / (0.0014 * 0.0014)) + Math.exp(-v2.d2 / (0.0015 * 0.0015)) + Math.exp(-v3.d2 / (0.0013 * 0.0013));
        disp += Math.min(1.0, veinH) * 0.00038 * dorsalMask;
      }

      if (palmarMask > 0.001) {
        for (let f = 0; f < REST_LANDMARKS.fingers.length; f++) {
          const fl = REST_LANDMARKS.fingers[f];
          const gMcp = gauss2(p[0], p[2], fl.mcp[0], fl.mcp[2] - 0.004, 0.0085, 0.0022);
          const gPip = gauss2(p[0], p[2], fl.pip[0], fl.pip[2], 0.0075, 0.0018);
          const gDip = gauss2(p[0], p[2], fl.dip[0], fl.dip[2], 0.0065, 0.0016);
          const groove = (gMcp + gPip + gDip) * palmarMask;
          disp -= groove * 0.00075;
          vt.ao *= (1.0 - Math.min(0.32, groove * 0.26));
        }
      }

      p[0] += nx * disp;
      p[1] += ny * disp;
      p[2] += nz * disp;
    }

    const n2 = Array.from({ length: V }, () => [0, 0, 0]);
    for (let f = 0; f < sub.quads.length; f++) {
      const [a, b, c, d] = sub.quads[f];
      const pa = sub.verts[a].p, pb = sub.verts[b].p, pc = sub.verts[c].p, pd = sub.verts[d].p;
      const ux = pc[0] - pa[0], uy = pc[1] - pa[1], uz = pc[2] - pa[2];
      const vx = pd[0] - pb[0], vy = pd[1] - pb[1], vz = pd[2] - pb[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      n2[a][0] += nx; n2[a][1] += ny; n2[a][2] += nz;
      n2[b][0] += nx; n2[b][1] += ny; n2[b][2] += nz;
      n2[c][0] += nx; n2[c][1] += ny; n2[c][2] += nz;
      n2[d][0] += nx; n2[d][1] += ny; n2[d][2] += nz;
    }
    for (let i = 0; i < V; i++) {
      const nl = Math.hypot(n2[i][0], n2[i][1], n2[i][2]) || 1;
      sub.verts[i].n = [n2[i][0] / nl, n2[i][1] / nl, n2[i][2] / nl];
    }
  }

  function buildHandBufferGeometry(sub, isRight) {
    const sgn = isRight ? 1 : -1;
    const V = sub.verts.length;
    const positions = new Float32Array(V * 3);
    const restPos   = new Float32Array(V * 3);
    const restNrm   = new Float32Array(V * 3);
    const colors    = new Float32Array(V * 3);
    const skinIdx   = new Uint16Array(V * 4);
    const skinWgt   = new Float32Array(V * 4);

    for (let i = 0; i < V; i++) {
      const vt = sub.verts[i];
      positions[i * 3]     = vt.p[0] * sgn;
      positions[i * 3 + 1] = vt.p[1];
      positions[i * 3 + 2] = vt.p[2];

      restPos[i * 3]     = vt.p[0];
      restPos[i * 3 + 1] = vt.p[1];
      restPos[i * 3 + 2] = vt.p[2];

      restNrm[i * 3]     = vt.n[0];
      restNrm[i * 3 + 1] = vt.n[1];
      restNrm[i * 3 + 2] = vt.n[2];

      const ao = clamp(vt.ao, 0.22, 1.0);
      colors[i * 3]     = Math.pow(ao, 0.78);
      colors[i * 3 + 1] = Math.pow(ao, 0.96);
      colors[i * 3 + 2] = Math.pow(ao, 1.06);

      const pairs = [];
      for (let b = 0; b < NUM_BONES; b++) {
        if (vt.w[b] > 0.0005) pairs.push([b, vt.w[b]]);
      }
      pairs.sort((a, b) => b[1] - a[1]);
      while (pairs.length < 4) pairs.push([0, 0]);
      const sum4 = (pairs[0][1] + pairs[1][1] + pairs[2][1] + pairs[3][1]) || 1;
      skinIdx[i * 4]     = pairs[0][0];
      skinIdx[i * 4 + 1] = pairs[1][0];
      skinIdx[i * 4 + 2] = pairs[2][0];
      skinIdx[i * 4 + 3] = pairs[3][0];
      skinWgt[i * 4]     = pairs[0][1] / sum4;
      skinWgt[i * 4 + 1] = pairs[1][1] / sum4;
      skinWgt[i * 4 + 2] = pairs[2][1] / sum4;
      skinWgt[i * 4 + 3] = pairs[3][1] / sum4;
    }

    const indices = [];
    for (let f = 0; f < sub.quads.length; f++) {
      const [i0, i1, i2, i3] = sub.quads[f];
      if (isRight) indices.push(i0, i1, i2, i0, i2, i3);
      else indices.push(i0, i2, i1, i0, i3, i2);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aRestPos', new THREE.BufferAttribute(restPos, 3));
    geo.setAttribute('aRestNrm', new THREE.BufferAttribute(restNrm, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIdx, 4));
    geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWgt, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function buildSkinnedFingernailsGeometry(isRight) {
    const sgn = isRight ? 1 : -1;
    const positions = [], uvs = [], skinIndices = [], skinWeights = [], indices = [];
    const rows = 7, cols = 7;

    function addNailPlate(pStart, pEnd, upVec, sideVec, width, length, boneId) {
      const baseV = positions.length / 3;
      const fwd = new THREE.Vector3().subVectors(pEnd, pStart).normalize();
      for (let r = 0; r < rows; r++) {
        const vr = r / (rows - 1);
        const taperW = width * (0.82 + 0.22 * Math.sin(vr * Math.PI * 0.78));
        const zAlong = (vr - 0.5) * length;
        for (let c = 0; c < cols; c++) {
          const uc = (c / (cols - 1)) * 2.0 - 1.0;
          const archH = (1.0 - uc * uc * 0.82) * width * 0.26 + Math.sin(vr * Math.PI) * 0.00022;
          const cx = 0.5 * (pStart.x + pEnd.x) + fwd.x * zAlong + sideVec.x * (uc * taperW) + upVec.x * archH;
          const cy = 0.5 * (pStart.y + pEnd.y) + fwd.y * zAlong + sideVec.y * (uc * taperW) + upVec.y * archH;
          const cz = 0.5 * (pStart.z + pEnd.z) + fwd.z * zAlong + sideVec.z * (uc * taperW) + upVec.z * archH;
          positions.push(cx * sgn, cy, cz);
          uvs.push(c / (cols - 1), vr);
          skinIndices.push(boneId, 0, 0, 0);
          skinWeights.push(1, 0, 0, 0);
        }
      }
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols - 1; c++) {
          const a = baseV + r * cols + c, b = a + 1, d = a + cols, e = d + 1;
          if (isRight) indices.push(a, e, b, a, d, e);
          else indices.push(a, b, e, a, e, d);
        }
      }
    }

    for (let f = 0; f < REST_LANDMARKS.fingers.length; f++) {
      const fl = REST_LANDMARKS.fingers[f];
      const fs = fl.spec;
      const up = new THREE.Vector3(0, 1, 0);
      const fwd = new THREE.Vector3(fl.dirX, -0.02, fl.dirZ).normalize();
      const side = new THREE.Vector3().crossVectors(fwd, up).normalize();
      const pDip = new THREE.Vector3(fl.dip[0], fl.dip[1] + fs.radii[2] * 0.54, fl.dip[2]);
      const pTip = new THREE.Vector3(fl.tip[0], fl.tip[1] + fs.radii[3] * 0.44, fl.tip[2]);
      addNailPlate(
        new THREE.Vector3().lerpVectors(pDip, pTip, 0.18),
        new THREE.Vector3().lerpVectors(pDip, pTip, 0.78),
        up, side, fs.radii[3] * 0.68, fs.lengths[2] * 0.56, fs.bones[2]
      );
    }

    {
      const th = REST_LANDMARKS.thumb;
      const dorsalRef = new THREE.Vector3(-0.34, 0.90, 0.27).normalize();
      const sideAxis = new THREE.Vector3().crossVectors(dorsalRef, th.dir).normalize();
      const upAxis = new THREE.Vector3().crossVectors(th.dir, sideAxis).normalize();
      const pIp = new THREE.Vector3(th.ip[0], th.ip[1], th.ip[2]).addScaledVector(upAxis, THUMB_SPEC.radii[2] * 0.52);
      const pTp = new THREE.Vector3(th.tip[0], th.tip[1], th.tip[2]).addScaledVector(upAxis, THUMB_SPEC.radii[3] * 0.42);
      addNailPlate(
        new THREE.Vector3().lerpVectors(pIp, pTp, 0.18),
        new THREE.Vector3().lerpVectors(pIp, pTp, 0.77),
        upAxis, sideAxis.clone().negate(), THUMB_SPEC.radii[3] * 0.70, THUMB_SPEC.lengths[2] * 0.54, THUMB_SPEC.bones[2]
      );
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function createHandSkeleton(isRight) {
    const sgn = isRight ? 1 : -1;
    const bones = new Array(NUM_BONES);
    for (let i = 0; i < NUM_BONES; i++) bones[i] = new THREE.Bone();

    const restPos = new Array(NUM_BONES);
    restPos[0] = [0, 0, 0.034];
    restPos[1] = [0, 0, 0.004];

    const th = REST_LANDMARKS.thumb;
    restPos[2] = [th.cmc[0] * sgn, th.cmc[1], th.cmc[2]];
    restPos[3] = [th.mcp[0] * sgn, th.mcp[1], th.mcp[2]];
    restPos[4] = [th.ip[0] * sgn, th.ip[1], th.ip[2]];

    for (let f = 0; f < 4; f++) {
      const fl = REST_LANDMARKS.fingers[f];
      const [b0, b1, b2] = fl.spec.bones;
      restPos[b0] = [fl.mcp[0] * sgn, fl.mcp[1] - 0.0022, fl.mcp[2] + 0.0025];
      restPos[b1] = [fl.pip[0] * sgn, fl.pip[1] - 0.0008, fl.pip[2]];
      restPos[b2] = [fl.dip[0] * sgn, fl.dip[1] - 0.0005, fl.dip[2]];
    }

    const parents = [-1, 0,  1, 2, 3,  1, 5, 6,  1, 8, 9,  1, 11, 12,  1, 14, 15];
    for (let i = 0; i < NUM_BONES; i++) {
      const p = parents[i];
      if (p === -1) {
        bones[i].position.set(restPos[i][0], restPos[i][1], restPos[i][2]);
      } else {
        bones[i].position.set(
          restPos[i][0] - restPos[p][0],
          restPos[i][1] - restPos[p][1],
          restPos[i][2] - restPos[p][2]
        );
        bones[p].add(bones[i]);
      }
    }
    bones[0].updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(bones);
    return { bones, skeleton };
  }

  function makeKeratinNailTextures() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0.00, '#8d726b');
    g.addColorStop(0.18, '#a68880');
    g.addColorStop(0.76, '#9f827a');
    g.addColorStop(0.85, '#bfb1a6');
    g.addColorStop(1.00, '#b7a99e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(216, 206, 200, 0.38)';
    ctx.beginPath();
    ctx.ellipse(64, 118, 30, 15, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    const sg = ctx.createLinearGradient(0, 0, 128, 0);
    sg.addColorStop(0.00, 'rgba(42, 24, 20, 0.42)');
    sg.addColorStop(0.18, 'rgba(0,0,0,0)');
    sg.addColorStop(0.82, 'rgba(0,0,0,0)');
    sg.addColorStop(1.00, 'rgba(42, 24, 20, 0.42)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, 128, 128);
    return setTexSRGB(new THREE.CanvasTexture(c));
  }

  // --------------------------------------------------------------------------
  // 3. SEAMLESS 3D PROCEDURAL HUMAN DERMAL SHADER
  // --------------------------------------------------------------------------
  const rawCage = buildRightHandManifoldCage();
  const subHand = catmullClarkSubdivide(rawCage, 2);
  sculptSubdividedHand(subHand);

  function glslVec2(x, z) { return `vec2(${x.toFixed(5)}, ${z.toFixed(5)})`; }
  const fL = REST_LANDMARKS.fingers;
  const thL = REST_LANDMARKS.thumb;

  const isModernThree = !!THREE.SRGBColorSpace;
  const skinBaseColor = new THREE.Color(0xb89684);
  if (!(THREE.ColorManagement && THREE.ColorManagement.enabled)) {
    if (skinBaseColor.convertSRGBToLinear) skinBaseColor.convertSRGBToLinear();
    else skinBaseColor.setRGB(Math.pow(0.72, 2.2), Math.pow(0.588, 2.2), Math.pow(0.518, 2.2));
  }

  const skinMatOpts = {
    color: skinBaseColor,
    roughness: 0.58,
    metalness: 0.01,
    vertexColors: true,
    envMapIntensity: 0.10
  };
  if (!isModernThree) skinMatOpts.skinning = true;
  const skinMat = new THREE.MeshStandardMaterial(skinMatOpts);
  skinMat.extensions = { derivatives: true };

  skinMat.onBeforeCompile = function (shader) {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         attribute vec3 aRestPos;
         attribute vec3 aRestNrm;
         varying vec3 vRestPos;
         varying vec3 vRestNrm;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vRestPos = aRestPos;
         vRestNrm = aRestNrm;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vRestPos;
         varying vec3 vRestNrm;

         float skinHash3(vec3 p) {
           p = fract(p * vec3(443.8975, 397.2973, 491.1871));
           p += dot(p.zxy, p.yxz + 19.19);
           return fract(p.x * p.y * p.z);
         }
         float skinNoise3(vec3 p) {
           vec3 i = floor(p);
           vec3 f = fract(p);
           vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
           float n000 = skinHash3(i);
           float n100 = skinHash3(i + vec3(1.0, 0.0, 0.0));
           float n010 = skinHash3(i + vec3(0.0, 1.0, 0.0));
           float n110 = skinHash3(i + vec3(1.0, 1.0, 0.0));
           float n001 = skinHash3(i + vec3(0.0, 0.0, 1.0));
           float n101 = skinHash3(i + vec3(1.0, 0.0, 1.0));
           float n011 = skinHash3(i + vec3(0.0, 1.0, 1.0));
           float n111 = skinHash3(i + vec3(1.0, 1.0, 1.0));
           return mix(
             mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
             mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
             u.z
           );
         }
         float skinDermalMicro(vec3 rp, float microFade) {
           if (microFade <= 0.001) return 0.0;
           float n1 = skinNoise3(rp * 620.0);
           float n2 = skinNoise3(rp * 1180.0 + vec3(13.7, 29.1, 7.4));
           float lA = sin(rp.x * 1150.0 + rp.z * 880.0 + n1 * 2.4);
           float lB = sin(rp.x * 1150.0 - rp.z * 880.0 + rp.y * 650.0 + n2 * 2.4);
           float sulci = (1.0 - abs(lA)) * 0.45 + (1.0 - abs(lB)) * 0.45;
           return (n1 * 0.35 + n2 * 0.25 - sulci * 0.42) * microFade;
         }
         float segDist2(vec2 p, vec2 a, vec2 b) {
           vec2 v = b - a, w = p - a;
           float t = clamp(dot(w, v) / max(1e-8, dot(v, v)), 0.0, 1.0);
           vec2 d = p - (a + v * t);
           return dot(d, d);
         }
         float knuckleEllipticalFolds(vec2 p, vec2 c, vec2 radii, float freq, float foldFade) {
           vec2 d = (p - c) / radii;
           float r2 = dot(d, d);
           if (r2 > 2.4) return 0.0;
           float env = exp(-0.95 * r2) * foldFade;
           float arcZ = (p.y - c.y) + 8.5 * (p.x - c.x) * (p.x - c.x);
           float w1 = sin(arcZ * freq + sin(p.x * 460.0) * 0.55);
           float w2 = sin(sqrt(max(1e-6, d.x * d.x * 0.32 + d.y * d.y)) * (freq * 0.0095));
           float fold = pow(clamp(-(0.70 * w1 + 0.30 * w2), 0.0, 1.0), 2.0);
           return fold * env;
         }

         void evalAnatomicalSkin(vec3 rp, vec3 rn, out float hOut, out vec3 tintMul, out float roughDelta) {
           vec2 xz = rp.xz;
           float dorsal = smoothstep(-0.10, 0.36, rn.y);
           float palmar = smoothstep(-0.10, 0.36, -rn.y);

           float fw = length(fwidth(rp));
           float microFade = 1.0 - smoothstep(0.00035, 0.00125, fw);
           float foldFade  = 1.0 - smoothstep(0.00090, 0.00260, fw);

           float micro = skinDermalMicro(rp, microFade);
           float mottle = (skinNoise3(rp * 85.0) - 0.5) * 0.085 + (skinNoise3(rp * 230.0) - 0.5) * 0.045;

           float h = micro * 0.000095;
           vec3 col = vec3(1.0 + mottle, 1.0 + mottle * 0.78, 1.0 + mottle * 0.68);
           col = mix(col, col * vec3(1.06, 0.97, 0.95), palmar);
           float rDelta = -micro * 0.09;

           float wristEnv = exp(-pow((rp.z - 0.006) / 0.011, 2.0)) * foldFade;
           if (wristEnv > 0.01) {
             float wf = pow(clamp(-sin((rp.z - 0.006) * 1280.0 + sin(rp.x * 190.0) * 0.8), 0.0, 1.0), 2.2) * wristEnv;
             float ampW = mix(0.16, 0.92, palmar);
             h -= wf * 0.00022 * ampW;
             col *= (1.0 - wf * 0.14 * ampW);
             rDelta += wf * 0.16 * ampW;
           }

           if (dorsal > 0.01) {
             float kFold = 0.0;
             float kFlush = 0.0;
             float kBoneCrown = 0.0;

             vec2 mcp0 = ${glslVec2(fL[0].mcp[0], fL[0].mcp[2] + 0.002)};
             vec2 mcp1 = ${glslVec2(fL[1].mcp[0], fL[1].mcp[2] + 0.002)};
             vec2 mcp2 = ${glslVec2(fL[2].mcp[0], fL[2].mcp[2] + 0.002)};
             vec2 mcp3 = ${glslVec2(fL[3].mcp[0], fL[3].mcp[2] + 0.002)};
             kFold += knuckleEllipticalFolds(xz, mcp0, vec2(0.0085, 0.0090), 1550.0, foldFade) * 0.85;
             kFold += knuckleEllipticalFolds(xz, mcp1, vec2(0.0088, 0.0092), 1550.0, foldFade) * 0.85;
             kFold += knuckleEllipticalFolds(xz, mcp2, vec2(0.0084, 0.0090), 1550.0, foldFade) * 0.85;
             kFold += knuckleEllipticalFolds(xz, mcp3, vec2(0.0078, 0.0084), 1550.0, foldFade) * 0.85;

             kBoneCrown += exp(-dot((xz - mcp0)/0.0068, (xz - mcp0)/0.0068))
                         + exp(-dot((xz - mcp1)/0.0072, (xz - mcp1)/0.0072))
                         + exp(-dot((xz - mcp2)/0.0066, (xz - mcp2)/0.0066))
                         + exp(-dot((xz - mcp3)/0.0060, (xz - mcp3)/0.0060));

             vec2 pip0 = ${glslVec2(fL[0].pip[0], fL[0].pip[2])};
             vec2 pip1 = ${glslVec2(fL[1].pip[0], fL[1].pip[2])};
             vec2 pip2 = ${glslVec2(fL[2].pip[0], fL[2].pip[2])};
             vec2 pip3 = ${glslVec2(fL[3].pip[0], fL[3].pip[2])};
             kFold += knuckleEllipticalFolds(xz, pip0, vec2(0.0072, 0.0074), 1850.0, foldFade) * 1.10;
             kFold += knuckleEllipticalFolds(xz, pip1, vec2(0.0076, 0.0076), 1850.0, foldFade) * 1.10;
             kFold += knuckleEllipticalFolds(xz, pip2, vec2(0.0070, 0.0072), 1850.0, foldFade) * 1.10;
             kFold += knuckleEllipticalFolds(xz, pip3, vec2(0.0062, 0.0065), 1850.0, foldFade) * 1.10;

             kFlush += exp(-dot((xz - pip0)/0.0095, (xz - pip0)/0.0095))
                     + exp(-dot((xz - pip1)/0.0098, (xz - pip1)/0.0098))
                     + exp(-dot((xz - pip2)/0.0092, (xz - pip2)/0.0092))
                     + exp(-dot((xz - pip3)/0.0084, (xz - pip3)/0.0084));

             vec2 dip0 = ${glslVec2(fL[0].dip[0], fL[0].dip[2])};
             vec2 dip1 = ${glslVec2(fL[1].dip[0], fL[1].dip[2])};
             vec2 dip2 = ${glslVec2(fL[2].dip[0], fL[2].dip[2])};
             vec2 dip3 = ${glslVec2(fL[3].dip[0], fL[3].dip[2])};
             kFold += knuckleEllipticalFolds(xz, dip0, vec2(0.0058, 0.0052), 2050.0, foldFade) * 0.85;
             kFold += knuckleEllipticalFolds(xz, dip1, vec2(0.0060, 0.0054), 2050.0, foldFade) * 0.85;
             kFold += knuckleEllipticalFolds(xz, dip2, vec2(0.0056, 0.0052), 2050.0, foldFade) * 0.85;
             kFold += knuckleEllipticalFolds(xz, dip3, vec2(0.0050, 0.0048), 2050.0, foldFade) * 0.85;

             vec2 tDir = normalize(vec2(${thL.dir.x.toFixed(5)}, ${thL.dir.z.toFixed(5)}));
             vec2 tPerp = vec2(-tDir.y, tDir.x);
             vec2 tmcpC = ${glslVec2(thL.mcp[0], thL.mcp[2])};
             vec2 tipC  = ${glslVec2(thL.ip[0],  thL.ip[2])};
             vec2 dtM = vec2(dot(xz - tmcpC, tPerp), dot(xz - tmcpC, tDir));
             vec2 dtI = vec2(dot(xz - tipC,  tPerp), dot(xz - tipC,  tDir));
             kFold += knuckleEllipticalFolds(dtM, vec2(0.0), vec2(0.0092, 0.0080), 1750.0, foldFade) * 0.95;
             kFold += knuckleEllipticalFolds(dtI, vec2(0.0), vec2(0.0082, 0.0074), 1950.0, foldFade) * 1.15;
             kFlush += exp(-dot(dtI / 0.010, dtI / 0.010));

             float hkEnv = exp(-pow((xz.x - (-0.035)) / 0.012, 2.0) - pow((xz.y - (-0.055)) / 0.016, 2.0)) * foldFade;
             if (hkEnv > 0.01) {
               float hkCoord = (xz.x * 0.76 - xz.y * 0.65);
               float hkFold = pow(clamp(-sin(hkCoord * 1350.0 + sin(xz.y * 260.0) * 0.6), 0.0, 1.0), 2.1) * hkEnv;
               kFold += hkFold * 0.80;
             }

             kFold = clamp(kFold, 0.0, 1.3) * dorsal;
             h -= kFold * 0.00026;
             col *= mix(vec3(1.0), vec3(0.76, 0.67, 0.65), clamp(kFold * 0.85, 0.0, 1.0));
             rDelta += kFold * 0.20;

             float crown = clamp(kBoneCrown, 0.0, 1.0) * dorsal;
             col = mix(col, col * vec3(1.07, 1.05, 1.02), crown * 0.55);
             rDelta -= crown * 0.14;

             float fls = clamp(kFlush, 0.0, 1.0) * dorsal;
             col *= vec3(1.0 + fls * 0.11, 1.0 - fls * 0.055, 1.0 - fls * 0.050);

             float vd1 = segDist2(xz, vec2(-0.011, 0.018), vec2(-0.019, -0.056));
             float vd2 = segDist2(xz, vec2( 0.009, 0.022), vec2( 0.001, -0.058));
             float vd3 = segDist2(xz, vec2( 0.009, 0.015), vec2( 0.017, -0.052));
             float vTint = clamp(exp(-vd1 / 0.000010) + exp(-vd2 / 0.000011) + exp(-vd3 / 0.000009), 0.0, 1.0) * dorsal;
             col *= vec3(1.0 - vTint * 0.11, 1.0 - vTint * 0.035, 1.0 + vTint * 0.045);
           }

           if (palmar > 0.01) {
             float fRidge = sin((xz.x * 1850.0 + sin(xz.y * 320.0) * 2.4) + xz.y * 1250.0) * microFade;
             h += fRidge * 0.000045 * palmar;

             float dLife  = segDist2(xz, vec2(-0.027, -0.066), vec2(-0.005, -0.013));
             float dHead  = segDist2(xz, vec2(-0.028, -0.066), vec2( 0.023, -0.047));
             float dHeart = segDist2(xz, vec2( 0.034, -0.068), vec2(-0.014, -0.073));
             float mLine = clamp(exp(-dLife / 0.0000025) + exp(-dHead / 0.0000022) + exp(-dHeart / 0.0000025), 0.0, 1.0) * palmar * foldFade;

             float pJoint = 0.0;
             pJoint += exp(-pow((xz.y - (-0.086)) / 0.0024, 2.0)) * step(-0.038, xz.x) * step(xz.x, 0.035);
             pJoint += exp(-dot((xz - ${glslVec2(fL[0].pip[0], fL[0].pip[2])}) / vec2(0.008, 0.0024), (xz - ${glslVec2(fL[0].pip[0], fL[0].pip[2])}) / vec2(0.008, 0.0024)));
             pJoint += exp(-dot((xz - ${glslVec2(fL[1].pip[0], fL[1].pip[2])}) / vec2(0.008, 0.0024), (xz - ${glslVec2(fL[1].pip[0], fL[1].pip[2])}) / vec2(0.008, 0.0024)));
             pJoint += exp(-dot((xz - ${glslVec2(fL[2].pip[0], fL[2].pip[2])}) / vec2(0.008, 0.0024), (xz - ${glslVec2(fL[2].pip[0], fL[2].pip[2])}) / vec2(0.008, 0.0024)));
             pJoint += exp(-dot((xz - ${glslVec2(fL[3].pip[0], fL[3].pip[2])}) / vec2(0.007, 0.0022), (xz - ${glslVec2(fL[3].pip[0], fL[3].pip[2])}) / vec2(0.007, 0.0022)));
             pJoint += exp(-dot((xz - ${glslVec2(fL[0].dip[0], fL[0].dip[2])}) / vec2(0.007, 0.0020), (xz - ${glslVec2(fL[0].dip[0], fL[0].dip[2])}) / vec2(0.007, 0.0020)));
             pJoint += exp(-dot((xz - ${glslVec2(fL[1].dip[0], fL[1].dip[2])}) / vec2(0.007, 0.0020), (xz - ${glslVec2(fL[1].dip[0], fL[1].dip[2])}) / vec2(0.007, 0.0020)));
             pJoint += exp(-dot((xz - ${glslVec2(fL[2].dip[0], fL[2].dip[2])}) / vec2(0.007, 0.0020), (xz - ${glslVec2(fL[2].dip[0], fL[2].dip[2])}) / vec2(0.007, 0.0020)));
             pJoint += exp(-dot((xz - ${glslVec2(fL[3].dip[0], fL[3].dip[2])}) / vec2(0.006, 0.0020), (xz - ${glslVec2(fL[3].dip[0], fL[3].dip[2])}) / vec2(0.006, 0.0020)));

             float totP = clamp(mLine + clamp(pJoint, 0.0, 1.0) * palmar * foldFade * 0.90, 0.0, 1.25);
             h -= totP * 0.00034;
             col *= mix(vec3(1.0), vec3(0.68, 0.58, 0.56), clamp(totP, 0.0, 1.0));
             rDelta += totP * 0.24;
           }

           hOut = h;
           tintMul = col;
           roughDelta = rDelta;
         }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float _skinH;
         vec3 _skinTint;
         float _skinRoughDelta;
         evalAnatomicalSkin(vRestPos, normalize(vRestNrm), _skinH, _skinTint, _skinRoughDelta);
         diffuseColor.rgb *= _skinTint;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor = clamp(roughnessFactor + _skinRoughDelta, 0.36, 0.92);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         vec3 dPdx = dFdx( -vViewPosition );
         vec3 dPdy = dFdy( -vViewPosition );
         vec3 _skR1 = cross( dPdy, normal );
         vec3 _skR2 = cross( normal, dPdx );
         float fDet = dot( dPdx, _skR1 );
         float dHdx = dFdx( _skinH );
         float dHdy = dFdy( _skinH );
         vec3 surfGrad = sign( fDet ) * ( dHdx * _skR1 + dHdy * _skR2 );
         float maxG = abs( fDet ) * 0.52;
         float gLen = length( surfGrad );
         if ( gLen > maxG && gLen > 1e-8 ) surfGrad *= ( maxG / gLen );
         normal = normalize( abs( fDet ) * normal - surfGrad * 1.15 );`
      )
      .replace(
        'RE_Direct( directLight, geometry, material, reflectedLight );',
        `RE_Direct( directLight, geometry, material, reflectedLight );
         float sssDot = dot( geometry.normal, directLight.direction );
         float sssWrap = smoothstep( -0.45, 0.22, sssDot ) * ( 1.0 - smoothstep( 0.04, 0.55, sssDot ) );
         reflectedLight.directDiffuse += directLight.color * material.diffuseColor * vec3( 0.30, 0.068, 0.042 ) * sssWrap;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
         reflectedLight.indirectDiffuse += material.diffuseColor * vec3( 0.065, 0.016, 0.011 );`
      );
  };

  const nailMatOpts = {
    map: makeKeratinNailTextures(),
    roughness: 0.24,
    metalness: 0.03,
    envMapIntensity: 0.22
  };
  if (!isModernThree) nailMatOpts.skinning = true;
  const nailMat = new THREE.MeshStandardMaterial(nailMatOpts);

  function createRiggedHandInstance(isRight, sleeveMat, cuffMat, buildLoftedTubeGeometry) {
    const sgn = isRight ? 1 : -1;
    const armRoot = new THREE.Group();
    const handPivot = new THREE.Group();
    armRoot.add(handPivot);

    const handGeo = buildHandBufferGeometry(subHand, isRight);
    const nailGeo = buildSkinnedFingernailsGeometry(isRight);
    const { bones, skeleton } = createHandSkeleton(isRight);

    handPivot.add(bones[0]);

    const handMesh = new THREE.SkinnedMesh(handGeo, skinMat);
    handMesh.castShadow = true;
    handMesh.receiveShadow = true;
    handMesh.frustumCulled = false;
    handMesh.bind(skeleton);
    handPivot.add(handMesh);

    const nailMesh = new THREE.SkinnedMesh(nailGeo, nailMat);
    nailMesh.castShadow = true;
    nailMesh.receiveShadow = true;
    nailMesh.frustumCulled = false;
    nailMesh.bind(skeleton);
    handPivot.add(nailMesh);

    const sleeveRings = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const z = 0.040 + t * 0.32;
      const wrinkle = Math.sin(t * Math.PI * 6.0) * 0.0022;
      sleeveRings.push({
        x: sgn * t * 0.016, y: -t * t * 0.020, z: z,
        rx: 0.0375 + t * 0.015 + wrinkle,
        ry: 0.0305 + t * 0.014 - wrinkle * 0.6,
        foldAmp: 0.0015, foldFreq: 6
      });
    }
    const sleeveMesh = new THREE.Mesh(buildLoftedTubeGeometry(sleeveRings, 20, false, true), sleeveMat);
    sleeveMesh.castShadow = true;
    sleeveMesh.receiveShadow = true;

    const cuffGeo = buildLoftedTubeGeometry([
      { z: 0.024, rx: 0.0305, ry: 0.0222, foldAmp: 0.0006, foldFreq: 16 },
      { z: 0.036, rx: 0.0345, ry: 0.0258, foldAmp: 0.0008, foldFreq: 16 },
      { z: 0.050, rx: 0.0360, ry: 0.0272, foldAmp: 0.0006, foldFreq: 16 }
    ], 22, false, false);
    const cuffMesh = new THREE.Mesh(cuffGeo, cuffMat);
    cuffMesh.castShadow = true;
    cuffMesh.receiveShadow = true;
    handPivot.add(sleeveMesh, cuffMesh);

    const thDir = new THREE.Vector3(THUMB_SPEC.dir[0] * sgn, THUMB_SPEC.dir[1], THUMB_SPEC.dir[2]).normalize();
    const dorsalRef = new THREE.Vector3(-0.34 * sgn, 0.90, 0.27).normalize();
    const thumbFlexAxis = new THREE.Vector3().crossVectors(dorsalRef, thDir).normalize();
    if (!isRight) thumbFlexAxis.negate();
    const thumbOppAxis = new THREE.Vector3(0.14 * sgn, 0.94, -0.30).normalize();

    // Enforce acute-angle physiological wrist curvature (ZERO sharp wrist kinks!)
    function setWristCurve(flexPitch, ulnarYaw, pronateRoll) {
      bones[1].rotation.order = 'YXZ';
      bones[1].rotation.set(
        clamp(flexPitch || 0, -0.34, 0.34),
        clamp((ulnarYaw || 0) * sgn, -0.26, 0.26),
        clamp((pronateRoll || 0) * sgn, -0.38, 0.38)
      );
    }

    function setFingerCurl(fIdx, mcpFlex, pipFlex, dipFlex, splayYaw, rollZ) {
      const [b0, b1, b2] = FINGER_SPECS[fIdx].bones;
      bones[b0].rotation.order = 'YXZ';
      bones[b0].rotation.set(-clamp(mcpFlex, -0.25, 1.62), (splayYaw || 0) * sgn, (rollZ || 0) * sgn);
      bones[b1].rotation.set(-clamp(pipFlex, -0.10, 1.78), 0, 0);
      bones[b2].rotation.set(-clamp(dipFlex, -0.10, 1.32), 0, 0);
    }

    function setThumbPose(cmcOpp, cmcFlex, mcpFlex, ipFlex, cmcRoll) {
      const qOpp = new THREE.Quaternion().setFromAxisAngle(thumbOppAxis, cmcOpp * sgn);
      const qFlx = new THREE.Quaternion().setFromAxisAngle(thumbFlexAxis, cmcFlex);
      const qRol = new THREE.Quaternion().setFromAxisAngle(thDir, (cmcRoll || 0) * sgn);
      bones[2].quaternion.copy(qOpp).multiply(qFlx).multiply(qRol);
      bones[3].quaternion.setFromAxisAngle(thumbFlexAxis, mcpFlex);
      bones[4].quaternion.setFromAxisAngle(thumbFlexAxis, ipFlex);
    }

    const _vCmc = new THREE.Vector3(THUMB_SPEC.cmc[0] * sgn, THUMB_SPEC.cmc[1], THUMB_SPEC.cmc[2]);
    function aimThumbChain(mcpTargetR, ipTargetR, tipTargetR, pronateRoll) {
      const pM = new THREE.Vector3(mcpTargetR[0] * sgn, mcpTargetR[1], mcpTargetR[2]);
      const pI = new THREE.Vector3(ipTargetR[0]  * sgn, ipTargetR[1],  ipTargetR[2]);
      const pT = new THREE.Vector3(tipTargetR[0] * sgn, tipTargetR[1], tipTargetR[2]);

      const d1 = new THREE.Vector3().subVectors(pM, _vCmc).normalize();
      const q1 = new THREE.Quaternion().setFromUnitVectors(thDir, d1);
      if (pronateRoll) {
        const qR = new THREE.Quaternion().setFromAxisAngle(d1, pronateRoll * sgn);
        q1.premultiply(qR);
      }
      bones[2].quaternion.copy(q1);

      const d2World = new THREE.Vector3().subVectors(pI, pM).normalize();
      const q1Inv = q1.clone().invert();
      const d2Local = d2World.clone().applyQuaternion(q1Inv);
      const q2 = new THREE.Quaternion().setFromUnitVectors(thDir, d2Local);
      bones[3].quaternion.copy(q2);

      const d3World = new THREE.Vector3().subVectors(pT, pI).normalize();
      const q12Inv = q1.clone().multiply(q2).invert();
      const d3Local = d3World.clone().applyQuaternion(q12Inv);
      const q3 = new THREE.Quaternion().setFromUnitVectors(thDir, d3Local);
      bones[4].quaternion.copy(q3);
    }

    return {
      armRoot, handPivot, bones, skeleton, handMesh, nailMesh,
      setWristCurve, setFingerCurl, setThumbPose, aimThumbChain
    };
  }

  return { skinMat, nailMat, createRiggedHandInstance, setTexSRGB };
}

// ============================================================================
// DUAL-HAND FPV RIG:
// - Right Hand: 1990s Yellow Hero Ballpoint Pen (with steady True-Door core glow)
// - Left Hand:  1990s Chrome & Postal-Green Painted-Iron Cylindrical Flashlight
//               + Held Corroded Brass Key Prop + Full Act-5 Action Animator
// ============================================================================
function createDualHandFpvRig(THREE, renderer, maxAniso, pbrLib) {
  'use strict';

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function clamp01(x) { return x < 0 ? 0 : (x > 1 ? 1 : x); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  const pbr = pbrLib || {};
  const fpvSys = createAnatomicalFpvSystem(THREE, renderer, maxAniso, pbr);
  const { skinMat, nailMat, setTexSRGB } = fpvSys;

  function buildLoftedTubeGeometry(rings, radialSegs, capStart, capEnd) {
    const segs = radialSegs || 20;
    const positions = [], uvs = [], indices = [];
    const ringCount = rings.length;
    for (let r = 0; r < ringCount; r++) {
      const rg = rings[r];
      const vCoord = r / Math.max(1, ringCount - 1);
      const cx = rg.x || 0, cy = rg.y || 0, cz = rg.z || 0;
      const foldAmp = rg.foldAmp || 0, foldFreq = rg.foldFreq || 5;
      for (let s = 0; s <= segs; s++) {
        const uCoord = s / segs, theta = uCoord * Math.PI * 2;
        const fold = foldAmp ? (Math.sin(theta * foldFreq + r * 0.9) * foldAmp) : 0;
        positions.push(cx + Math.cos(theta) * (rg.rx + fold), cy + Math.sin(theta) * (rg.ry + fold), cz);
        uvs.push(uCoord, vCoord);
      }
    }
    const stride = segs + 1;
    for (let r = 0; r < ringCount - 1; r++) {
      for (let s = 0; s < segs; s++) {
        const a = r * stride + s, b = a + 1, c = (r + 1) * stride + s, d = c + 1;
        indices.push(a, b, d, a, d, c);
      }
    }
    if (capStart) {
      const r0 = rings[0], cIdx = positions.length / 3;
      positions.push(r0.x || 0, r0.y || 0, (r0.z || 0) + (r0.capOffset || 0));
      uvs.push(0.5, 0.0);
      for (let s = 0; s < segs; s++) indices.push(cIdx, s + 1, s);
    }
    if (capEnd) {
      const rl = rings[ringCount - 1], base = (ringCount - 1) * stride, cIdx = positions.length / 3;
      positions.push(rl.x || 0, rl.y || 0, (rl.z || 0) + (rl.capOffset || 0));
      uvs.push(0.5, 1.0);
      for (let s = 0; s < segs; s++) indices.push(cIdx, base + s, base + s + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function makeCoatFabricTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#14191f';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = (y % 4 === 0) ? 'rgba(255,255,255,0.038)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y, 256, 1);
    }
    for (let x = 0; x < 256; x += 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.024)';
      ctx.fillRect(x, 0, 1, 256);
    }
    ctx.strokeStyle = 'rgba(6, 8, 11, 0.58)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(64, 0); ctx.lineTo(64, 256); ctx.stroke();
    const map = setTexSRGB(new THREE.CanvasTexture(c));
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(3, 5);
    return map;
  }

  const coatTex = makeCoatFabricTexture();
  const sleeveMat = new THREE.MeshStandardMaterial({
    map: pbr.denimDiff || coatTex,
    normalMap: pbr.denimNor || null,
    roughnessMap: pbr.denimRough || null,
    color: pbr.denimDiff ? 0x3b444e : 0xffffff,
    roughness: 0.88,
    metalness: 0.03,
    envMapIntensity: 0.08
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    map: coatTex, color: 0x0d1015, roughness: 0.94, envMapIntensity: 0.06
  });

  const fpvRoot = new THREE.Group();

  // --------------------------------------------------------------------------
  // A. RIGHT HAND + 1990s OLD YELLOW HERO BALLPOINT PEN
  // --------------------------------------------------------------------------
  const rightRig = fpvSys.createRiggedHandInstance(true, sleeveMat, cuffMat, buildLoftedTubeGeometry);
  const rightArmGroup = rightRig.armRoot;
  const rWrist = rightRig.handPivot;
  fpvRoot.add(rightArmGroup);

  const R_BASE_POS = { x: 0.148, y: -0.118, z: -0.302 };
  const R_BASE_ROT = { x: 0.30, y: 0.58, z: -0.96 };
  rightArmGroup.position.set(R_BASE_POS.x, R_BASE_POS.y, R_BASE_POS.z);
  rWrist.rotation.order = 'YXZ';
  rWrist.rotation.set(R_BASE_ROT.x, R_BASE_ROT.y, R_BASE_ROT.z);

  const R_BRANCH_CURLS = [
    [1.30, 1.56, 1.05, -0.02,  0.03],
    [1.38, 1.62, 1.10,  0.01,  0.01],
    [1.44, 1.66, 1.14,  0.05, -0.02],
    [1.50, 1.68, 1.16,  0.09, -0.05]
  ];
  // Stacked-hand gentle arched palm pose (player's palm stacked gently over the back of Original Host's hand!)
  const R_STACKED_CURLS = [
    [0.24, 0.34, 0.18, -0.04,  0.01],
    [0.22, 0.30, 0.16,  0.00,  0.00],
    [0.26, 0.34, 0.18,  0.04, -0.01],
    [0.32, 0.38, 0.22,  0.08, -0.02]
  ];

  function applyRightHandPose(extraTight, stackedBlend) {
    const t = extraTight || 0.0;
    const sb = clamp01(stackedBlend || 0.0);
    for (let f = 0; f < 4; f++) {
      const c = R_BRANCH_CURLS[f];
      const s = R_STACKED_CURLS[f];
      rightRig.setFingerCurl(
        f,
        lerp(c[0] + t * 0.42, s[0] + t * 0.12, sb),
        lerp(c[1] + t * 0.60, s[1] + t * 0.15, sb),
        lerp(c[2] + t * 0.36, s[2] + t * 0.10, sb),
        lerp(c[3], s[3], sb),
        lerp(c[4], s[4], sb)
      );
    }
    const lerp3 = (a, b) => [lerp(a[0], b[0], sb), lerp(a[1], b[1], sb), lerp(a[2], b[2], sb)];
    rightRig.aimThumbChain(
      lerp3([-0.0395, -0.0225, -0.0510], [-0.0460, -0.0190, -0.0480]),
      lerp3([-0.0335, -0.0345 - t * 0.002, -0.0775], [-0.0520, -0.0290, -0.0740]),
      lerp3([-0.0125 + t * 0.002, -0.0375 - t * 0.0015, -0.0855], [-0.0440, -0.0340, -0.0950]),
      lerp(0.55, 0.22, sb)
    );
  }
  applyRightHandPose(0.0, 0.0);

  function makeVintagePenBarrelTextures() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    const bg = ctx.createLinearGradient(0, 0, 512, 0);
    bg.addColorStop(0.00, '#9e8852');
    bg.addColorStop(0.18, '#cfb779');
    bg.addColorStop(0.38, '#dec687');
    bg.addColorStop(0.50, '#b59d63');
    bg.addColorStop(0.70, '#d7be80');
    bg.addColorStop(0.88, '#a68f57');
    bg.addColorStop(1.00, '#967f4b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 512);

    for (let f = 0; f < 6; f++) {
      const fx = Math.round((f / 6) * 512);
      ctx.fillStyle = (f % 2 === 0) ? 'rgba(255, 248, 222, 0.22)' : 'rgba(58, 46, 24, 0.18)';
      ctx.fillRect(fx, 0, 5, 512);
    }

    const inkCore = ctx.createLinearGradient(0, 512, 0, 0);
    inkCore.addColorStop(0.00, 'rgba(18, 26, 52, 0.10)');
    inkCore.addColorStop(0.28, 'rgba(16, 26, 60, 0.30)');
    inkCore.addColorStop(0.95, 'rgba(12, 20, 50, 0.36)');
    inkCore.addColorStop(1.00, 'rgba(12, 20, 50, 0.16)');
    ctx.fillStyle = inkCore;
    ctx.fillRect(0, 0, 512, 512);

    ctx.save();
    ctx.translate(182, 275);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(128, 86, 24, 0.82)';
    ctx.font = 'bold 20px "Noto Serif CJK SC", monospace';
    ctx.fillText('HERO · 英雄  0.5mm   98-17', -120, 0);
    ctx.restore();

    const b = document.createElement('canvas');
    b.width = 256; b.height = 256;
    const bctx = b.getContext('2d');
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 360; i++) {
      const sx = Math.random() * 512, sy = Math.random() * 512;
      ctx.strokeStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.10)' : 'rgba(48,42,28,0.14)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 18, sy + (Math.random() - 0.5) * 34);
      ctx.stroke();
      bctx.strokeStyle = 'rgba(105,105,105,0.35)';
      bctx.beginPath();
      bctx.moveTo(sx * 0.5, sy * 0.5);
      bctx.lineTo(sx * 0.5 + 4, sy * 0.5 + 9);
      bctx.stroke();
    }
    const map = setTexSRGB(new THREE.CanvasTexture(c));
    const bump = new THREE.CanvasTexture(b);
    if (maxAniso) bump.anisotropy = maxAniso;
    return { map, bump };
  }

  function makePenRubberGripTextures() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const b = document.createElement('canvas');
    b.width = 256; b.height = 256;
    const bctx = b.getContext('2d');
    ctx.fillStyle = '#182636';
    ctx.fillRect(0, 0, 256, 256);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, 256, 256);
    for (let y = 18; y <= 238; y += 20) {
      ctx.fillStyle = 'rgba(6, 10, 16, 0.68)';
      ctx.fillRect(0, y, 256, 5);
      ctx.fillStyle = 'rgba(56, 82, 110, 0.22)';
      ctx.fillRect(0, y + 5, 256, 2);
      bctx.fillStyle = '#282828';
      bctx.fillRect(0, y, 256, 5);
      bctx.fillStyle = '#b6b6b6';
      bctx.fillRect(0, y + 6, 256, 8);
    }
    const map = setTexSRGB(new THREE.CanvasTexture(c));
    const bump = new THREE.CanvasTexture(b);
    if (maxAniso) bump.anisotropy = maxAniso;
    return { map, bump };
  }

  const penBarrelTex = makeVintagePenBarrelTextures();
  const penGripTex = makePenRubberGripTextures();

  const penBarrelMat = new THREE.MeshStandardMaterial({
    map: penBarrelTex.map,
    bumpMap: penBarrelTex.bump,
    bumpScale: 0.00035,
    color: 0xf2dfa8,
    emissive: new THREE.Color(0xd99b38),
    emissiveIntensity: 0.04,
    roughness: 0.34,
    metalness: 0.02,
    envMapIntensity: 0.20
  });
  const penGripMat = new THREE.MeshStandardMaterial({
    map: penGripTex.map,
    bumpMap: penGripTex.bump,
    bumpScale: 0.0009,
    roughness: 0.80,
    metalness: 0.03,
    envMapIntensity: 0.06
  });
  const penBrassMat = new THREE.MeshStandardMaterial({
    roughnessMap: pbr.rust04Rough || null,
    normalMap: pbr.rust04Nor || null,
    normalScale: new THREE.Vector2(0.25, 0.25),
    color: 0xdcc07c,
    emissive: new THREE.Color(0xe6a640),
    emissiveIntensity: 0.03,
    roughness: 0.30,
    metalness: 0.72,
    envMapIntensity: 0.28
  });
  const penChromeMat = new THREE.MeshStandardMaterial({
    color: 0xd0dae0, roughness: 0.24, metalness: 0.78, envMapIntensity: 0.28
  });
  const inkBeadMat = new THREE.MeshStandardMaterial({
    color: 0x050812, roughness: 0.06, metalness: 0.38, envMapIntensity: 0.22
  });

  const penGroup = new THREE.Group();
  const penBottomExit = new THREE.Vector3( 0.045, -0.027, -0.056);
  const penTopNibPos  = new THREE.Vector3(-0.104, -0.021, -0.083);
  const penAxisDir = new THREE.Vector3().subVectors(penTopNibPos, penBottomExit).normalize();
  const alignQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), penAxisDir);
  const rollQuat  = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.95);
  const penBaseQuat = alignQuat.multiply(rollQuat);
  const penBasePos = penTopNibPos.clone().addScaledVector(penAxisDir, -0.100);
  penGroup.quaternion.copy(penBaseQuat);
  penGroup.position.copy(penBasePos);
  const PEN_BASE_Z_ROT = penGroup.rotation.z;
  rWrist.add(penGroup);

  const barrelGeo = new THREE.CylinderGeometry(0.0044, 0.0041, 0.148, 24, 1, false);
  const bpPos = barrelGeo.attributes.position;
  for (let i = 0; i < bpPos.count; i++) {
    const vx = bpPos.getX(i), vz = bpPos.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.0001) {
      const hexMod = 1.0 - 0.045 * Math.cos(Math.atan2(vz, vx) * 6.0);
      bpPos.setX(i, vx * hexMod);
      bpPos.setZ(i, vz * hexMod);
    }
  }
  barrelGeo.computeVertexNormals();
  const barrel = new THREE.Mesh(barrelGeo, penBarrelMat);

  const gripPts = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const gy = 0.012 + t * 0.044;
    const waist = 0.0049 - Math.sin(t * Math.PI) * 0.00028 + (t > 0.88 ? -0.0004 : 0);
    gripPts.push(new THREE.Vector2(waist, gy));
  }
  const grip = new THREE.Mesh(new THREE.LatheGeometry(gripPts, 24), penGripMat);

  const tipPts = [
    new THREE.Vector2(0.0043, 0.073),
    new THREE.Vector2(0.0043, 0.077),
    new THREE.Vector2(0.0036, 0.078),
    new THREE.Vector2(0.0034, 0.081),
    new THREE.Vector2(0.0014, 0.095),
    new THREE.Vector2(0.0008, 0.0985),
    new THREE.Vector2(0.0004, 0.100)
  ];
  const brassTip = new THREE.Mesh(new THREE.LatheGeometry(tipPts, 20), penBrassMat);
  const trimRing = new THREE.Mesh(new THREE.CylinderGeometry(0.00455, 0.00455, 0.0035, 20), penChromeMat);
  trimRing.position.y = 0.011;
  const rearCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0043, 0.0044, 0.008, 20), penChromeMat);
  rearCollar.position.y = -0.075;
  const plunger = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0030, 0.013, 16), penChromeMat);
  plunger.position.y = -0.084;

  const clipCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.073, 0.0042),
    new THREE.Vector3(0, -0.071, 0.0064),
    new THREE.Vector3(0, -0.048, 0.0061),
    new THREE.Vector3(0, -0.029, 0.0051)
  ]);
  const metalClip = new THREE.Mesh(new THREE.TubeGeometry(clipCurve, 12, 0.00085, 8, false), penChromeMat);
  metalClip.scale.set(1.55, 1.0, 0.72);
  const clipBall = new THREE.Mesh(new THREE.SphereGeometry(0.0014, 10, 10), penChromeMat);
  clipBall.position.set(0, -0.029, 0.0049);

  const inkBead = new THREE.Mesh(new THREE.SphereGeometry(0.00095, 12, 12), inkBeadMat);
  inkBead.position.y = 0.1004;
  inkBead.scale.setScalar(0.35);

  penGroup.add(barrel, grip, trimRing, brassTip, rearCollar, plunger, metalClip, clipBall, inkBead);
  penGroup.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // --------------------------------------------------------------------------
  // B. LEFT HAND + DETAILED 3D 1990s VINTAGE CHROME / PAINTED-IRON FLASHLIGHT
  // --------------------------------------------------------------------------
  const leftRig = fpvSys.createRiggedHandInstance(false, sleeveMat, cuffMat, buildLoftedTubeGeometry);
  const leftArmGroup = leftRig.armRoot;
  const lWrist = leftRig.handPivot;
  fpvRoot.add(leftArmGroup);

  // Positioned naturally in lower-left FPV view, gripping the 3D vintage iron flashlight aimed forward!
  const L_BASE_POS = { x: -0.172, y: -0.146, z: -0.312 };
  const L_BASE_ROT = { x: 0.22, y: -0.34, z: 0.88 };
  leftArmGroup.position.set(L_BASE_POS.x, L_BASE_POS.y, L_BASE_POS.z);
  lWrist.rotation.order = 'YXZ';
  lWrist.rotation.set(L_BASE_ROT.x, L_BASE_ROT.y, L_BASE_ROT.z);

  // Build 3D 1990s Vintage Painted-Iron & Chrome Cylindrical Flashlight (`虎头牌老式铁皮手电筒`)
  const torchGroup = new THREE.Group();
  const torchBodyMat = new THREE.MeshStandardMaterial({
    map: pbr.greenMetalDiff || null,
    normalMap: pbr.greenMetalNor || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: pbr.greenMetalRough || null,
    color: pbr.greenMetalDiff ? 0xc8d4c8 : 0x3b5848,
    roughness: 0.56,
    metalness: 0.68,
    envMapIntensity: 0.45
  });
  const torchChromeMat = new THREE.MeshStandardMaterial({
    normalMap: pbr.rust04Nor || null,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: pbr.rust04Rough || null,
    color: 0xd6dfe4,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 0.65
  });
  const torchSwitchMat = new THREE.MeshStandardMaterial({
    color: 0xb0b8bc,
    roughness: 0.34,
    metalness: 0.82,
    envMapIntensity: 0.48
  });
  const torchReflectorMat = new THREE.MeshStandardMaterial({
    color: 0xebf2f7,
    roughness: 0.10,
    metalness: 0.96,
    side: THREE.DoubleSide
  });
  const torchLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c4,
    emissive: new THREE.Color(0xffe19c),
    emissiveIntensity: 0.92,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.86
  });
  const torchFilamentMat = new THREE.MeshBasicMaterial({ color: 0xfff7dc });

  // Cylindrical ribbed barrel along local -Z (front lens at z = -0.145, tail cap at z = +0.072)
  const torchTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0175, 0.0170, 0.156, 24, 1, false),
    torchBodyMat
  );
  torchTube.rotation.x = Math.PI / 2;
  torchTube.position.z = -0.010;
  torchGroup.add(torchTube);

  // Classic 1990s stamped grip ribs along the flashlight barrel
  for (let r = 0; r < 7; r++) {
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.0177, 0.0009, 8, 24),
      r === 0 || r === 6 ? torchChromeMat : torchBodyMat
    );
    rib.position.z = 0.042 - r * 0.016;
    torchGroup.add(rib);
  }

  // Flared two-step chrome reflector head + knurled front bezel ring
  const headNeckPts = [
    new THREE.Vector2(0.0176, 0.000),
    new THREE.Vector2(0.0188, 0.006),
    new THREE.Vector2(0.0258, 0.024),
    new THREE.Vector2(0.0272, 0.044),
    new THREE.Vector2(0.0256, 0.048)
  ];
  const headBell = new THREE.Mesh(new THREE.LatheGeometry(headNeckPts, 28), torchChromeMat);
  headBell.rotation.x = -Math.PI / 2;
  headBell.position.z = -0.088;
  torchGroup.add(headBell);

  const bezelRing = new THREE.Mesh(new THREE.TorusGeometry(0.0264, 0.0018, 10, 28), torchChromeMat);
  bezelRing.position.z = -0.135;
  torchGroup.add(bezelRing);

  // Parabolic inner reflector cone + warm tungsten bulb + yellowed glass lens
  const reflectorCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.0248, 0.028, 24, 1, true),
    torchReflectorMat
  );
  reflectorCone.rotation.x = -Math.PI / 2;
  reflectorCone.position.z = -0.121;
  torchGroup.add(reflectorCone);

  const bulbGlass = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 12, 10), torchFilamentMat);
  bulbGlass.position.z = -0.114;
  torchGroup.add(bulbGlass);

  const glassLens = new THREE.Mesh(new THREE.CircleGeometry(0.0250, 24), torchLensMat);
  glassLens.rotation.y = Math.PI;
  glassLens.position.z = -0.1355;
  torchGroup.add(glassLens);

  // Rear chrome screw tail-cap + folding wire lanyard ring
  const tailCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0180, 0.0174, 0.018, 22), torchChromeMat);
  tailCap.rotation.x = Math.PI / 2;
  tailCap.position.z = 0.074;
  const tailRing = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0012, 8, 18), torchChromeMat);
  tailRing.position.set(0, -0.004, 0.085);
  torchGroup.add(tailCap, tailRing);

  // Top sliding thumb-switch housing & ridged slider button
  const switchRail = new THREE.Mesh(new THREE.BoxGeometry(0.0095, 0.0042, 0.036), torchSwitchMat);
  switchRail.position.set(0.010, 0.0155, -0.056);
  switchRail.rotation.z = -0.52;
  const switchThumbBtn = new THREE.Mesh(new THREE.BoxGeometry(0.0110, 0.0062, 0.014), torchChromeMat);
  switchThumbBtn.position.set(0.0115, 0.0178, -0.060);
  switchThumbBtn.rotation.z = -0.52;
  torchGroup.add(switchRail, switchThumbBtn);

  const muzzleMarker = new THREE.Object3D();
  muzzleMarker.position.set(0, 0, -0.142);
  torchGroup.add(muzzleMarker);

  // Seat flashlight barrel snugly through the left palm & curled fingers, aimed forward toward reticle!
  torchGroup.position.set(0.019, -0.026, -0.054);
  torchGroup.rotation.order = 'YXZ';
  torchGroup.rotation.set(-0.16, 0.30, -0.82);
  lWrist.add(torchGroup);

  torchGroup.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  // 3D Corroded Flat-Head Brass Key Prop (held between left thumb & index during key pickup & 90° lock turn!)
  const heldKeyGroup = new THREE.Group();
  const brassKeyMat = new THREE.MeshStandardMaterial({
    map: pbr.rust04Diff || null,
    normalMap: pbr.rust04Nor || null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: pbr.rust04Rough || null,
    color: 0xc9a354,
    roughness: 0.42,
    metalness: 0.84
  });
  const keyBow = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.0024, 18), brassKeyMat);
  keyBow.rotation.z = Math.PI / 2;
  const keyHoleDark = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0036, 0.0036, 0.0028, 12),
    new THREE.MeshBasicMaterial({ color: 0x0a0908 })
  );
  keyHoleDark.rotation.z = Math.PI / 2;
  keyHoleDark.position.z = 0.005;
  const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.0020, 0.0068, 0.034), brassKeyMat);
  keyBlade.position.set(0, -0.0005, -0.025);
  const keyTeeth1 = new THREE.Mesh(new THREE.BoxGeometry(0.0020, 0.0032, 0.005), brassKeyMat);
  keyTeeth1.position.set(0, -0.0042, -0.036);
  const keyTeeth2 = new THREE.Mesh(new THREE.BoxGeometry(0.0020, 0.0024, 0.004), brassKeyMat);
  keyTeeth2.position.set(0, -0.0036, -0.027);
  heldKeyGroup.add(keyBow, keyHoleDark, keyBlade, keyTeeth1, keyTeeth2);
  heldKeyGroup.position.set(0.036, -0.008, -0.106);
  heldKeyGroup.rotation.set(0.12, 0.18, -0.35);
  heldKeyGroup.visible = false;
  lWrist.add(heldKeyGroup);

  // Cylindrical flashlight grip curls + blends for hook-tug, index-point (keypad), pinch (key), and brace (door push)
  const L_TORCH_CURLS = [
    [1.04, 1.18, 0.76, -0.02], // Index wraps upper flashlight barrel
    [1.12, 1.24, 0.82,  0.01], // Middle wraps barrel
    [1.18, 1.28, 0.86,  0.04], // Ring wraps barrel
    [1.24, 1.32, 0.90,  0.08]  // Pinky wraps lower barrel
  ];
  const L_HOOK_CURLS = [
    [0.54, 1.32, 0.96, -0.03], // Index & middle hook mailbox pull-tab!
    [0.58, 1.34, 0.98,  0.00],
    [1.18, 1.28, 0.86,  0.04],
    [1.24, 1.32, 0.90,  0.08]
  ];
  const L_POINT_CURLS = [
    [0.14, 0.18, 0.10, -0.02], // Extended index finger pressing keypad digit!
    [1.14, 1.26, 0.84,  0.01],
    [1.20, 1.30, 0.88,  0.04],
    [1.26, 1.34, 0.92,  0.08]
  ];
  const L_PINCH_CURLS = [
    [0.64, 0.78, 0.42, -0.03], // Thumb + index pinch brass key bow!
    [1.06, 1.20, 0.80,  0.01],
    [1.16, 1.26, 0.86,  0.04],
    [1.24, 1.32, 0.90,  0.08]
  ];
  const L_BRACE_CURLS = [
    [0.32, 0.42, 0.22, -0.04], // Bracing fingers/heel against heavy viscous iron door while keeping thumb hook on torch
    [0.36, 0.48, 0.24,  0.00],
    [0.98, 1.14, 0.74,  0.04],
    [1.12, 1.24, 0.82,  0.08]
  ];

  function applyLeftHandFlashlightPose(modeWeights) {
    const wHook  = clamp01(modeWeights.hook || 0);
    const wPoint = clamp01(modeWeights.point || 0);
    const wPinch = clamp01(modeWeights.pinch || 0);
    const wBrace = clamp01(modeWeights.brace || 0);
    const sumSpecial = wHook + wPoint + wPinch + wBrace;
    const scale = sumSpecial > 1.0 ? (1.0 / sumSpecial) : 1.0;
    const h = wHook * scale, p = wPoint * scale, k = wPinch * scale, b = wBrace * scale;
    const base = Math.max(0, 1.0 - (h + p + k + b));

    for (let i = 0; i < 4; i++) {
      const cT = L_TORCH_CURLS[i], cH = L_HOOK_CURLS[i], cP = L_POINT_CURLS[i], cK = L_PINCH_CURLS[i], cB = L_BRACE_CURLS[i];
      leftRig.setFingerCurl(
        i,
        cT[0] * base + cH[0] * h + cP[0] * p + cK[0] * k + cB[0] * b,
        cT[1] * base + cH[1] * h + cP[1] * p + cK[1] * k + cB[1] * b,
        cT[2] * base + cH[2] * h + cP[2] * p + cK[2] * k + cB[2] * b,
        cT[3] * base + cH[3] * h + cP[3] * p + cK[3] * k + cB[3] * b,
        0
      );
    }

    // Thumb rests naturally atop the flashlight sliding thumb-switch, pinching inward when holding the brass key
    const mix3 = (t0, tK, tB) => [
      t0[0] * (1 - k - b) + tK[0] * k + tB[0] * b,
      t0[1] * (1 - k - b) + tK[1] * k + tB[1] * b,
      t0[2] * (1 - k - b) + tK[2] * k + tB[2] * b
    ];
    leftRig.aimThumbChain(
      mix3([-0.043, -0.017, -0.047], [-0.039, -0.015, -0.052], [-0.048, -0.016, -0.046]),
      mix3([-0.039, -0.023, -0.073], [-0.035, -0.013, -0.080], [-0.058, -0.020, -0.070]),
      mix3([-0.026, -0.024, -0.092], [-0.034, -0.009, -0.103], [-0.068, -0.022, -0.088]),
      0.38 + 0.16 * k - 0.15 * b
    );
  }
  applyLeftHandFlashlightPose({});

  // Compute world-space muzzle origin of the 3D flashlight lens (couples vmCamera -> main scene camera)
  const _vmMuzzlePos = new THREE.Vector3();
  const _vmTailPos = new THREE.Vector3();
  function syncSceneFlashlightFromHand(camera, vmCamera, flashlightSpot, effFlYaw, effFlPitch, torchFlicker) {
    torchLensMat.emissiveIntensity = 0.20 + 0.82 * torchFlicker;
    bulbGlass.visible = torchFlicker > 0.08;

    vmCamera.updateMatrixWorld(true);
    muzzleMarker.getWorldPosition(_vmMuzzlePos);
    torchTube.getWorldPosition(_vmTailPos);

    // _vmMuzzlePos is in vmScene coordinates where vmCamera sits at origin looking down -Z
    const worldMuzzle = _vmMuzzlePos.clone().applyMatrix4(camera.matrixWorld);
    const flFwdX = -Math.sin(effFlYaw) * Math.cos(effFlPitch);
    const flFwdY = Math.sin(effFlPitch);
    const flFwdZ = -Math.cos(effFlYaw) * Math.cos(effFlPitch);

    flashlightSpot.position.copy(worldMuzzle);
    flashlightSpot.target.position.set(
      worldMuzzle.x + flFwdX * 8.5,
      worldMuzzle.y + flFwdY * 8.5 - 0.12,
      worldMuzzle.z + flFwdZ * 8.5
    );
    flashlightSpot.target.updateMatrixWorld();
  }

  // Update environment specular reflection & steady True-Door yellow pen glow
  function updatePbrEnvCoupling(localIllum, trueDoorGlowAmt) {
    const g = clamp01(trueDoorGlowAmt || 0);
    skinMat.envMapIntensity        = 0.015 + localIllum * 0.14;
    nailMat.envMapIntensity        = 0.030 + localIllum * 0.38;
    penBarrelMat.envMapIntensity   = 0.035 + localIllum * 0.68;
    penBarrelMat.emissiveIntensity = 0.03 + g * 0.52;
    penGripMat.envMapIntensity     = 0.020 + localIllum * 0.25;
    penBrassMat.envMapIntensity    = 0.14 + localIllum * 1.35;
    penBrassMat.emissiveIntensity  = 0.02 + g * 0.44;
    penChromeMat.envMapIntensity   = 0.14 + localIllum * 1.40;
    inkBeadMat.envMapIntensity     = 0.050 + localIllum * 1.05;
    torchBodyMat.envMapIntensity   = 0.10 + localIllum * 0.85;
    torchChromeMat.envMapIntensity = 0.18 + localIllum * 1.45;
  }

  // --------------------------------------------------------------------------
  // C. PROCEDURAL BIOMECHANICAL DUAL-HAND ANIMATION UPDATE
  //    (Acute-angle & smooth wrist curvature guaranteed on both hands!)
  // --------------------------------------------------------------------------
  function updateDualHands(p) {
    const nowSec = p.nowSec || 0;
    const wB = p.walkBlend || 0;
    const sB = p.sprintBlend || 0;
    const phi = p.footPhase || 0;
    const stamRatio = p.stamRatio != null ? p.stamRatio : 1.0;
    const tremor = p.penTremor || 0;
    const wallProx = clamp01(p.wallProx || 0);
    const listenBlend = p.listenBlend || 0;
    const lookSwayX = p.lookSwayX || 0;
    const lookSwayY = p.lookSwayY || 0;
    const act = p.fpvAction || { type: 'none', t: 0, dur: 0.5 };
    const trueDoorPush = clamp01(p.trueDoorPushProgress || 0);
    const ceremony = p.ceremony || null; // { active, blend, dragProgress, dragging, snapRecoil, completed }

    const sStride = Math.sin(phi);
    const cDouble = Math.cos(phi * 2.0);
    const impactWave = -0.62 * cDouble - 0.18 * Math.cos(phi * 4.0);
    const breathRate = 1.45 + (1.0 - stamRatio) * 2.4;
    const breathWave = Math.sin(nowSec * breathRate);
    const walkOnly = wB * (1.0 - sB);

    // Wall-proximity retract (smoothly retracts both hands + tilts slightly up when within 0.85m of wall/mailboxes)
    const wallRetract = smoothstepNear(wallProx);
    function smoothstepNear(wp) {
      const u = clamp01((wp - 0.55) / 0.45);
      return u * u * (3 - 2 * u);
    }

    // ==================== 1. RIGHT HAND (YELLOW PEN & STACKED-HAND CEREMONY) ====================
    const rWalkX = sStride * 0.0085 * walkOnly;
    const rWalkY = (-Math.abs(sStride) * 0.0075 + impactWave * 0.0045) * walkOnly;
    const rWalkZ = -sStride * 0.005 * walkOnly;

    const rPump = sStride * sB;
    const rSprintX = -0.022 * sB - rPump * 0.025;
    const rSprintY =  0.011 * sB + rPump * 0.024 + impactWave * 0.010 * sB;
    const rSprintZ =  0.026 * sB - rPump * 0.022;

    const jx = (Math.sin(nowSec * 57.0) + Math.cos(nowSec * 83.0)) * 0.0036 * tremor;
    const jy = (Math.cos(nowSec * 63.0) - Math.sin(nowSec * 71.0)) * 0.0036 * tremor;
    const idleBreathY = breathWave * (0.0018 + (1.0 - stamRatio) * 0.0028);

    let rPosX = R_BASE_POS.x + rWalkX + rSprintX + listenBlend * 0.018 + lookSwayX + jx;
    let rPosY = R_BASE_POS.y + idleBreathY + rWalkY + rSprintY - listenBlend * 0.032 + lookSwayY + jy + wallRetract * 0.012;
    let rPosZ = R_BASE_POS.z + rWalkZ + rSprintZ + wallRetract * 0.032;

    let rRotX = R_BASE_ROT.x + sB * 0.18 + rPump * 0.12 + impactWave * 0.035 * wB - lookSwayY * 1.2 - listenBlend * 0.14 + wallRetract * 0.10;
    let rRotY = R_BASE_ROT.y + sB * 0.16 + rPump * 0.11 - lookSwayX * 1.3;
    let rRotZ = R_BASE_ROT.z + sB * 0.08 - rPump * 0.07 + sStride * 0.028 * walkOnly;
    let rWristFlex = 0.04 * breathWave + rPump * 0.06;
    let rWristYaw  = -lookSwayX * 0.4;
    let stackedBlend = 0.0;

    if (ceremony && ceremony.blend > 0.001) {
      const cb = clamp01(ceremony.blend);
      const dp = clamp01(ceremony.dragProgress || 0);
      const strain = (ceremony.dragging && !ceremony.completed) ? (0.35 + 0.65 * dp) : 0.0;
      const strainJx = Math.sin(nowSec * 71.0) * 0.0035 * strain - (ceremony.snapRecoil || 0) * 0.022;
      const strainJy = Math.cos(nowSec * 89.0) * 0.0028 * strain + (ceremony.snapRecoil || 0) * 0.014;

      // Smoothly extend right hand forward & palm-down to stack gently over Original Host's stiff right hand on the Bixian sheet!
      // Dragging outward (`dp: 0 -> 1`) translates the stacked palm rightward & slightly toward the desk edge (+X, +Z/-Y)
      const targetCX = 0.051 + dp * 0.078 + strainJx;
      const targetCY = -0.071 - dp * 0.012 + strainJy - (ceremony.completed ? 0.012 : 0);
      const targetCZ = -0.435 + dp * 0.024;

      rPosX = lerp(rPosX, targetCX, cb);
      rPosY = lerp(rPosY, targetCY, cb);
      rPosZ = lerp(rPosZ, targetCZ, cb);

      // Natural palm-down over-hand arch (acute wrist angle, zero kink, sleeve tucked cleanly lower-right!)
      rRotX = lerp(rRotX,  0.10 - dp * 0.04, cb);
      rRotY = lerp(rRotY,  0.30 - dp * 0.12, cb);
      rRotZ = lerp(rRotZ, -0.22 - dp * 0.06, cb);
      rWristFlex = lerp(rWristFlex, -0.10 + strain * 0.06, cb);
      rWristYaw  = lerp(rWristYaw,   0.08 * dp, cb);
      stackedBlend = cb;

      // Seat the yellow pen vertically downward between the stacked hands onto the Bixian sheet until completed
      penGroup.visible = !ceremony.completed;
      penGroup.position.set(
        lerp(penBasePos.x, -0.016, cb),
        lerp(penBasePos.y, -0.056, cb),
        lerp(penBasePos.z, -0.068, cb)
      );
      if (cb > 0.5) {
        penGroup.rotation.set(-1.32, 0.05, -0.12 + Math.sin(nowSec * 68.0) * 0.04 * strain);
      }
    } else {
      penGroup.visible = true;
      penGroup.position.copy(penBasePos);
      penGroup.quaternion.copy(penBaseQuat);
      penGroup.rotation.z = PEN_BASE_Z_ROT + Math.sin(nowSec * 74.0) * 0.055 * tremor;
    }

    rightArmGroup.position.set(rPosX, rPosY, rPosZ);
    rWrist.rotation.set(rRotX, rRotY, rRotZ);
    rightRig.setWristCurve(rWristFlex, rWristYaw, 0);
    const gripTight = sB * 0.055 + tremor * (0.045 + 0.028 * Math.sin(nowSec * 31.0));
    applyRightHandPose(gripTight, stackedBlend);

    // ==================== 2. LEFT HAND (3D VINTAGE IRON FLASHLIGHT & INTERACTIONS) ====================
    const sL = -sStride;
    const lWalkX = sL * 0.0075 * walkOnly;
    const lWalkY = (-Math.abs(sL) * 0.0068 + impactWave * 0.0040) * walkOnly;
    const lWalkZ = -sL * 0.005 * walkOnly;

    const lPump = sL * sB;
    const lSprintX =  0.018 * sB + lPump * 0.024;
    const lSprintY =  0.010 * sB + lPump * 0.022 + impactWave * 0.010 * sB;
    const lSprintZ =  0.022 * sB - lPump * 0.024;

    let lPosX = L_BASE_POS.x + lWalkX + lSprintX + lookSwayX * 0.85;
    let lPosY = L_BASE_POS.y + idleBreathY * 0.9 + lWalkY + lSprintY + lookSwayY * 0.85 + wallRetract * 0.014;
    let lPosZ = L_BASE_POS.z + lWalkZ + lSprintZ + wallRetract * 0.036;

    let lRotX = L_BASE_ROT.x + sB * 0.16 + lPump * 0.12 - lookSwayY * 1.1 + wallRetract * 0.11;
    let lRotY = L_BASE_ROT.y - sB * 0.12 - lPump * 0.10 - lookSwayX * 1.2;
    let lRotZ = L_BASE_ROT.z - sB * 0.06 + lPump * 0.06;
    let lWristFlex = 0.03 * breathWave;
    let lWristYaw  = 0.0;
    let lWristRoll = 0.0;

    const lModes = { hook: 0, point: 0, pinch: 0, brace: 0 };
    let showKey = false;

    // 1.0s Viscous True Door heavy push (continuous hold progress 0..1)
    if (trueDoorPush > 0.005) {
      const pb = clamp01(trueDoorPush * 2.2);
      const strainT = Math.sin(nowSec * 64.0) * 0.0032 * trueDoorPush;
      lPosX = lerp(lPosX, -0.118 + strainT, pb);
      lPosY = lerp(lPosY, -0.112 + Math.cos(nowSec * 53.0) * 0.0025 * trueDoorPush, pb);
      lPosZ = lerp(lPosZ, -0.352 - trueDoorPush * 0.038, pb);
      lRotX = lerp(lRotX, 0.44, pb);
      lRotY = lerp(lRotY, -0.20, pb);
      lRotZ = lerp(lRotZ, 0.46, pb);
      lWristFlex = -0.18 * pb;
      lModes.brace = pb * 0.85;
    }

    // Ear-to-door listen bracing
    if (listenBlend > 0.01) {
      lPosX = lerp(lPosX, -0.135, listenBlend);
      lPosY = lerp(lPosY, -0.120, listenBlend);
      lPosZ = lerp(lPosZ, -0.350, listenBlend);
      lRotX = lerp(lRotX, 0.46, listenBlend);
      lRotZ = lerp(lRotZ, 0.48, listenBlend);
      lWristFlex = lerp(lWristFlex, -0.16, listenBlend);
      lModes.brace = Math.max(lModes.brace, listenBlend * 0.85);
    }

    // Discrete Act-5 Left-Hand Actions (6-state mailbox tugs, key pinch & 90° lock turn, keypad press, knocks)
    if (act && act.type && act.type !== 'none') {
      const u = clamp01(act.t / Math.max(0.01, act.dur));
      const env = Math.sin(Math.min(1.0, u < 0.24 ? (u / 0.24) : (u > 0.76 ? ((1.0 - u) / 0.24) : 1.0)) * Math.PI * 0.5);

      if (act.type === 'mailbox_smooth') {
        const pullArc = Math.sin(u * Math.PI);
        lPosX = lerp(lPosX, -0.126, env);
        lPosY = lerp(lPosY, -0.124 - pullArc * 0.010, env);
        lPosZ = lerp(lPosZ, -0.356 + pullArc * 0.048, env);
        lRotX = lerp(lRotX, 0.34 - pullArc * 0.14, env);
        lRotY = lerp(lRotY, -0.22, env);
        lRotZ = lerp(lRotZ, 0.66, env);
        lWristFlex = 0.14 * pullArc;
        lModes.hook = env * 0.92;
      } else if (act.type === 'mailbox_welded') {
        const jolt = Math.sin(u * Math.PI * 3.0) * Math.exp(-u * 3.2);
        lPosX = lerp(lPosX, -0.124 + jolt * 0.004, env);
        lPosY = lerp(lPosY, -0.122, env);
        lPosZ = lerp(lPosZ, -0.355 + Math.max(0, jolt) * 0.012, env);
        lRotX = lerp(lRotX, 0.36 + jolt * 0.08, env);
        lRotZ = lerp(lRotZ, 0.68, env);
        lWristFlex = 0.16 * env;
        lModes.hook = env;
      } else if (act.type === 'mailbox_rust_tug_1' || act.type === 'mailbox_rust_tug_2') {
        const heavy = act.type === 'mailbox_rust_tug_2' ? 1.35 : 1.0;
        const tremorStrain = Math.sin(nowSec * 78.0) * 0.0038 * heavy * env;
        const yank = Math.sin(u * Math.PI);
        lPosX = lerp(lPosX, -0.122 + tremorStrain, env);
        lPosY = lerp(lPosY, -0.120 - yank * 0.008 * heavy, env);
        lPosZ = lerp(lPosZ, -0.358 + yank * 0.022 * heavy, env);
        lRotX = lerp(lRotX, 0.36 - yank * 0.10, env);
        lRotY = lerp(lRotY, -0.20, env);
        lRotZ = lerp(lRotZ, 0.65, env);
        lWristFlex = 0.18 * yank;
        lModes.hook = env;
      } else if (act.type === 'mailbox_rust_burst') {
        // Sudden violent backward recoil when rusted door bursts open to 76°!
        const recoil = u < 0.22 ? (u / 0.22) : Math.exp(-(u - 0.22) * 3.6);
        lPosX = lerp(lPosX, -0.132 - recoil * 0.022, env);
        lPosY = lerp(lPosY, -0.118 + recoil * 0.026, env);
        lPosZ = lerp(lPosZ, -0.340 + recoil * 0.072, env);
        lRotX = lerp(lRotX, 0.32 - recoil * 0.24, env);
        lRotY = lerp(lRotY, -0.28 - recoil * 0.10, env);
        lRotZ = lerp(lRotZ, 0.72, env);
        lWristFlex = 0.22 * recoil;
        lModes.hook = env * 0.85;
      } else if (act.type === 'mailbox_jam') {
        // Opens 11°, hits hard metal stop, rattles & snaps shut
        const pry = u < 0.45 ? Math.sin((u / 0.45) * Math.PI * 0.5) : Math.max(0, 1.0 - (u - 0.45) * 3.0);
        const rattle = (u > 0.38 && u < 0.75) ? Math.sin(u * 95.0) * 0.004 : 0;
        lPosX = lerp(lPosX, -0.125 + rattle, env);
        lPosY = lerp(lPosY, -0.122, env);
        lPosZ = lerp(lPosZ, -0.354 + pry * 0.024, env);
        lRotX = lerp(lRotX, 0.35 - pry * 0.08, env);
        lRotZ = lerp(lRotZ, 0.66, env);
        lModes.hook = env;
      } else if (act.type === 'mailbox_jiggle') {
        const jig = Math.sin(u * Math.PI * 7.0) * (1.0 - u);
        lPosX = lerp(lPosX, -0.126 + jig * 0.005, env);
        lPosY = lerp(lPosY, -0.124, env);
        lPosZ = lerp(lPosZ, -0.352, env);
        lRotZ = lerp(lRotZ, 0.64 + jig * 0.06, env);
        lModes.pinch = env * 0.85;
      } else if (act.type === 'key_pickup') {
        const reach = Math.sin(u * Math.PI);
        showKey = u > 0.36;
        lPosX = lerp(lPosX, -0.108, env);
        lPosY = lerp(lPosY, -0.126 - reach * 0.010, env);
        lPosZ = lerp(lPosZ, -0.362 - reach * 0.036, env);
        lRotX = lerp(lRotX, 0.28, env);
        lRotY = lerp(lRotY, -0.18, env);
        lRotZ = lerp(lRotZ, 0.56, env);
        lModes.pinch = env;
      } else if (act.type === 'key_unlock_turn') {
        // Insert brass key (0..0.38) -> turn 90° clockwise with smooth forearm/wrist pronation (0.38..0.82) -> retract
        showKey = true;
        const ins = u < 0.35 ? (u / 0.35) : (u > 0.85 ? (1.0 - (u - 0.85) / 0.15) : 1.0);
        const turn90 = u < 0.35 ? 0 : (u < 0.78 ? smoothstep01((u - 0.35) / 0.43) : 1.0);
        lPosX = lerp(lPosX, -0.092, env);
        lPosY = lerp(lPosY, -0.116, env);
        lPosZ = lerp(lPosZ, -0.348 - ins * 0.042, env);
        lRotX = lerp(lRotX, 0.26, env);
        lRotY = lerp(lRotY, -0.14, env);
        // Distribute 90° key rotation smoothly across forearm roll (0.55 rad) + wrist roll (0.32 rad) + key twist so wrist stays smooth!
        lRotZ = lerp(lRotZ, 0.58 - turn90 * 0.58, env);
        lWristRoll = -turn90 * 0.30;
        heldKeyGroup.rotation.z = -0.35 - turn90 * 0.68;
        lModes.pinch = env;
      } else if (act.type === 'keypad_press' || act.type === 'reach_touch') {
        const tap = Math.sin(u * Math.PI);
        lPosX = lerp(lPosX, -0.106, env);
        lPosY = lerp(lPosY, -0.118, env);
        lPosZ = lerp(lPosZ, -0.346 - tap * 0.044, env);
        lRotX = lerp(lRotX, 0.32, env);
        lRotY = lerp(lRotY, -0.18, env);
        lRotZ = lerp(lRotZ, 0.52, env);
        lWristFlex = -0.08 * tap;
        lModes.point = env * 0.95;
      } else if (act.type === 'knock_light' || act.type === 'knock_heavy') {
        const hits = (act.type === 'knock_heavy') ? [0.13, 0.27, 0.42] : [0.14, 0.33];
        let rap = 0.0;
        for (let hi = 0; hi < hits.length; hi++) {
          const d = act.t - hits[hi];
          if (d > -0.045 && d < 0.075) rap += Math.exp(-(d * d) / 0.0009);
        }
        lPosX = lerp(lPosX, -0.115, env);
        lPosY = lerp(lPosY, -0.110 + rap * 0.008, env);
        lPosZ = lerp(lPosZ, -0.340 - rap * 0.046, env);
        lRotX = lerp(lRotX, 0.44 + rap * 0.14, env);
        lRotZ = lerp(lRotZ, 0.66, env);
      } else if (act.type === 'push_door') {
        const push = Math.sin(u * Math.PI);
        lPosX = lerp(lPosX, -0.118 - u * 0.025, env);
        lPosY = lerp(lPosY, -0.116, env);
        lPosZ = lerp(lPosZ, -0.340 - push * 0.065, env);
        lRotX = lerp(lRotX, 0.46, env);
        lRotZ = lerp(lRotZ, 0.44, env);
        lWristFlex = -0.18 * push;
        lModes.brace = env * 0.88;
      }
    } else {
      heldKeyGroup.rotation.z = -0.35;
    }

    function smoothstep01(x) {
      const t = clamp01(x);
      return t * t * (3 - 2 * t);
    }

    // Gently lower left flashlight hand out of ceremony center during the Ending C desk pen-return
    if (ceremony && ceremony.blend > 0.01) {
      const cb = clamp01(ceremony.blend);
      lPosX = lerp(lPosX, -0.235, cb);
      lPosY = lerp(lPosY, -0.215, cb);
      lPosZ = lerp(lPosZ, -0.295, cb);
      lRotX = lerp(lRotX, 0.08, cb);
    }

    heldKeyGroup.visible = showKey;
    leftArmGroup.position.set(lPosX, lPosY, lPosZ);
    lWrist.rotation.set(lRotX, lRotY, lRotZ);
    leftRig.setWristCurve(lWristFlex, lWristYaw, lWristRoll);
    applyLeftHandFlashlightPose(lModes);
    leftArmGroup.visible = true;
  }

  return {
    fpvRoot,
    fpvSys,
    skinMat,
    nailMat,
    rightRig,
    leftRig,
    rightArmGroup,
    leftArmGroup,
    penGroup,
    inkBead,
    torchGroup,
    heldKeyGroup,
    muzzleMarker,
    buildLoftedTubeGeometry,
    syncSceneFlashlightFromHand,
    updatePbrEnvCoupling,
    updateDualHands
  };
}

if (typeof window !== 'undefined') {
  window.createAnatomicalFpvSystem = createAnatomicalFpvSystem;
  window.createDualHandFpvRig = createDualHandFpvRig;
}
export { createAnatomicalFpvSystem, createDualHandFpvRig };
