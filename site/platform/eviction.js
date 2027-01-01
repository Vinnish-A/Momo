// 只管当前播放器。房管移人不会调用主线的 leave / return，也不会关闭寞寞的小窗。
const {story, desktop, desktopPlatform, store} = parent.WW;
const rule = () => story.current?.room.moli;
export const offAir = id => store.get('nmOffAir', []).includes(id);

// 同一间内切镜、连发都不重启。换台撤掉未完成的演出。
export function audience(id, {stage, mixer, post, black, home}) {
  let timer, scene, waiting, reacted, sent;
  const queue = (ms, act) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!rule()) return stop();
      if (desktop.atDoor) return atDoor();
      act();
    }, ms);
  };
  function stop() {
    clearTimeout(timer);
    if (reacted) stage()?.reject(false);
    if (scene) { mixer.reject(null); black(false); }
    waiting = reacted = sent = false;
    scene = null;
  }
  function atDoor() {
    // 倒影出现前撤掉普通房的反应。已经黑屏的房不能重新开播。
    if (scene && offAir(id)) home();
    else stop();
  }
  function look() {
    const channel = stage();
    if (reacted || !channel || !scene.lines.length) return;
    channel.reject(true);
    reacted = true;
    mixer.reject(id);
  }
  function finish() {
    if (scene.lines.length && !store.get('nmReplied')) store.set('nmRejected', true);
    home(scene.removed);
  }
  function dark() {
    store.set('nmOffAir', [...store.get('nmOffAir', []), id]);
    if (scene.lines.length) mixer.reject('offline');
    black(true);
  }
  function lastWord() {
    dark();
    queue(620, () => {
      post(scene.lines.at(-1));
      queue(1480, finish);
    });
  }
  function speak(index) {
    const line = scene.lines[index];
    post(line);
    if (scene.retry && index===2) {
      // 青禾留时间让玩家摘牌试一次。回话只能来自她确实看到的下一条消息。
      waiting = true;
      queue(5300, () => { waiting=false; lastWord(); });
    } else if (index+1 < scene.lines.length) {
      const beat = id==='game' ? 870 : id==='sing' ? 1370 : 1150;
      queue(beat + (line.text.length>10 ? 410 : 0), () => speak(index+1));
    } else if (scene.offline) {
      queue(1250, () => { dark(); queue(670, finish); });
    } else queue(1480, finish);
  }
  function start() {
    if (scene || !rule() || desktop.atDoor) return;
    scene = rule().rooms[id];
    if (!scene) return;
    if (!scene.lines.length) {
      queue(3400, () => { dark(); queue(670, finish); });
      return;
    }
    look();
    queue(id==='game' ? 430 : 760, () => speak(0));
  }
  function ready() {
    if (scene) return look();
    const trigger = rule()?.trigger;
    if (!trigger || desktop.atDoor) return;
    if (sent) return start();
    if (trigger==='linger') queue(5500, () => { if (desktopPlatform.moli()) start(); });
    if (trigger==='enter' || trigger==='shutdown') queue(1100, start);
  }
  function message(badge) {
    if (!badge || desktop.atDoor) return;
    sent = true;
    if (waiting) {
      waiting = false;
      queue(600, () => {
        post(scene.retry);
        queue(1280, lastWord);
      });
    } else if (stage()) start();
  }
  return {ready, message, stop, atDoor, get busy(){return !!scene;}};
}
