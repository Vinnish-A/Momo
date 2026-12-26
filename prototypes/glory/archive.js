// Only the observed replay needs a second 3D stage. The timeline and comments
// are separate on every screen. A seek evaluates the pose at its destination.
import { createStage } from '/js/stage/stage.js';

export function archive(story) {
  const host = document.createElement('div');
  Object.assign(host.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '640px',
    height: '360px',
    pointerEvents: 'none',
  });
  const frame = document.createElement('canvas');
  frame.width = 640;
  frame.height = 360;
  const ctx = frame.getContext('2d');
  let stage,
    loading,
    owner = null,
    cue = '',
    ready = false;
  function preload() {
    if (loading) return loading;
    document.body.prepend(host);
    loading = createStage(host, { lighting: 'night', mode: 'vod', fps: 15, seed: 868 }).then((s) => {
      stage = s;
      stage.pause(!owner);
      stage.on('frame', () => {
        if (owner) {
          stage.compose(ctx);
          ready = true;
        }
      });
    });
    return loading;
  }
  function follow(view) {
    if (owner === view) return;
    owner = view;
    cue = '';
    ready = false;
    if (owner) preload();
    stage?.pause(!owner);
  }
  function render(id, pos, canvas) {
    if (!owner || owner.id !== id || !stage) return;
    const current = story.acts.findLast((a) => pos >= a.at && ['write', 'stop', 'lookPast'].includes(a.do));
    const glitch = story.acts.find((a) => a.do === 'hiccup' && a.at <= pos && pos < a.at + a.ms / 1000);
    const next = glitch
      ? 'hiccup'
      : current?.do === 'lookPast' && pos >= current.at + current.ms / 1000
        ? 'write'
        : current?.do || 'write';
    if (next !== cue) {
      cue = next;
      WW.action.frame('archive868', next, () => {
        if (glitch) stage.glitch('hiccup', glitch.ms);
        else if (next === 'stop') stage.snapStare(1900);
        else if (next === 'lookPast')
          stage.lookPast('r', Math.max(180, (current.at - pos) * 1000 + current.ms));
        else {
          stage.gaze(null);
          stage.idle(true);
        }
      });
      WW.action.endTrack('archive868', true);
    }
    if (ready) canvas.drawImage(frame, 0, 0, canvas.canvas.width, canvas.canvas.height);
  }
  return {
    preload,
    follow,
    render,
    setSpeed(rate) { stage?.setSpeed(rate); },
    quiet(pos) {
      return story.acts.some((e) => e.do === 'quiet' && pos >= e.at && pos < e.at + e.ms / 1000);
    },
  };
}
