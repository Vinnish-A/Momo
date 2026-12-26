"""Real rest-to-chat transitions in the live room and in the Motions preview."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch
from motion_shake_test import SET

CHECK = """async () => {
    const s=WW.stage, p=s.performer, rig=s.rig;
    const advance=t=>s._advance(t,1/60);
    const {DESK_REST_CLIPS}=await import('/motions/motions/desk_rest.js');
    s.mode('break');
    const max={};
    for (const {name} of DESK_REST_CLIPS) {
        s.idle(false); p.recover(); advance(.5);
        const rest=s.play(name,{now:true,force:true});
        advance(name==='rest_doze_drop'?15:name==='rest_face_down'?11:8);
        if(p.layers.body?.name!==name) throw Error(name+' did not start');
        const first=p.layers.body;
        first.fromIdle=true;
        const pending=s.prepareReply(), order=s.riseForOrder();
        const motion=run(5.3,'60');
        if(!(await rest).done || !(await order).done) throw Error(name+' cut short');
        const done=await pending;
        if(!p.replyDepth || p.layers.body || p.typer.on) throw Error(name+' wrong handoff');
        s.idle(true); advance(.9);
        if(p.layers.body) throw Error(name+' lay back down before typing');
        s.typing(true);
        motion.push(...run(.9,'60'));
        if(!p.typer.on || rig.phoneState!=='rest') throw Error(name+' hands busy');
        if(rig.mugRest.pos.distanceTo(new THREE.Vector3(s.config.mug.x,s.config.desk.top,s.config.mug.z))>.004)
            throw Error(name+' cup not returned');
        for(const key of ['head','Lhand','Rhand']) {
            const step=Math.max(...motion.slice(1).map(([,a],i)=>Math.hypot(...a[key].map((x,j)=>x-motion[i][1][key][j]))));
            if(step>26) throw Error(name+' '+key+' jump '+step);
            max[key]=Math.max(max[key]||0,step);
        }
        s.typing(false); done(); advance(1.2);
        if(p.replyDepth || !p.layers.body?.fromIdle) throw Error(name+' idle never resumed');
    }
    s.idle(false); p.recover(); advance(.6);
    const phone=s.play('act1_rest_phone',{now:true,force:true});
    advance(7);
    s.typing(true); advance(1);
    if(rig.phoneState!=='held' || p.typer.on) throw Error('phone dropped');
    advance(11);
    if(!(await phone).done || !p.typer.on || rig.phoneState!=='rest') throw Error('phone to keyboard');
    s.typing(false); advance(1);
    const rest=s.play('rest_fold_side',{now:true,force:true});
    advance(6);
    const chat=WW.chat.herType('刚看到了',{raw:true,force:true,typingMs:1100});
    advance(.5);
    if(!p.layers.body?.params.leaving || p.typer.on) throw Error('chat skipped rise');
    advance(2.3);
    if(!(await rest).done) throw Error('chat interrupted rest');
    await new Promise(resolve=>setTimeout(resolve,680));
    advance(.8);
    if(!p.typer.on) throw Error('chat not typing');
    await chat;
    advance(.6);
    if(p.replyDepth || p.typer.on) throw Error('typing did not stop');
    return max;
}"""


def main():
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": 1280, "height": 820})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.route("**/js/main.js", lambda route: route.fulfill(
            content_type="text/javascript", body="WW.lightNow=()=>'night';"))
        page.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded")
        page.evaluate(SET)
        print("Live room, largest steps in px", page.evaluate(CHECK), flush=True)
        site = Path(__file__).resolve().parents[2] / "Motions" / "site"
        with ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=site)) as server:
            Thread(target=server.serve_forever,daemon=True).start()
            page.goto(f"http://127.0.0.1:{server.server_port}/?clip=rest_fold_side&paused=1")
            page.wait_for_function("Boolean(window.motionLab)")
            page.evaluate("""() => {
                const p=motionLab._preview.perf;
                motionLab.step(400,{render:false});
                if(p.layers.body?.name!=='rest_fold_side') throw Error('preview did not start');
                p.typing(true);
                motionLab.step(35,{render:false});
                if(!p.layers.body?.params.leaving) throw Error('preview skipped rise');
                // The lab stops stepping when the selected rest finishes.
                motionLab.step(210,{render:false});
                motionLab.step(65,{render:false});
                if(!p.typer.on) throw Error('preview failed to type');
            }""")
            server.shutdown()
        browser.close()
        assert not errors, errors
        print("PASS desk rests, cup, phone, direct chat, preview typing and return to idle")


if __name__ == "__main__":
    main()
