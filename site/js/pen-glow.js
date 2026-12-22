// 门的位置和反向状态都由楼层提供。笔芯、指间的反光和握笔的手共用一个强度。
const smooth = x => {
  const u = Math.min(1, Math.max(0, x));
  return u*u*(3-2*u);
};

// 旧笔、门缝和贴门声都指向同一类门。捷径的误导只在找房间的楼层出现。
export function doorCue(state, door) {
  if (door.isEasterEggReserved) return 'empty';
  if (door === state.trueTargetRoom) return state.reverseSenseActive ? 'cold_silent' : 'true_target';
  if (door.isTrapRoom || door.isAdjacentTrueDecoy || door.isDecoyAjar)
    return state.reverseSenseActive && door.floor >= 3 ? 'true_target' : 'trap';
  return 'empty';
}

export function seamStrength(state, door) {
  if (state.zone !== 'corridor' || state.floor !== door.floor || door.unlocked ||
      doorCue(state, door) !== 'true_target') return 0;
  const dx = door.x-state.px, dz = door.z-state.pz;
  const distance = Math.hypot(dx, dz);
  if (distance >= 2.6) return 0;
  const view = state.yaw + state.lookBackBlend * Math.PI;
  const facing = -(dx*Math.sin(view) + dz*Math.cos(view)) / Math.max(.01, distance);
  return smooth((2.6-distance)/1.05) * smooth((facing-.1)/.65);
}

export function penSignal(state, rooms) {
  const { px, pz, floor, yaw, reverseSenseActive: reverse, trueTargetRoom: real } = state;
  if (!real || state.zone !== 'corridor') return 0;
  // 走廊两边的门可能正对着。只在贴近门时区分身前、身后，远处经过时不要求对准。
  const view = yaw + state.lookBackBlend * Math.PI;
  const fx = -Math.sin(view), fz = -Math.cos(view);
  // 两排门沿 X 轴排列。沿走廊直行时，不能因为路过别的门让笔忽明忽暗。
  const towardWall = smooth((Math.abs(fz)-.45)/.45);
  let strength = 0, other = 0;
  for (const door of rooms) {
    if (door.floor !== floor) continue;
    const cue = doorCue(state, door);
    if (cue === 'empty') continue;
    const dx = door.x-px, dz = door.z-pz, d = Math.hypot(dx,dz);
    if (d >= 10) continue;
    const facing = (dx*fx + dz*fz) / Math.max(.01,d);
    const near = towardWall * smooth((3.6-d)/2);
    if (cue !== 'true_target') {
      other = Math.max(other, near * smooth((facing-.42)/.55));
      continue;
    }
    const warm = .45*smooth((10-d)/2) + .55*smooth((7-d)/5.5);
    strength = Math.max(strength, warm * (1-near*smooth(-facing)));
  }
  return strength * (1 - other * (reverse ? 1 : .72));
}

export function penLight(THREE, rig, camera) {
  const spill = new THREE.PointLight(0xffaf54, 0, .12, 2);
  spill.position.y = .045;
  rig.penGroup.add(spill);
  // 只调整笔管和黄铜笔尖，保留笔夹、握胶和墨珠本来的颜色。
  const luminous = new Set();
  rig.penGroup.traverse(part => {
    const mat = part.material;
    if (!mat?.emissive?.getHex()) return;
    luminous.add(mat);
    // 留住管身的圆度和黄铜的暗边，亮面沿笔轴走，不给整个模型描边。
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float facing = max(0., dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance *= .21 + 1.04 * facing * facing;
      `);
    };
  });
  // 窄缝压在门闩一侧，光晕向木板内侧衰减，不在屏幕上叠标记。
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  const falloff = ctx.createLinearGradient(0,0,128,0);
  for (const [at, alpha] of [[0,0],[.6,.07],[.9,.3],[.96,1],[1,.8]])
    falloff.addColorStop(at, 'rgba(255,255,255,' + alpha + ')');
  ctx.fillStyle = falloff;
  ctx.fillRect(0,0,128,1);
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(.13,2.05),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas), color:0xffb354,
      transparent:true, blending:THREE.AdditiveBlending, depthWrite:false, toneMapped:false}));
  seam.position.set(.883, 1.04, .027);
  seam.name = 'door-seam';
  let warmth = 0;
  function update(state, rooms, dt, time, localIllum, cut) {
    let nearest = null, light = 0;
    if (!cut) for (const room of rooms) {
      const k = seamStrength(state, room);
      if (k > light) { nearest = room; light = k; }
    }
    if (nearest && nearest.doorPivot !== seam.parent) nearest.doorPivot.add(seam);
    seam.visible = light > 0;
    seam.material.opacity = light;
    const goal = cut ? 0 : state.zone === 'target_room' ? 1 : penSignal(state, rooms);
    warmth = cut ? 0 : THREE.MathUtils.damp(warmth, goal, 9, dt);
    if (warmth < .001) warmth = 0;
    state._trueDoorSteadyGlow = warmth;
    // 竖屏下同样的手腕角度会让笔尖横跨十分之一屏。按可见宽度收小幅度。
    state.penTremor = .62 * warmth * Math.min(1, camera.aspect / 1.22);
    rig.inkBead.scale.setScalar(.32 + state.penTremor * 1.35);
    rig.updatePbrEnvCoupling(localIllum, warmth);
    // 笔始终亮着，只有一层很浅的起伏，独立于走廊的坏灯。
    const pulse = 1 + .09*Math.sin(time*4.8);
    for (const material of luminous) material.emissiveIntensity += warmth * .72 * pulse;
    spill.intensity = .016 * warmth * pulse;
  }
  function frame(blend) {
    // 第一人称手在每帧重新定位后再收进窄屏。过场叠手按原位置对齐。
    const inset = smooth((1.06-camera.aspect)/.67) * (1-blend);
    rig.rightArmGroup.position.x -= .046 * inset;
    rig.rightArmGroup.position.y -= .023 * inset;
    rig.leftArmGroup.position.x += .025 * inset;
  }
  return {update, frame};
}
