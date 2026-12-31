"""Render the current live rig in a disposable game. Run from the Momo root."""
import base64
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools/playtest/real'))
from room import room


def bake():
    art = ROOT / 'Motions/assets/momo-games/img/scare'
    thumbs = ROOT / 'site/img/dex'
    targets = {
        'peek_top.png': art, 'peek_side.png': art, 'jump_focus.jpg': art,
        't_jump.jpg': thumbs, 't_peek.jpg': thumbs, 'peekshot.jpg': ROOT / 'site/img/collage',
    }
    with room(at='archive') as page:
        page.wait_for_function("WW.story.current?.node==='archive' && WW.stage?.rig", timeout=55000)
        shots = page.evaluate((ROOT / 'Motions/tools/bake_peek.js').read_text())
    assert shots.keys() == targets.keys()
    for name, directory in targets.items():
        (directory / name).write_bytes(base64.b64decode(shots[name], validate=True))
        print(name)


if __name__ == '__main__':
    bake()
