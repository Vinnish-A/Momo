"""Check the curtain on the real second-act stream and the next empty-chair beat."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "playtest" / "real"))
from room import room


def main():
    with room(at="compare") as page:
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.set_default_timeout(60000)
        page.wait_for_function('WW.stage && WW.atmos && WW.story.current.node==="compare"')

        def step(n):
            page.evaluate("n => WW.atmos.debug.setStep(n)", n)
            assert not page.locator(".chair-shadow").count()

        layer = page.locator('#stage-host [data-curtain]')
        step(1)
        assert not layer.count()
        step(2)
        assert layer.get_attribute("data-curtain") == "gap"
        width = layer.evaluate("""cv => {
            const g=cv.getContext('2d');
            let widest=0;
            for (let y=0;y<cv.height;y+=4) {
                const row=g.getImageData(0,y,cv.width,1).data;
                let n=0;
                for(let x=3;x<row.length;x+=4) if(row[x]>100) n++;
                widest=Math.max(widest,n);
            }
            return widest/2;
        }""")
        assert 30 < width < 42, width
        step(3)
        assert layer.get_attribute("data-curtain") == "face"
        assert layer.evaluate("""cv => {
            const g=cv.getContext('2d'), pixel=(x,y)=>g.getImageData((x-400)*2,y*2,1,1).data;
            const eye=pixel(552,264), cheek=pixel(560,284), finger=pixel(590,343);
            return !!(eye[3] && cheek[3] && finger[3] && cheek[0]>eye[0]+10 && !pixel(500,260)[3] && !pixel(620,343)[3] &&
                !pixel(590,260)[3] && cv.parentElement.querySelector('img'));
        }""")
        for width, height in [(390,844), (1600,900)]:
            page.set_viewport_size({"width":width, "height":height})
            page.wait_for_function("""() => {
                const cv=document.querySelector('#stage-host [data-curtain]');
                const r=cv.parentElement.querySelector('img').getBoundingClientRect();
                const c=cv.getBoundingClientRect();
                return r.width>0 && Math.abs(c.left-r.left-r.width*400/1920)<1 &&
                    Math.abs(c.width-r.width*256/1920)<1;
            }""")
        page.evaluate("WW.ui.live.paused(true)")
        step(4)
        assert not layer.count() and not page.locator('.edge-eye').count()
        assert page.evaluate('WW.stage.herHidden')
        page.wait_for_timeout(3300)
        assert page.evaluate('WW.stage.herHidden')
        page.evaluate("WW.ui.live.paused(false)")
        page.wait_for_function('!WW.stage.herHidden', timeout=10000)
        assert page.evaluate('WW.atmos.step === 4')
        step(0)
        assert not page.locator('.edge-eye').count()
        assert not errors, errors
        print("PASS curtain, eye behind fabric, fingers in front, phone and desktop, empty chair")


if __name__ == "__main__":
    main()
