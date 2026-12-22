"""Check the descriptions seen by blind players through a real Web Audio graph."""

from io import BytesIO
from pathlib import Path
import wave

from playwright.sync_api import sync_playwright


def test_playtest_ears():
    audio = BytesIO()
    with wave.open(audio, "wb") as wav:
        wav.setparams((1, 1, 8000, 0, "NONE", ""))
        wav.writeframes(bytes([100, 100, 156, 156]) * 2000)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            args=["--autoplay-policy=no-user-gesture-required"]
        )
        page = browser.new_page()
        page.add_init_script(
            path=Path(__file__).resolve().parents[1] / "playtest/real/ears.js"
        )
        page.route(
            "https://test.invalid/",
            lambda r: r.fulfill(content_type="text/html", body="<body>"),
        )
        page.route(
            "**/*.wav",
            lambda r: r.fulfill(content_type="audio/wav", body=audio.getvalue()),
        )
        page.goto("https://test.invalid/")
        heard = page.evaluate("""async () => {
          const ctx = new AudioContext();
          await ctx.resume();
          for (const [name, volume] of [['mailbox_open_smooth_1',1], ['pen_scribble_frantic',1],
                                         ['rain_window',1], ['door_pound_muffled',0]]) {
            const src = ctx.createBufferSource();
            src.buffer = await ctx.decodeAudioData(await (await fetch(name+'.wav')).arrayBuffer());
            src.loop = true;
            const gain = ctx.createGain();
            gain.gain.value = volume;
            src.connect(ctx.createBiquadFilter()).connect(gain).connect(ctx.destination);
            src.start();
          }
          const result = heardNow().正在播放;
          await ctx.close();
          return result;
        }""")
        browser.close()
    assert sorted(heard) == sorted(
        ["耳机里，金属盒响动", "耳机里，笔尖飞快划过纸面", "耳机里，隔着一道门似的雨声"]
    ), heard


if __name__ == "__main__":
    test_playtest_ears()
