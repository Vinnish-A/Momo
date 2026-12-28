"""Bake the standalone eighth screenshot prototype with the real live-room stage."""

from pathlib import Path
import base64
import subprocess
import tempfile
import wave
import numpy as np
from playwright.sync_api import sync_playwright
from gpu import launch
from frontend_acceptance_test import run_live_server

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "Motions/site/fixtures/eighth"
RATE = 48000
FPS = 30
# Exposure numbers on the movie clock, shared with the shutter track.
EXPOSURES = [44, 105, 149, 179, 201]
HIT = 275
LENGTH = HIT + 38


def capture(work):
    with run_live_server() as base, sync_playwright() as pw:
        browser = launch(pw)
        g = browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        g.on("pageerror", lambda error: errors.append(str(error)))
        g.route(
            "**/js/main.js",
            lambda r: r.fulfill(
                content_type="text/javascript", body="WW.lightNow=()=>'night';"
            ),
        )
        g.goto(base + "/?dev&nowarm=1", wait_until="domcontentloaded")
        g.evaluate("""async()=>{
            await WW.ui.ready;
            WW.ui.launcher.close();
            const {createStage}=await import('./js/stage/stage.js');
            const s=WW.stage=await createStage(document.querySelector('#stage-host'),
              {lighting:'night',mode:'live',warm:false,idle:false,pixelRatio:1.75,seed:7});
            WW.ui.live.loading(false);
            s._manual(true);
            s._advance(.3);
            const {cameraTake,impactCamera}=await import('/motions/fixtures/eighth/render.js');
            window.take=cameraTake(s);
            window.finish=impactCamera(s);
        }""")

        def save(label, expr):
            data = g.evaluate(expr)
            (work / (label + ".jpg")).write_bytes(base64.b64decode(data.split(",")[1]))

        for n in range(37):
            save("work%02d" % n, "take.write(%d)" % n)
        for shot in ["look", "stand", "empty", "near"]:
            save(shot, "take." + shot + "()")
        g.evaluate("async()=>{window.strike=await take.impact()}")
        for n in range(LENGTH - HIT):
            save("jolt%02d" % n, "finish(strike(%d),%d)" % (n, n))
        browser.close()
        assert not errors, errors


def shutter():
    # Curtain release, mirror stop, return spring and a delayed latch.
    rng = np.random.default_rng(1031)
    t = np.arange(int(0.34 * RATE)) / RATE
    signal = np.zeros_like(t)
    for start, level, pitch, decay in [
        (0, 0.73, 920, 0.017),
        (0.013, 0.47, 3460, 0.009),
        (0.053, 1, 524, 0.028),
        (0.094, 0.56, 1710, 0.019),
        (0.137, 0.24, 1120, 0.026),
    ]:
        u = t - start
        live = np.exp(-np.maximum(0, u) / decay) * (u >= 0)
        noise = rng.normal(0, 1, len(t))
        tone = np.sin(2 * np.pi * pitch * u) + 0.6 * np.sin(
            2 * np.pi * pitch * 1.91 * u
        )
        signal += level * live * (np.diff(noise, prepend=0) * 0.41 + tone * 0.73)
    return np.tanh(signal * 1.22)


def mix(work):
    track = np.zeros((RATE * LENGTH // FPS, 2))

    def cue(src, time, gain, pan=0, duration=None, fade=0.024):
        if isinstance(src, str):
            raw = subprocess.check_output(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-i",
                    str(ROOT / "site/audio/sfx" / (src + ".mp3")),
                    "-ar",
                    str(RATE),
                    "-ac",
                    "1",
                    "-f",
                    "f32le",
                    "-",
                ]
            )
            src = np.frombuffer(raw, dtype="<f4")
        first = round(time * RATE)
        n = min(len(src), len(track) - first, round((duration or 60) * RATE))
        v = src[:n].astype(float) * gain
        f = min(n, round(fade * RATE))
        v[-f:] *= np.linspace(1, 0, f)
        track[first : first + n] += v[:, None] * np.sqrt([1 - pan, 1 + pan])

    cue("hail_patter_on_plastic_skylight_loop", 0, 0.45, duration=7.63, fade=0.88)
    cue("mechanical_pencil_writing_voice_at_head", 0, 0.39, duration=EXPOSURES[0] / FPS)
    click = shutter()
    for frame, gain in zip(EXPOSURES, [0.46, 0.49, 0.53, 0.57, 0.62]):
        cue(click, frame / FPS, gain)
    cue("chair_1", EXPOSURES[2] / FPS - 0.132, 0.46, -0.24, 0.84)
    cue("zipper_or_nylon_teeth_zip_1", EXPOSURES[3] / FPS, 0.44, 0.25)
    cue("leak_near_mic_breath", 7.28, 1.02, 0.6, 1.25, 0.16)
    # No shutter on the strike. First sample and image on the same clock.
    for i, name, gain, pan in [
        (0, "pound_glass_5", 1.05, 0),
        (0, "thump_low", 0.83, 0),
        (0, "scream_hit", 0.71, 0),
        (11, "pound_glass_2", 0.9, 0.48),
        (26, "pound_glass_3", 1.1, -0.36),
        (26, "crack_tick_2", 0.56, -0.25),
    ]:
        cue(name, (HIT + i) / FPS, gain, pan, fade=0.004)
    with wave.open(str(work / "audio.wav"), "wb") as f:
        f.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        # Leave headroom for AAC intersample peaks in the shutter transients.
        f.writeframes((np.tanh(track * 1.48) * 27500).astype("<i2").tobytes())


def encode(work):
    for i in range(LENGTH):
        if i < HIT:
            still = sum(i >= t for t in EXPOSURES[1:])
            name = [
                "work%02d" % min(36, round(i * 24 / FPS)),
                "look",
                "stand",
                "near",
                "empty",
            ][still]
        else:
            name = "jolt%02d" % (i - HIT)
        (work / f"f{i:03}.jpg").symlink_to(work / (name + ".jpg"))
    # One input size throughout, for gapless PTS across the player boundary.
    flashes = []
    for delay, amount in [(0, 0.71), (1, 0.24), (2, 0.062)]:
        enabled = "+".join(f"eq(n,{frame + delay})" for frame in EXPOSURES)
        flashes.append(f"drawbox=color=white@{amount}:t=fill:enable='{enabled}'")
    filters = ["scale=1440:810:flags=lanczos", "setsar=1", "format=yuv420p", *flashes]
    subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-y",
            "-framerate",
            str(FPS),
            "-i",
            str(work / "f%03d.jpg"),
            "-i",
            str(work / "audio.wav"),
            "-vf",
            ",".join(filters),
            "-c:v",
            "libx264",
            "-crf",
            "20",
            "-preset",
            "fast",
            "-threads",
            "6",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            str(work / "take.mp4"),
        ],
        check=True,
    )
    for name in ("take.mp4", "work00.jpg"):
        tmp = OUT / ("." + name)
        tmp.write_bytes((work / name).read_bytes())
        tmp.replace(OUT / name)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory(prefix="momo-eighth-") as directory:
        work = Path(directory)
        capture(work)
        mix(work)
        encode(work)
