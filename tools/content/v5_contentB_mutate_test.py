# Mutation test: each mutation must make validate.py fail.
import json, subprocess, shutil, os, copy
B = '/tmp/claude-1000/s/392772545761/scratchpad/contentB'
src = B + '/out'
base = json.load(open(src + '/vods.json', encoding='utf-8'))

def vod(d, vid): return next(v for v in d['vods'] if v['id'] == vid)

MUT = {
    'ayou_after_vanish': lambda d: vod(d, 'd0656')['replay'].append({'t': 60, 'user': '阿柚', 'text': '主播好', 'kind': 'viewer'}),
    'tilde_in_D': lambda d: vod(d, 'd1030')['pool']['雾雾'].append('好～'),
    'nie_in_C': lambda d: vod(d, 'd0868')['pool']['雾雾'].append('好难捏'),
    'space_in_D_viewer': lambda d: vod(d, 'd1024')['pool']['芝士焗饭'].append('好家伙 又一套'),
    'cheese_before_join': lambda d: vod(d, 'd0869')['replay'].append({'t': 60, 'user': '芝士焗饭', 'text': '来了', 'kind': 'viewer'}),
    'banned_word': lambda d: vod(d, 'd1029')['pool']['雾雾'].append('收到'),
    'wrong_desc': lambda d: vod(d, 'd0413').__setitem__('desc', '今天橘子汽水没来'),
    'period_in_C': lambda d: vod(d, 'd0671')['pool']['雾雾'].append('好。'),
    'yehang_talks': lambda d: vod(d, 'd1019')['pool']['夜航'].append('晚上好'),
    'xiaolin_comments_own_last': lambda d: vod(d, 'd0868')['comments'].append({'at': '1:00', 'user': '小林', 'text': '好耶'}),
}
fails = 0
for name, fn in MUT.items():
    d = copy.deepcopy(base); fn(d)
    tmp = B + '/mut'
    shutil.rmtree(tmp, ignore_errors=True); shutil.copytree(src, tmp)
    json.dump(d, open(tmp + '/vods.json', 'w', encoding='utf-8'), ensure_ascii=False)
    r = subprocess.run(['python3', B + '/validate.py', tmp], capture_output=True, text=True)
    ok = r.returncode != 0
    print(('caught ' if ok else 'MISSED ') + name)
    fails += not ok
shutil.rmtree(B + '/mut', ignore_errors=True)
print('missed', fails)
