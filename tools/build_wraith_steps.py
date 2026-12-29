"""Publish the two-version Momo viewer and movie without shipping the source motion pack."""

import argparse
from base64 import b64decode
from pathlib import Path
from shutil import copyfile

from build_wraith_trial import ROOT, PREVIEW


def build(variant):
    folder, label = {
        "steps": ("MomoMotion", "原速对照 · 左旧右新 · 26 秒"),
        "shoulder": ("MomoShoulder", "原速对照 · 左旧右新 · 21.5 秒"),
        "elbow": ("MomoElbow", "快跑三栏对照 · 含半速回放 · 17 秒"),
    }[variant]
    source = ROOT / "art" / folder
    out = PREVIEW / variant
    page = (source / "Momo.html").read_text()
    head, module = page.split('<script type="module">window.momoSource=', 1)
    init, script = module.split("\n", 1)
    encoded = init.split("atob('", 1)[1].split("')", 1)[0]
    model = ROOT / "Motions/site/models/momo-aloof.vrm"
    if b64decode(encoded, validate=True) != model.read_bytes():
        raise ValueError("The offline viewer and the hosted VRM differ")
    script, end = script.rsplit("</script>", 1)
    head = head.replace('<p id="info"></p>', '<p id="info"></p>'
                        '<a style="display:block;color:#c5e4d6;margin-bottom:12px" '
                        f'href="./compare.mp4">{label} ↗</a>')
    out.mkdir(exist_ok=True)
    copyfile(source / "Compare.mp4", out / "compare.mp4")
    # Both versions use the same VRM. Keep one blob URL until the page closes.
    loader = """try {
  const model = await fetch('/models/momo-aloof.vrm');
  if (!model.ok) throw new Error('VRM ' + model.status);
  window.momoSource = URL.createObjectURL(await model.blob());
} catch (error) {
  document.getElementById('loading').textContent = '模型加载失败，请刷新页面。';
  throw error;
}
"""
    (out / "viewer.js").write_text(loader + script)
    (out / "index.html").write_text(head + '<script type="module" src="./viewer.js"></script>' + end)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("variant", choices=("steps", "shoulder", "elbow"), nargs="?", default="steps")
    build(parser.parse_args().variant)
