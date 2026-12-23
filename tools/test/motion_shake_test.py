"""Live room: nothing on her shakes.

Steps the real live stage frame by frame, projects hands, elbows, phone, pen and head to the screen (1280 px wide) and
looks for two faults (each move plays to its end, as in the room): back-and-forth several times inside 0.4 s, and a jump that lasts one frame. Moves that are meant
to be quick (twirling the pen, shaking a tired hand, erasing) are left out.
Usage: motion_shake_test.py [clip,clip,...]
"""
import sys

from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server

CLIPS = ("chin_rest chin_rest_read think_pen_chin look_window_long rub_eyes rub_neck rub_temple yawn_cover yawn_stifle "
         "sip_read sip hold_mug check_cup page_back_q page_turn underline lean_in stretch_far stretch_side tuck_hidden "
         "hair_tuck cough_cover shh_finger type_long").split()
SHAKE, JUMP = 5.0, 7.0  # px
ELBOW = 10.0  # an elbow bows a little while the hand sweeps across the desk

SET=r"""async()=>{await WW.ui.ready;WW.ui.launcher.close();const {createStage}=await import('./js/stage/stage.js');window.THREE=await import('/motions/vendor/three/three.module.js');
 const s=WW.stage=await createStage(document.querySelector('#stage-host'),{lighting:'night',mode:'live',warm:false,idle:false,pixelRatio:1,seed:7});WW.ui.live.loading(false);s._manual(true);
 s.renderer.render=()=>{};const rig=s._rig,v=new THREE.Vector3();
 const P={head:()=>rig.headWorld(new THREE.Vector3(0,.062,.075)),chest:()=>rig.nb('upperChest').getWorldPosition(new THREE.Vector3()),Lhand:()=>rig.nb('leftHand').getWorldPosition(new THREE.Vector3()),Rhand:()=>rig.nb('rightHand').getWorldPosition(new THREE.Vector3()),
  Lelb:()=>rig.nb('leftLowerArm').getWorldPosition(new THREE.Vector3()),Relb:()=>rig.nb('rightLowerArm').getWorldPosition(new THREE.Vector3()),Ltip:()=>rig.nb('leftMiddleDistal').getWorldPosition(new THREE.Vector3()),Rtip:()=>rig.nb('rightMiddleDistal').getWorldPosition(new THREE.Vector3()),
  phone:()=>rig.phone.localToWorld(new THREE.Vector3(.03,.07,0)),phone2:()=>rig.phone.localToWorld(new THREE.Vector3(-.03,-.07,0)),pen:()=>rig.pen.localToWorld(new THREE.Vector3(0,.07,0)),pentip:()=>rig.pen.localToWorld(new THREE.Vector3(0,-.07,0))};
 window.snap=()=>{const o={};for(const k in P){v.copy(P[k]()).project(s.camera);o[k]=[+(v.x*640).toFixed(3),+(v.y*360).toFixed(3)]}return o};
 window.dts=(m)=>{let i=0;return()=>m==='60'?1/60:m==='30'?1/30:m==='irr'?[.016,.019,.034,.012,.05,.017,.016,.022][i++%8]:1/m};
 window.run=(sec,m)=>{const d=dts(m),T=[];let t=0;while(t<sec){const x=d();s._advance(x,x);t+=x;T.push([+t.toFixed(4),snap()])}return T}}"""


def shake(T):
    """per point: worst back-and-forth inside 0.4 s = travelled path minus net move, counting only reversals"""
    out={}
    for k in T[0][1]:
        for ax in (0,1):
            x=[r[1][k][ax] for r in T]; t=[r[0] for r in T]
            # turning points
            ex=[0]
            for i in range(1,len(x)-1):
                if (x[i]-x[i-1])*(x[i+1]-x[i])<0: ex.append(i)
            ex.append(len(x)-1)
            best=(0,0,0)
            for a in range(len(ex)):
                n=0;amp=[]
                for b in range(a+1,len(ex)):
                    if t[ex[b]]-t[ex[a]]>.4: break
                    amp.append(abs(x[ex[b]]-x[ex[b-1]]))
                if len(amp)>=3:
                    m=sorted(amp)[-3]   # third largest swing: a real shake needs several
                    if m>best[0]: best=(round(m,2),round(t[ex[a]],2),len(amp))
            # one-frame pops: step far above both neighbours
            pop=(0,0)
            for i in range(2,len(x)-1):
                d0,d1,d2=[(x[j]-x[j-1])/max(1e-3,t[j]-t[j-1])/60 for j in (i-1,i,i+1)]
                p=min(abs(d1-d0),abs(d1-d2)) if (d1-d0)*(d1-d2)>0 else 0
                if p>pop[0]: pop=(round(p,2),round(t[i],2))
            o=out.setdefault(k,{'shake':(0,0,0),'pop':(0,0)})
            if best>tuple(o['shake']): o['shake']=best
            if pop>tuple(o['pop']): o['pop']=pop
    return out


def main():
    clips = sys.argv[1].split(",") if len(sys.argv) > 1 else CLIPS
    bad, worst = [], [0, 0]
    with run_live_server() as base, sync_playwright() as pw:
        b = pw.chromium.launch(args=["--enable-unsafe-swiftshader"])
        g = b.new_page(viewport={"width": 1280, "height": 820})
        errors = []
        g.on("pageerror", lambda e: errors.append(str(e)))
        g.route("**/js/main.js", lambda r: r.fulfill(content_type="text/javascript", body="WW.lightNow=()=>'night';"))
        g.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded")
        g.evaluate(SET)
        g.evaluate("run(3,'60')")
        runs = g.evaluate("""() => { const p = WW.stage._perf, o = {}; p.phonePick(); o.phone_pick = run(2.4, '60'); p.phoneScroll({ms: 9000});
            o.phone_scroll = run(4, '60'); p.phonePut(); o.phone_put = run(2, '60'); return o; }""")
        for n in clips:
            runs[n] = g.evaluate("""n => { const p = WW.stage._perf; WW.stage.play(n, {force: true, now: true}); const on = () => [p.layers.body?.name, p.layers.head?.name].includes(n);
                let T = run(.5, '60'), t = .5, began = on(); const more = () => { const at = T.at(-1)[0]; T = T.concat(run(.5, '60').map(([x, v]) => [x + at, v])); t += .5; };
                while (!began && t < 5) { more(); began = on(); } if (!began) throw Error(n + ' never began');
                while (on() && t < 14) more(); return T; }""", n)
        # 第五幕：推倒笔筒、托腮伸手、爬过来要笔，再接玩家递回来的笔。递得快时她还托着腮
        for n in () if len(sys.argv) > 1 else ("reconnect_cold_snatch_insert", "patronizing_retrieve_pen"):
            for early in (True, False):
                runs[f"{n}, {'early' if early else 'late'}"] = g.evaluate("""([n, early]) => { const s = WW.stage;
                    s.play('tease_tip_pen_holder', {force: true, dropHeroOffscreen: true}); run(4.6, '60'); s.play('chin_rest', {force: true, askPen: true}); run(early ? 4 : 15.2, '60');
                    if (!early) { s.play('ib_blackout_crawl_demand_pen', {force: true, holdEnd: true}); run(4.6, '60'); }
                    s.cancelClip('chin_rest'); s.cancelClip('ib_blackout_crawl_demand_pen'); s.setIbCrawlMode(false);
                    s.play(n, {force: true, clearIbHold: true}); const T = run(4.3, '60'); run(1, '60'); return T; }""", [n, early])
        # 喊「救我」：坐着就起身走到边框；探在窗外就黑一下切过去（黑的那 0.74 秒不量）
        for way in () if len(sys.argv) > 1 else ("seat", "window"):
            runs["ib_spot_escape_brace_frame_exit " + way] = g.evaluate("""way => { const s = WW.stage; s.setIbCrawlMode(false, {snap: true}); run(1, '60');
                s.play('tease_tip_pen_holder', {force: true, dropHeroOffscreen: true}); run(4.6, '60'); s.play('chin_rest', {force: true, askPen: true}); run(way === 'seat' ? 4 : 15.2, '60');
                if (way === 'window') { s.play('ib_blackout_crawl_demand_pen', {force: true, holdEnd: true}); run(4.4, '60'); }
                s.playIbFrameBraceExit({from: way}); if (way === 'window') run(.8, '60'); const T = run(way === 'seat' ? 5.9 : 2.4, '60'); run(1, '60');
                if (!s.walkedOut) throw Error('she came back'); s.setIbCrawlMode(false, {snap: true}); return T; }""", way)
        b.close()
    for n, T in runs.items():
        for part, v in shake(T).items():
            if ", " in n and part.endswith("tip"): continue  # 抢笔时手本来就快，指尖甩一下是对的；只看手腕、手肘和头
            worst = [max(worst[0], v["shake"][0]), max(worst[1], v["pop"][0])]
            if v["shake"][0] > (ELBOW if part.endswith("elb") else SHAKE): bad.append((n, part, "shakes", v["shake"]))
            if v["pop"][0] > JUMP: bad.append((n, part, "jumps", v["pop"]))
    assert not errors, errors[:3]
    assert not bad, bad
    print(f"PASS {len(runs)} moves; worst shake {worst[0]} px, worst one-frame jump {worst[1]} px")


if __name__ == "__main__":
    main()
