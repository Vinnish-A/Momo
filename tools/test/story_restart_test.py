"""Run the real FastAPI routes in separate processes against one temporary state root."""
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[2]


def worker(phase):
    sys.path.insert(0, str(ROOT / 'server'))
    from app import app
    from mogents import stage_routes

    base = '/api/mogents/story/'
    sid = 'restart-test'
    path = base + sid
    with TestClient(app) as client:
        def post(route):
            res = client.post(path + route)
            assert res.status_code == 200, res.text
            return res.json()

        if phase == 'save':
            post('/save/1')
            post('/choose/act0.seed.fresh_slot')
            post('/save/6')
            stage_routes.evict(sid)
            assert post('/restore/6')['node_id'] == 'act1_zaima_ladder'
        elif phase == 'restore':
            assert client.post(base + 'another/restore/1').status_code == 400
            assert post('/restore/6')['node_id'] == 'act1_zaima_ladder'
            assert post('/restore/1')['node_id'] == 'act0_seed_slot'
            post('/choose/act0.seed.reload_tainted_slot')
        elif phase == 'forget':
            assert post('/restore/1')['turn_id'] == 0
            session = stage_routes.stories._runs[sid].session
            assert session.get_state('qbox_solution_clean') == 'TAINTED_ASKED'
            assert client.post('/api/mogents/forget', json={'sid': sid}).json()['removed']
        else:
            assert client.post(path + '/restore/6').status_code == 400


def main():
    with TemporaryDirectory(prefix='momo-restart-') as tmp:
        for phase in ('save', 'restore', 'forget', 'check'):
            subprocess.run([sys.executable, __file__, phase], check=True,
                           env={**os.environ, 'MOMO_STATE': tmp})
            files = list((Path(tmp) / 'story').glob('*.json'))
            assert len(files) == int(phase in ('save', 'restore'))
    print('PASS story save, eviction, restart, isolated restore, irreversible marks and permanent deletion')


if __name__ == '__main__':
    if len(sys.argv) == 1:
        main()
    else:
        worker(sys.argv[1])
