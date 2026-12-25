"""Run registered desk rests on the live stage. Check skin clearance, chair travel and release."""
from playwright.sync_api import sync_playwright

from frontend_acceptance_test import run_live_server
from gpu import launch
from motion_shake_test import SET

CHECK = r"""async () => {
    const {DESK_REST_CLIPS, leaveDeskRest} = await import('/motions/motions/desk_rest.js');
    const s = WW.stage, p = s.performer, r = s.rig, desk = s.config.desk;
    const v = new THREE.Vector3(), skin = [];
    r.vrm.scene.traverse(m => {
        if (!m.isSkinnedMesh || !/^(Body|Face)_00_SKIN/.test([].concat(m.material)[0].name)) return;
        const {skinIndex, skinWeight} = m.geometry.attributes;
        const ids = [...new Set(m.geometry.index.array)].filter(i => {
            for (let j = 0; j < 4; j++) {
                const b = m.skeleton.bones[skinIndex.getComponent(i, j)];
                if (skinWeight.getComponent(i, j) > .25 && /Hand|Arm|Thumb|Index|Middle|Ring|Little|Head/.test(b.name)) return true;
            }
            return false;
        });
        skin.push({m, ids});
    });
    function clearance(near) {
        let mm = Infinity;
        for (const {m, ids} of skin) for (const i of ids) {
            m.getVertexPosition(i, v);
            v.applyMatrix4(m.matrixWorld);
            if ((!near || v.distanceTo(near) < .045) && v.z > desk.front - desk.depth && v.z < desk.front)
                mm = Math.min(mm, 1000 * (v.y - desk.top));
        }
        return mm === Infinity ? null : Math.round(mm);
    }
    const advance = t => s._advance(t, 1/60);
    const layers = () => s.host.querySelectorAll('canvas[data-rest-chair]').length;
    const base = layers(), results = {};
    for (const {name} of DESK_REST_CLIPS) {
        p.recover();
        advance(.6);
        s.play(name, {now:true, force:true});
        const hold = {rest_doze_drop:14, rest_face_down:10, rest_stretch_melt:7}[name] || 6;
        const readings = [];
        function checkElbows() {
            if (name !== 'rest_lean_back') return;
            for (const side of ['left', 'right']) {
                const shoulder = r.nb(side + 'UpperArm').getWorldPosition(v).y;
                const wristX = Math.abs(r.nb(side + 'Hand').getWorldPosition(v).x);
                const elbow = r.nb(side + 'LowerArm').getWorldPosition(v);
                // A raised elbow flaring outside the wrist is the wing pose. A hand swinging
                // back onto the desk can pass outside its elbow without flaring.
                if (shoulder - elbow.y < .12 && Math.abs(elbow.x) > wristX)
                    throw Error(side + ' elbow flared at ' + p.time);
            }
        }
        for (let i = 0; i < hold * 5; i++) {
            advance(.2);
            checkElbows();
            readings.push(clearance());
        }
        const angle = p._restAfter.yaw.x, travel = p._restAfter.travel.x;
        const elbows = ['left','right'].map(side =>
            clearance(r.nb(side + 'LowerArm').getWorldPosition(new THREE.Vector3())));
        const drop = -r.s.hip.x.y;
        const pitch = () => Math.asin(-new THREE.Vector3(0,0,1)
            .applyQuaternion(r.nb('head').getWorldQuaternion(new THREE.Quaternion())).y) * 180 / Math.PI;
        const head = [];
        if (layers() !== base + 1) throw Error(name + ' chair layer missing');
        if (!leaveDeskRest(p)) throw Error(name + ' never started');
        for (let i = 0; i < 30; i++) {
            for (let j = 0; j < 2; j++) {
                advance(.1);
                head.push(pitch());
            }
            checkElbows();
            readings.push(clearance());
        }
        if (layers() !== base || p._restAfter) throw Error(name + ' did not release');
        if (r.mugRest.pos.distanceTo(new THREE.Vector3(s.config.mug.x, desk.top, s.config.mug.z)) > .004)
            throw Error(name + ' mug left away from coaster');
        results[name] = {angle, readings, hold, elbows, drop, head, travel};
    }
    s.play('rest_reach_doodle', {now:true, force:true});
    advance(1.3);
    s.play('write', {now:true, force:true});
    advance(2);
    if (layers() !== base || p._restAfter) throw Error('chair left behind on interrupt');
    // Real idle scheduling, the double, a paid action and the break bell.
    await WW.action.ready;
    const story = WW.story;
    WW.story = {current: {absent:true}};
    p.recover(); s.idle(true); s.mode('break');
    advance(.5);
    if (p.layers.body) throw Error('double started an idle clip');
    WW.story = story;
    const resting = () => p.layers.body?.fromIdle && p.layers.body.name.startsWith('rest_');
    advance(3);
    if (!resting()) throw Error('no rest on break: ' + p.layers.body?.name);
    const first = p.layers.body;
    if (first.dur < 30) throw Error('short rest');
    advance(first.dur - first.t + 1);
    if (!resting() || first.name === p.layers.body.name) throw Error('rest rotation failed');
    advance(5);
    const order = WW.action.perform('rub_eyes', {paid:true});
    if (!p.layers.body?.params.leave) throw Error('order skipped rising');
    for (let i = 0; i < 60 && resting(); i++) { advance(.1); await Promise.resolve(); }
    if (p.layers.body?.name !== 'rub_eyes') throw Error('order missing: ' + p.layers.body?.name);
    advance(8);
    if (!(await order).done || !resting()) throw Error('did not rest after order');
    advance(5);
    s.mode('study'); s.resumeWriting();
    if (!p.layers.body?.params.leave) throw Error('bell skipped rising');
    advance(6);
    if (resting() || p._restAfter || layers() !== base) throw Error('break did not end');
    // Scripted first break stays outside the idle rotation. Check the actual phone and eyes.
    s.idle(false); p.recover(); advance(.6);
    let asked=0;
    const off=p.on('motionCue',e=>{
        if(e.phase==='reading_phone' && r.phoneState==='held' && r.s.hinge.x>.5) asked++;
    });
    const phone=WW.action.perform('act1_rest_phone');
    advance(8);
    if(r.phoneState!=='held' || r.phone.position.y<desk.top+.08) throw Error('phone not lifted');
    const gap=clearance();
    if(gap< -8) throw Error('phone rest desk clearance '+gap);
    advance(11); off();
    if(!(await phone).done || asked!==1 || r.phoneState!=='rest' ||
        r.phone.position.distanceTo(r.phoneRest.pos)>.003) throw Error('phone handoff '+asked);
    // 把蒙皮后的顶点变到笔筒坐标系。扶正和推回都应接近外壁，不能从筒中穿过。
    const {HOLDER_R,HOLDER_H}=await import('/motions/fixtures/pen-holder-prop.js');
    const prop=r._sharedPenHolderProp, inverse=new THREE.Matrix4();
    function wallGap() {
        let gap=Infinity;
        inverse.copy(prop.holder.matrixWorld).invert();
        for(const {m,ids} of skin) for(const i of ids) {
            m.getVertexPosition(i,v);
            v.applyMatrix4(m.matrixWorld).applyMatrix4(inverse);
            gap=Math.min(gap,Math.max(Math.hypot(v.x,v.z)-HOLDER_R, -v.y, v.y-HOLDER_H));
        }
        return gap;
    }
    for(const fps of [60,30,15]){
        p.recover(); prop.resetUpright(); advance(.6);
        const dt=1/fps;
        const phone=s.play('act1_rest_phone',{now:true,force:true});
        const arm=new THREE.Line3(), nearest=new THREE.Vector3();
        let cheek=Infinity;
        for(let frame=0;frame<18*fps;frame++){
            s._advance(dt,dt);
            const b=p.layers.body;
            if(b?.name!=='act1_rest_phone') continue;
            // 右肘要撑在肩外侧，收回肩膀正前方时上臂会顶穿袖口。
            if(b.t>4 && b.t<12.5) {
                const shoulder=r.nb('rightUpperArm').getWorldPosition(v).x;
                const elbow=r.nb('rightLowerArm').getWorldPosition(v);
                if(shoulder-elbow.x<.13 || Math.abs(elbow.y-desk.top-.03)>.006)
                    throw Error('phone sleeve support '+[fps,b.t,shoulder,elbow.x,elbow.y]);
            }
            if(b.t>13 && b.t<14.2 || b.t>3 && b.t<4) {
                r.nb('rightHand').getWorldPosition(arm.start);
                r.nb('rightLowerArm').getWorldPosition(arm.end);
                for(const {m,ids} of skin) {
                    if(![].concat(m.material)[0].name.startsWith('Face')) continue;
                    for(const i of ids){
                        m.getVertexPosition(i,v); v.applyMatrix4(m.matrixWorld);
                        cheek=Math.min(cheek,v.distanceTo(arm.closestPointToPoint(v,true,nearest)));
                    }
                }
            }
            if(b.t>.35 && (b.t<3.5 || b.t>12 && b.t<15.35) && clearance() < -4)
                throw Error('phone fingers below desk '+[fps,b.t]);
        }
        if(!(await phone).done || !(cheek>.025 && cheek<.065)) throw Error('chin on arm '+[fps,cheek]);
        const knock=s.play('act1_return_knock_holder_spill',{now:true,force:true});
        advance(7);
        if(!(await knock).done) throw Error('knock incomplete');
        const pick=s.play('upright_holder_pick_one_by_one',{now:true,force:true,leaveHeroOffscreen:true});
        let liftGap=Infinity, pushGap=Infinity;
        for(let frame=0;frame<9*fps;frame++){
            s._advance(dt,dt);
            const b=p.layers.body;
            if(b?.name!=='upright_holder_pick_one_by_one') break;
            const gap=wallGap();
            if(gap<-.001) throw Error('hand inside holder '+[fps,b.t,gap]);
            if(b.t<1.7) liftGap=Math.min(liftGap,gap);
            if(b.t>6.8) pushGap=Math.min(pushGap,gap);
        }
        if(!(await pick).done || Math.max(liftGap,pushGap)>.006)
            throw Error('missed holder '+[fps,liftGap,pushGap]);
    }
    prop.resetUpright();
    const shake=WW.action.perform('shake_head');
    const gaze=[];
    for(let i=0;i<180;i++){
        advance(1/60);
        const t=p.layers.head?.t;
        if(t>.45 && t<1.8){
            const q=r.nb('leftEye').getWorldQuaternion(new THREE.Quaternion());
            gaze.push(v.set(0,0,1).applyQuaternion(q).x);
            if(Math.abs(r.s.ey.x)>.16) throw Error('iris turned too far');
        }
    }
    if(!(await shake).done || Math.max(...gaze)<.15 || Math.min(...gaze)>-.15)
        throw Error('fixed stare during shake');
    return results;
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
        results = page.evaluate(CHECK)
        browser.close()
    assert not errors, errors
    assert len(results) == 9
    for name, row in results.items():
        assert row["travel"] > .06, (name, row["travel"])
        # The last second of the rise and the handoff back to writing.
        end = 45 if name == "rest_cup_close" else 28 if name == "rest_lean_back" else 25
        pitch = row["head"][end - 10:end + 6]
        assert max(a - b for a, b in zip(pitch, pitch[1:])) < 5, (name, pitch)
        # Include entry and the supported push up. The writing pose takes over after that.
        samples = row["readings"][:row["hold"] * 5 + 6]
        contact = [x for x in samples if x is not None]
        assert contact and min(contact) >= -8, (name, samples)
        if name != "rest_lean_back":
            assert row["travel"] > .18 and abs(row["drop"]) < .02, (name, row["travel"], row["drop"])
            assert all(x is not None and -1 <= x <= 4 for x in row["elbows"]), (name, row["elbows"])
            assert min(samples[row["hold"] * 5 - 4:row["hold"] * 5]) >= 0, (name, samples)
    assert results["rest_reach_doodle"]["angle"] < results["rest_fold_side"]["angle"] < 0
    assert abs(results["rest_chin_hands"]["angle"]) < .08
    print("PASS 9 desk rests, chair, elbows, head, cup, interruption, idle rotation, order, bell, phone and head shake")


if __name__ == "__main__":
    main()
