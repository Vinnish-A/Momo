"""用预览的真实追逐装配逐步推进，取样足底蒙皮、接触和伤侧。"""
from itertools import groupby
from math import dist

from playwright.sync_api import sync_playwright
from frontend_acceptance_test import run_live_server
from gpu import launch
from wraith_stairs_lunge_test import check_feet, inject


def check(clip, rows, hz):
    if clip == 'lunge':
        hits = [(i, part) for i, r in enumerate(rows) for part in r['hits']]
        assert [part for i, part in hits] == ['footL', 'footL'], hits
        front, back = (rows[i]['L'][2] for i, part in hits)
        assert front[2]-back[2] > .36
        assert max(front[1], back[1]) < .02
        return
    if clip == 'chase':
        assert [key for key, _ in groupby(r['id'] for r in rows)] == [
            'glide', 'rush', 'blackout_blink_lunge']
        check_feet(clip, rows)
        return
    assert max(r['wristL'] for r in rows if r['id'] in ('step_hop', 'heel_peek')) < -.12
    if clip == 'heel':
        assert {r['id'] for r in rows} == {'heel_peek'}
        assert all(not r['hits'] for r in rows)
        for foot in 'LR':
            toe = rows[0][foot][2]
            assert all(dist(r[foot][2], toe) < .02 for r in rows)
        assert max(r['ankle'] for r in rows) > rows[0]['ankle'] + .04
        assert min(r['hand'] for r in rows) < -.10
        assert abs(rows[-1]['ankle'] - rows[0]['ankle']) < .002
        return
    drift = check_feet(clip, rows)
    assert [key for key, _ in groupby(r['id'] for r in rows)] == ['glide','step_hop','glide']
    hops = [r for r in rows if r['id']=='step_hop']
    assert .85 < len(hops)/hz < 1.05
    # 第一个落点借自快步，最后一个落点交回快步。两端不能丢步或多响。
    hits = [(i, part) for i, r in enumerate(rows) for part in r['hits']]
    lead = hops[0]['support'][0]
    other = 'R' if lead == 'L' else 'L'
    assert len(hits) >= 7
    for (i, part), side in zip(hits, lead*2+other*2+(lead+other)*len(hits)):
        assert part == 'foot'+side, hits
        assert min(p[1] for p in rows[i][side]) <= .016
    for a, b, c in (hits[:3], hits[2:5]):
        assert b[0]-a[0] > c[0]-b[0], hits
    assert min(r['ankle'] for r in hops) < .11
    assert max(r['ankle'] for r in hops) > .34
    air = [min(p[1] for foot in 'LR' for p in r[foot]) for r in hops]
    assert max(air) > .035 and min(air) >= -.002
    assert max(r['hips'][1] for r in hops)-min(r['hips'][1] for r in hops) > .09
    print(hz, clip, len(hits), 'contacts, max drift mm', round(drift*1000, 2))


if __name__ == '__main__':
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport=dict(width=1240, height=776))
        page.route('**/preview/wraith/viewer.js*', inject)
        page.goto(base + '/preview/wraith/')
        page.wait_for_function("window.measureTrial && document.querySelector('#stage canvas[data-model=new]')")
        for hz in (20, 60):
            for clip in ('skip', 'heel', 'chase', 'lunge'):
                check(clip, page.evaluate('a=>measureTrial(...a)', [clip, hz]), hz)
        browser.close()
        print('PASS')
