// 只有握在手里的笔和贴门细听会区分门类，二者共用捷径的反向判定。
const smooth = x => {
  const u = Math.min(1, Math.max(0, x));
  return u*u*(3-2*u);
};

export function doorCue(state, door) {
  if (door.isEasterEggReserved || door.isUnclosedEasterRoom) return 'empty';
  if (door === state.trueTargetRoom) return state.reverseSenseActive ? 'cold_silent' : 'true_target';
  if (door.isTrapRoom || door.isAdjacentTrueDecoy)
    return state.reverseSenseActive && door.floor >= 3 ? 'true_target' : 'trap';
  return 'empty';
}

// 站在这扇门的门宽内，并朝向门板。沿走廊直行、贴着对面墙或隔墙经过都不算。
function atDoor(state, door) {
  if (!door || state.zone !== 'corridor' || state.floor !== door.floor || door.unlocked) return 0;
  const dx = door.x-state.px, dz = door.z-state.pz;
  const d = Math.hypot(dx,dz);
  if (d >= 1.15 || Math.abs(dx) >= .5) return 0;
  const view = state.yaw + state.lookBackBlend * Math.PI;
  const wall = -Math.sign(door.z)*Math.cos(view);
  const facing = -(dx*Math.sin(view) + dz*Math.cos(view)) / Math.max(.01,d);
  return smooth((1.15-d)/.25) * smooth((.5-Math.abs(dx))/.22) *
    smooth((wall-.65)/.25) * smooth((facing-.55)/.3);
}

export function penSignal(state, rooms) {
  for (const room of rooms) {
    const strength = atDoor(state, room);
    if (!strength) continue;
    const cue = doorCue(state, room);
    if (cue === 'true_target' || cue === 'trap') return {strength, trap:cue === 'trap'};
  }
  return null;
}

export function penLight(THREE, rig, camera) {
  const spill = new THREE.PointLight(0xffaf54, 0, .12, 2);
  spill.position.y = .045;
  rig.penGroup.add(spill);
  // 只调整笔管和黄铜笔尖，保留笔夹、握胶和墨珠本来的颜色。
  rig.penGroup.traverse(part => {
    const mat = part.material;
    if (!mat?.emissive?.getHex()) return;
    // 留住管身的圆度和黄铜的暗边，亮面沿笔轴走，不给整个模型描边。
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        float facing = max(0., dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance *= .21 + 1.04 * facing * facing;
      `);
    };
  });
  function update(state, signal, localIllum) {
    const strength = signal?.strength ?? 0;
    const trap = signal?.trap ?? false;
    const warmth = strength * (trap ? .88 : 1);
    state.penGlow = warmth;
    rig.updatePbrEnvCoupling(localIllum, warmth, trap);
    spill.color.setHex(trap ? 0xf5bb70 : 0xffb354);
    spill.intensity = .002 * warmth;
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
