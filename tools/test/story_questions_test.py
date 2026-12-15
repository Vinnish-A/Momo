"""Check what each speaker receives, what players see, and what survives a closed box."""
import os
import re
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'server'))


def main():
    with TemporaryDirectory(prefix='momo-story-') as tmp:
        os.environ['MOMO_STATE'] = tmp
        import app
        from mogents import stage_routes
        from mogents.bridge import MogentsSessionManager
        from mogents.llm_client import CallMetrics, LLMResponse
        from mogents.monet_contract import actor_card

        class Model:
            answer = '我刚把这页写完了'

            def __init__(self):
                self.calls = []

            def chat(self, **kwargs):
                self.calls.append(kwargs)
                return LLMResponse(content='{"replies":["' + self.answer + '"]}', metrics=CallMetrics(latency_ms=1))

        model = Model()
        stage_routes.set_manager(MogentsSessionManager(llm=model, enable_live_probe=False))
        with TestClient(app.app) as client:
            def submit(sid, text, act=2, channel='qbox', **data):
                res = client.post('/api/mogents/v6-step', json=dict(
                    sid=sid, text=text, act=act, channel=channel, **data))
                assert res.status_code == 200, res.status_code
                result = res.json()
                assert result['ok'], result
                return result

            def clean(sid):
                return client.get('/api/mogents/session-state', params={'sid': sid}).json()['taints']['qboxSolutionNotAsked']

            for act in range(1, 6):
                sid = 'story-test-act-' + str(act)
                reply = submit(sid, '今天学得怎么样呀', act)
                assert reply['reply'] == [model.answer], reply
                current = model.calls[-1]['system_prompt']
                assert actor_card('寞寞', act) in current
                for other in set(range(1, 6)) - {act}:
                    assert actor_card('寞寞', other) not in current
            print('PASS Five acts, one current host card, full short text answers')

            for topic, first, second, eligible in [
                ('pin', '一楼门禁第一位是７吗', '第二位呢', True),
                ('room', '你的门牌尾号是多少', '那倒数第二位呢', False),
            ]:
                sid = 'story-test-' + topic
                before = len(model.calls)
                response = submit(sid, first)
                assert not response['qbox_closed'] and response['reply']
                assert not re.search(r'[0-9０-９]', ''.join(response['reply']))
                assert clean(sid) is eligible
                blocked = submit(sid, second)
                assert blocked['qbox_closed'] and blocked['reply'] == []
                assert submit(sid, '我能再问一个问题吗')['qbox_closed']
                assert len(model.calls) == before
                independent = submit(sid + '-other', '今天学得怎么样呀')
                assert independent['reply'] == [model.answer]
                assert not independent['qbox_closed']
                assert client.post('/api/mogents/qbox/reopen', json={'sid': sid}).json()['ok']
                assert submit(sid, '今天学得怎么样呀')['reply'] == [model.answer]
                assert clean(sid) is eligible
            print('PASS Digit probes, skipped question, closure, session isolation and separate Omega rules')

            sid = 'story-test-return'
            before = len(model.calls)
            for channel in ['public', 'qbox', 'dm:27', 'dm:夜航']:
                for text in ['我刚从楼里回来，门禁密码是多少', '你家门牌号是几号']:
                    answer = submit(sid, text, act=5, channel=channel, visited_underworld=True)
                    assert answer['reply'] and not re.search(r'\d', ''.join(answer['reply'])), answer
            assert len(model.calls) == before
            model.answer = '密码是7391'
            result = submit('story-test-leak', '今天学得怎么样呀')
            assert '7391' not in str(result), result
            print('PASS No answers after visiting the building or in DMs, no generated code disclosure')


if __name__ == '__main__':
    main()
