"""Check host portraits on an isolated live page, including existing and newly created icons."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'playtest/real'))
from room import room

with room() as page:
    page.evaluate("""async () => {
      const {ui, bus, director} = WW;
      const brand = document.querySelector('.brand-mark');
      const existing = new Image();
      existing.src = ui._.avatarUrl('her');
      document.body.append(existing);

      async function check(name) {
        const fresh = new Image();
        fresh.src = ui._.avatarUrl(null, '寞寞');
        for (const img of [brand, existing, fresh]) {
          if (!img.src.endsWith('/motions/assets/avatar/' + name + '.png')) {
            throw Error('Expected ' + name + ', got ' + img.src);
          }
          await img.decode();
          if (img.naturalWidth !== 128 || img.naturalHeight !== 128) throw Error('Wrong icon size');
        }
      }

      await check('selfie');
      bus.emit('story:stage', {stage: 4});
      await check('portrait');
      director.aware.may = () => true;
      if (!ui.avatarAware.swap()) throw Error('Temporary portrait did not appear');
      bus.emit('story:climax', {phase: 'start'});
      ui.avatarAware.restore();
      await check('memorial');
      director.st.ending = 'C';
      bus.emit('endc:phase', {phase: 'done'});
      await check('selfie');
    }""")
    print('PASS host portraits, temporary override and C ending')
