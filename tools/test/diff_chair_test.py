"""找不同首胜后，复玩必须先找到四处，再等 B 图变空。"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room

POINTS = {
    'chair': (800, 480), 'note': (1380, 806), 'cup': (320, 810),
    'curtain': (500, 200), 'clock': (1300, 290), 'photo': (990, 190),
    'frame': (1220, 175), 'lamp': (1100, 330), 'stack': (160, 693),
    'screen': (1400, 525),
}


def play(phone):
    with room(at='negotiate', phone=phone) as p:
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.set_default_timeout(60000)
        pic = p.locator('.wwg-df-pic > canvas').last
        dots = p.locator('.wwg-df-dots i.on')

        def start():
            p.evaluate("window.gameResult = WW.games.start('diff', {force:true,freeQuit:true,firstMsg:'在吗'}); void 0")
            p.locator('.wwg-intro button').click()
            pic.wait_for()
            return p.evaluate("WW.store.get('diff-spots',[])")

        def hit(x, y):
            rect = pic.bounding_box()
            click = p.touchscreen.tap if phone else p.mouse.click
            click(rect['x'] + rect['width'] * x / 1600, rect['y'] + rect['height'] * y / 900)

        first = start()
        hit(*POINTS['chair'])
        assert p.evaluate('gameResult.then(r=>r.result)') == 'win'
        picks = start()
        assert len(picks) == 3 and not set(first).intersection(picks), (first, picks)
        hit(*POINTS['chair'])
        assert dots.count() == 0
        for i, key in enumerate([*picks, 'note'], 1):
            if key == 'book':
                for x in (1408, 1440, 1490):
                    hit(x, 160)
                    if dots.count() == i:
                        break
            else:
                hit(*POINTS[key])
            assert dots.count() == i, (key, picks, dots.count())
        p.wait_for_function("""()=>{
          const [a,b]=document.querySelectorAll('.wwg-df-pic > canvas');
          const pixels=c=>c.getContext('2d').getImageData(720,330,160,200).data;
          const x=pixels(a), y=pixels(b);
          return x.some((v,i)=>Math.abs(v-y[i])>60);
        }""", timeout=10000)
        hit(*POINTS['chair'])
        assert dots.count() == 5
        res = p.evaluate('gameResult')
        assert res['result'] == 'win' and res['detail']['found'] == [*picks, 'note', 'chair'], res
        assert not errors, errors
        print('PASS', 'phone' if phone else 'desktop', first, picks)


if __name__ == '__main__':
    play('--phone' in sys.argv)
