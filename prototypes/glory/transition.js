// Project the visible panel into viewport pixels using the very last eye pose.
// Interpolate the four corners rather than translating the eye through the actor.
function quad(points, w, h) {
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = points;
  const px = ax - bx + cx - dx,
    py = ay - by + cy - dy;
  const det = (bx - cx) * (dy - cy) - (dx - cx) * (by - cy);
  const u = (px * (dy - cy) - py * (dx - cx)) / det;
  const v = (py * (bx - cx) - px * (by - cy)) / det;
  const matrix = [
    (bx - ax + u * bx) / w,
    (by - ay + u * by) / w,
    0,
    u / w,
    (dx - ax + v * dx) / h,
    (dy - ay + v * dy) / h,
    0,
    v / h,
    0,
    0,
    1,
    0,
    ax,
    ay,
    0,
    1,
  ];
  return 'matrix3d(' + matrix.join(',') + ')';
}

export async function enterScreen(wall, shot, texture) {
  const {
    camera,
    bedroom: { screen },
  } = shot.stage;
  const W = wall.clientWidth,
    H = wall.clientHeight;
  screen.updateWorldMatrix(true, false);
  const source = [0, 1, 3, 2].map((i) => {
    const v = camera.position.clone().fromBufferAttribute(screen.geometry.attributes.position, i);
    v.applyMatrix4(screen.matrixWorld).project(camera);
    return [((1 + v.x) * W) / 2, ((1 - v.y) * H) / 2];
  });
  const target = [
    [0, 0],
    [W, 0],
    [W, H],
    [0, H],
  ];
  // Keep the actor and her monitor in register while the page takes over.
  const still = texture.image;
  still.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:12;pointer-events:none';
  wall.append(still);
  wall.style.transformOrigin = '0 0';
  wall.style.zIndex = '2';
  const frames = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40,
      k = t * t * (3 - 2 * t);
    return {
      transform: quad(
        source.map((a, j) => a.map((v, d) => v + (target[j][d] - v) * k)),
        W,
        H,
      ),
    };
  });
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 980;
  const move = wall.animate(frames, { duration });
  still.animate(
    [{ opacity: 1, offset: 0 }, { opacity: 1, offset: 0.24 }, { opacity: 0, offset: 0.88 }, { opacity: 0 }],
    { duration, fill: 'forwards' },
  );
  await move.finished;
  still.remove();
  wall.style.transformOrigin = '';
}

// A thumbnail is a small viewport onto the same page. Expand that exact
// crop, preserving the text, the caret and the scroll position under it.
export function rememberCrop(view, previous) {
  // Keep the old surface under the one expanding from its preview. A
  // compositor-only copy has no controls, event handlers or character state.
  const old = previous.page;
  const base = old.getBoundingClientRect();
  const still = document.createElement('div');
  still.className = 'departure';
  still.inert = true;
  still.setAttribute('aria-hidden', 'true');
  const copy = previous.paper.cloneNode(true);
  still.append(copy);
  still.style.cssText =
    'pointer-events:none;position:fixed;z-index:4;left:' +
    base.left +
    'px;top:' +
    base.top +
    'px;width:' +
    base.width +
    'px;height:' +
    base.height +
    'px';
  copy.style.cssText = 'width:100%;height:100%';
  copy.querySelector('canvas').getContext('2d').drawImage(old.querySelector('canvas'), 0, 0);
  document.querySelector('#wall').append(still);
  copy.querySelector('.log').scrollTop = previous.paper.querySelector('.log').scrollTop;

  const frame = view.page.getBoundingClientRect(),
    paper = view.paper.getBoundingClientRect();
  const label = view.page.querySelector('.swap span').getBoundingClientRect();
  return { frame, paper, top: label.bottom, still };
}
export function expandView(view, before) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    before.still.remove();
    return;
  }
  const { frame, paper, top } = before;
  const end = view.page.getBoundingClientRect();
  const sx = paper.width / end.width,
    sy = paper.height / end.height;
  const edges = [
    (top - paper.top) / sy,
    (paper.right - frame.right) / sx,
    (paper.bottom - frame.bottom) / sy,
    (frame.left - paper.left) / sx,
  ];
  const transform =
    'translate(' +
    (paper.left - end.left) +
    'px,' +
    (paper.top - end.top) +
    'px) scale(' +
    sx +
    ',' +
    sy +
    ')';
  view.page.getAnimations().forEach((a) => a.cancel());
  const entering = view.page.animate(
    [
      {
        transform,
        clipPath: 'inset(' + edges.map((x) => Math.max(0, x) + 'px').join(' ') + ' round 9px)',
        zIndex: 7,
      },
      { transform: 'translate(0px,0px) scale(1,1)', clipPath: 'inset(0px round 9px)', zIndex: 7 },
    ],
    { duration: 360, easing: 'cubic-bezier(.2,.72,.23,1)' },
  );
  entering.oncancel = entering.onfinish = () => before.still.remove();
}
