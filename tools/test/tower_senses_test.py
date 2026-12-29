"""Check the real corridor renderer and door-listen dispatch on both story routes."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
from gpu import launch
from frontend_acceptance_test import run_live_server


def writer(page):
    """假房间里写题的人：推门以后停笔、慢慢转，背过身去就停在半张脸，回头看他才来最后一下。"""
    away, seen = page.evaluate("""() => {
      const l=tongzilouLab, w=l.writerRooms().find(w=>w.decoy), me=()=>l.writerRooms().find(r=>r.code===w.code);
      const stand=turn=>l.setPose({x:w.x,z:w.z-w.dirZ*.35,y:w.y,floor:w.floor,zone:'corridor',pitch:-.2,
        yaw:Math.atan2(w.x-w.at[0],w.z-w.dirZ*.35-w.at[2])+turn});
      stand(0); l.step(90,null,true); const wrote=foley().filter(k=>k==='pen_scribble_frantic').length;
      l.openDoor(w.code,1.34); stand(Math.PI); l.step(60*12,null,true);
      const away={wrote,snap:me().snap,t:me().t,hit:foley().includes('scream_hit')};
      stand(0); l.step(60*2,null,true);
      return [away,{snap:me().snap,hit:foley().includes('scream_hit')}];
    }""")
    print("writer", away, seen, flush=True)
    assert away["wrote"] and away["t"] > 6 and away["snap"] < 0 and not away["hit"]
    assert seen["snap"] >= 0 and seen["hit"]


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        for reverse in (False, True):
            page = browser.new_page(viewport={"width": 960, "height": 540})
            page.set_default_timeout(120000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))

            def observe(route):
                response = route.fetch()
                body = response.text().replace("window.tongzilouLab = {", """
                    const listen = audio.playDoorListenCue.bind(audio);
                    let lastCue;
                    audio.playDoorListenCue = kind => { lastCue=kind; listen(kind); };
                    window.foley = () => audio.eventLog.map(e => e.key);
                    window.readPen = () => {
                      const {penGroup:pen}=dualFpv;
                      pen.updateWorldMatrix(true,false);
                      const emit=pen.children.filter(c=>c.material?.emissive?.getHex());
                      return {pose:pen.matrixWorld.toArray(),light:emit.map(c=>c.material.emissiveIntensity),
                        hue:emit[0].material.emissive.getHex(),
                        spill:pen.children.find(c=>c.isPointLight).intensity};
                    };
                    window.checkClosed = code => {
                      const r=roomsByCode.get(code), real=state.trueTargetRoom;
                      if (worldGroup.getObjectByName('door-seam') || !real.voidPlane.visible ||
                          !r.voidPlane.visible || r.peepEyeMat.opacity !== 0)
                        throw Error('door visual cue '+code);
                      // 门外物架按楼层和房号分布，检查门牌本身有无第二层贴片。
                      const plate=r.doorPivot.parent.children.filter(m=>m.geometry?.type==='PlaneGeometry'
                        && Math.abs(m.position.y-2.23)<.15 && Math.abs(m.position.x)<.2);
                      if (plate.length!==1 || plate[0].geometry.parameters.width!==.23)
                        throw Error('extra door overlay '+code);
                      for (const key of ['fluorescent_flicker_loop','rain_behind_door_loop','pen_scribble_frantic'])
                        if (audio.activeLoops[key]) throw Error('unrequested loop '+key);
                      if (voiceLights.some(v=>v.doorFlicker)) throw Error('unrequested door lighting');
                      updateMinimalDiegeticFocus(1/60);
                      const text=document.getElementById('diegetic-hint').textContent;
                      if (!text.startsWith(code) || text.includes('█')) throw Error('different hint '+text);
                      return text.slice(code.length);
                    };
                    window.readDoor = () => {
                      return [state.penGlow,lastCue];
                    };
                    window.tongzilouLab = {""")
                route.fulfill(response=response, body=body)

            page.route("**/dev/tongzilou.html?*", observe)
            page.goto(base + f"/dev/tongzilou.html?dev&paused=1&seed=77&room=0505&exited=27&shortcut={int(reverse)}")
            page.wait_for_function("!!window.tongzilouLab")
            page.evaluate("""async () => {
              const l=window.tongzilouLab;
              await l.whenAssetsReady();
              l.submitKeypadCode(l.getState().keypadCode);
              l.step(60,{},true);
              const room=l.getRoomByCode(l.getState().trueTargetCode);
              const trap=Array.from({length:16},(_,i)=>l.getRoomByCode(String(100*room.floor+i+1).padStart(4,'0')))
                .find(r=>r.isAdjacentTrueDecoy && r.side===room.side);
              window.visit = name => {
                const a=name==='trap'?trap:room, far=name==='far';
                const x=far?a.x-Math.sign(a.x)*12:name==='near'?a.x-Math.sign(a.x)*2:a.x;
                const yaw=name==='pass'?Math.PI/2:a.z<0?0:Math.PI;
                l.setPose({x,z:0,y:a.y,floor:a.floor,yaw,pitch:-.09,zone:'corridor'});
                l.step(120,{},true);
                const first=readPen();
                for(let i=0;i<36;i++){
                  l.step(1,{},i<35);
                  const next=readPen();
                  if(first.pose.some((v,j)=>Math.abs(v-next.pose[j])>1e-6)) throw Error('idle wobble '+name);
                  if(first.light.some((v,j)=>v!==next.light[j])) throw Error('light pulse '+name);
                }
                if(name==='real'||name==='trap'){
                  first.hint=checkClosed(a.code);
                  l.listenFocusedDoor();
                  checkClosed(a.code);
                }
                return [l.getState().reverseSenseActive, ...readDoor(), first];
              };
            }""")
            for name in ("far", "near", "pass", "real", "trap", "far"):
                active, pen, cue, visual = page.evaluate("name=>visit(name)", name)
                print(reverse, name, active, pen, cue, flush=True)
                if folder := os.getenv("TOWER_SHOTS"):
                    page.screenshot(path=Path(folder) / f"{int(reverse)}-{name}.jpg")
                assert active == reverse
                assert visual["light"]
                lit = name == "trap" or (name == "real" and not reverse)
                if lit:
                    cooler = name == "trap" and not reverse
                    assert abs(pen-(.88 if cooler else 1)) < .001
                    assert visual["hue"] == (0xcf9f50 if cooler else 0xd99b38)
                    assert 0 < visual["spill"] <= .002
                    assert all(0 < value <= .22 for value in visual["light"])
                else:
                    assert pen == visual["spill"] == 0
                    assert not any(visual["light"])
                if name == "real":
                    hint = visual["hint"]
                    assert cue == ("cold_silent" if reverse else "true_target")
                if name == "trap":
                    assert visual["hint"] == hint
                    assert cue == ("true_target" if reverse else "trap")
            if not reverse:
                writer(page)
            assert not errors, errors
            page.close()
        browser.close()


if __name__ == "__main__":
    main()
