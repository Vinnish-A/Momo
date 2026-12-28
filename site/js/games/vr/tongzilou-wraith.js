// 筒子楼、门外和预览共用寞寞的追逐装配。白脸替身只在走廊晾衣处出现。
import * as THREE from 'three';
import { rebuild } from '/motions/models/pursuer/model.js';
import { driveWraith } from '/motions/motions/wraith.js';

import watcher from '/motions/models/wraith-v2/watcher-data.js';

export function towerWraith(assemble = rebuild) {
  const maps = [];
  const MOMO_WRAITH_RUNTIME = (function () {
    const bStr = atob(watcher.binB64);
    const rawBytes = new Uint8Array(bStr.length);
    for (let i = 0; i < bStr.length; i++) rawBytes[i] = bStr.charCodeAt(i);
    const rawBuf = rawBytes.buffer;

    const boneIndexByName = {};
    watcher.bones.forEach((b, idx) => { boneIndexByName[b.name] = idx; });

    const texMap = {};
    Object.keys(watcher.textures).forEach((k) => {
      const isLinear = (k === 'gownNml' || k === 'gownRough');
      const tex = new THREE.Texture();
      tex.flipY = false;
      if (!isLinear) tex.colorSpace = THREE.SRGBColorSpace;
      if (k === 'hair') {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
      }
      texMap[k] = tex;
      const img = new Image();
      img.onload = function () {
        tex.image = img;
        tex.needsUpdate = true;
      };
      img.src = watcher.textures[k];
      maps.push(img);
    });

    const decoyFaceCan = document.createElement('canvas');
    decoyFaceCan.width = 256; decoyFaceCan.height = 256;
    (function () {
      const ctx = decoyFaceCan.getContext('2d');
      ctx.fillStyle = '#adb2b0';
      ctx.fillRect(0, 0, 256, 256);
      [[88, 122], [168, 122]].forEach((p) => {
        const g = ctx.createRadialGradient(p[0], p[1], 4, p[0], p[1], 30);
        g.addColorStop(0, '#020305');
        g.addColorStop(0.7, 'rgba(8,10,14,0.88)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(p[0] - 32, p[1] - 32, 64, 64);
      });
    })();
    const decoyBlankTex = new THREE.CanvasTexture(decoyFaceCan);
    decoyBlankTex.flipY = false;
    decoyBlankTex.colorSpace = THREE.SRGBColorSpace;

    const primProtos = watcher.prims.map((pm) => {
      const geo = new THREE.BufferGeometry();
      const vCount = pm.vCount;

      const posI16 = new Int16Array(rawBuf, pm.posOff, vCount * 3);
      const posF32 = new Float32Array(vCount * 3);
      for (let i = 0; i < posF32.length; i++) posF32[i] = posI16[i] / 16384.0;
      geo.setAttribute('position', new THREE.BufferAttribute(posF32, 3));

      const uvI16 = new Int16Array(rawBuf, pm.uvOff, vCount * 2);
      const uvF32 = new Float32Array(vCount * 2);
      for (let i = 0; i < uvF32.length; i++) uvF32[i] = uvI16[i] / 8192.0;
      geo.setAttribute('uv', new THREE.BufferAttribute(uvF32, 2));

      const jwU8 = new Uint8Array(rawBuf, pm.jwOff, vCount * 3);
      const skinIdx = new Uint16Array(vCount * 4);
      const skinWgt = new Float32Array(vCount * 4);
      for (let vi = 0; vi < vCount; vi++) {
        const j0 = jwU8[vi * 3];
        const j1 = jwU8[vi * 3 + 1];
        const w0 = jwU8[vi * 3 + 2] / 255.0;
        skinIdx[vi * 4] = j0;
        skinIdx[vi * 4 + 1] = j1;
        skinWgt[vi * 4] = w0;
        skinWgt[vi * 4 + 1] = 1.0 - w0;
      }
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIdx, 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWgt, 4));

      const idxU16 = new Uint16Array(rawBuf, pm.idxOff, pm.iCount);
      geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idxU16), 1));

      if (pm.nrmOff != null) {
        const nrmI8 = new Int8Array(rawBuf, pm.nrmOff, vCount * 3);
        const nrmF32 = new Float32Array(vCount * 3);
        for (let i = 0; i < nrmF32.length; i++) nrmF32[i] = nrmI8[i] / 127.0;
        geo.setAttribute('normal', new THREE.BufferAttribute(nrmF32, 3));
      } else {
        geo.computeVertexNormals();
      }

      return { pm, geo };
    });

    function instantiateWraith(isDecoy) {
      const root = new THREE.Group();
      const modelPivot = new THREE.Group();
      root.add(modelPivot);

      const bones = [];
      const restQuats = [];
      const worldRestQuats = [];
      const worldRestQuatsInv = [];
      const restPos = [];

      watcher.bones.forEach((b) => {
        const bone = new THREE.Bone();
        bone.name = b.name;
        bone.position.set(b.t[0], b.t[1], b.t[2]);
        bone.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
        bones.push(bone);
        restPos.push(new THREE.Vector3(b.t[0], b.t[1], b.t[2]));
        restQuats.push(new THREE.Quaternion(b.q[0], b.q[1], b.q[2], b.q[3]));
        const wq = new THREE.Quaternion(b.wq[0], b.wq[1], b.wq[2], b.wq[3]);
        worldRestQuats.push(wq);
        worldRestQuatsInv.push(wq.clone().invert());
        if (b.parent >= 0) bones[b.parent].add(bone);
        else modelPivot.add(bone);
      });

      modelPivot.updateMatrixWorld(true);
      const skeleton = new THREE.Skeleton(bones);
      skeleton.calculateInverses();

      const matCache = {};

      primProtos.forEach((proto) => {
        const tKey = proto.pm.tex;
        if (!isDecoy && tKey !== 'body') return;
        let mat = matCache[tKey];
        if (!mat) {
          let mapTex = texMap[tKey];
          if (isDecoy && (tKey === 'face' || tKey === 'eyeIris' || tKey === 'eyeWhite' || tKey === 'mouth')) {
            mapTex = decoyBlankTex;
          }
          const isGown = (tKey === 'gown');
          const isFace = (tKey === 'face');
          const isEye = (tKey === 'eyeIris' || tKey === 'eyeWhite');
          const isHair = (tKey === 'hair' || tKey === 'hairBack');
          const isSkin = (tKey === 'body' || isFace);

          const matOpts = {
            map: mapTex,
            color: 0xffffff,
            roughness: isEye ? 0.10 : (isHair ? 0.44 : (isFace ? 0.36 : (isGown ? 0.84 : (isSkin ? 0.62 : 0.72)))),
            metalness: isHair ? 0.06 : 0.02,
            side: THREE.DoubleSide
          };
          if (isGown) {
            matOpts.normalMap = texMap.gownNml;
            matOpts.normalScale = new THREE.Vector2(1.25, 1.25);
            matOpts.roughnessMap = texMap.gownRough;
            matOpts.roughness = 1.0;
            matOpts.alphaTest = proto.pm.alphaCutoff || 0.42;
          } else if (tKey === 'eyeline' || tKey === 'brow') {
            matOpts.transparent = true;
            matOpts.alphaTest = 0.18;
          }
          mat = new THREE.MeshStandardMaterial(matOpts);
          matCache[tKey] = mat;
        }

        const skMesh = new THREE.SkinnedMesh(proto.geo, mat);
        skMesh.name = tKey;
        skMesh.frustumCulled = false;
        skMesh.castShadow = !isDecoy;
        skMesh.receiveShadow = true;
        skMesh.bind(skeleton);
        modelPivot.add(skMesh);
      });

      const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
      const _dqChar = new THREE.Quaternion();
      const _dqLocal = new THREE.Quaternion();

      function setBoneCharEuler(name, rx, ry, rz) {
        const bi = boneIndexByName[name];
        if (bi == null) return;
        _tmpEuler.set(rx, ry, rz);
        _dqChar.setFromEuler(_tmpEuler);
        _dqLocal.copy(worldRestQuatsInv[bi]).multiply(_dqChar).multiply(worldRestQuats[bi]);
        bones[bi].quaternion.copy(restQuats[bi]).multiply(_dqLocal);
      }

      return {
        root, modelPivot, bones, boneIndexByName, restPos, worldRestQuats,
        setBoneCharEuler, skeleton
      };
    }

    return { instantiateWraith, boneIndexByName };
  })();



  function createMomoWraithMonster() {
    const ch = MOMO_WRAITH_RUNTIME.instantiateWraith(false);
    return {
      root: ch.root,
      bodyPivot: ch.modelPivot,
      ch: ch,
      standingHeightM: 1.62,
      vigilTimer: 3.2,
      vigilMoveTimer: 0.0,
      blinkCooldown: 0.0,
      freezeStareTimer: 0.0
    };
  }

  const monsterRig = createMomoWraithMonster();
  const skin=assemble(monsterRig);
  return {
    rig: monsterRig,
    pose(action,state,camera,dt,nowSec,dist3D) {
      driveWraith(action,monsterRig,state,dt,nowSec,dist3D);
    },
    decoy: () => MOMO_WRAITH_RUNTIME.instantiateWraith(true),
    ready: () => Promise.all([skin,...maps.map(img => img.decode())]),
    dispose() {
      // 头发有额外骨架，其余网格共用追逐骨架和若干贴图。
      const resources=new Set([monsterRig.ch.skeleton]);
      monsterRig.root.traverse(m=>{
        if(!m.isMesh)return;
        for(const key of ['map','normalMap','bumpMap','roughnessMap']){
          if(m.material[key])resources.add(m.material[key]);
        }
        if(m.parent!==monsterRig.pursuer?.locks.group){
          resources.add(m.geometry);
          resources.add(m.material);
        }
      });
      monsterRig.pursuer?.locks.dispose();
      for(const item of resources)item.dispose();
    },
  };
}
