"""Build the isolated pursuer art comparison and playable viewer from the trial branch."""

import argparse
import json
from pathlib import Path
from shutil import copyfile
import subprocess

from build_wraith_trial import ROOT, PREVIEW, SCRIPTS

OUT = PREVIEW / "decay"
VIEWS = ("back", "front", "nape", "right", "crown", "low", "idle", "hall", "tall")


def viewer(ref, directory, title, clip, link, label):
    directory.mkdir(exist_ok=True)
    rev = subprocess.check_output(
        ["git", "-C", ROOT / "Motions", "rev-parse", "--verify", "--end-of-options", f"{ref}^{{commit}}"],
        text=True,
    ).strip()

    def source(path):
        return subprocess.check_output(["git", "-C", ROOT / "Motions", "show", f"{rev}:site/{path}"])

    start, rest = (PREVIEW / "index.html").read_text().split('<script type="importmap">')
    table, end = rest.split("</script>", 1)
    imports = json.loads(table)
    for key in [*("motions/" + name for name in SCRIPTS), "models/pursuer/hair", "models/pursuer/wardrobe"]:
        script = f"{key}.js"
        name = Path(script).name
        (directory / name).write_bytes(source(script))
        imports["imports"][f"/motions/{script}"] = f"./{name}"
    imports["imports"]["./wraith-run-data.js"] = "/motions/motions/wraith-run-data.js"
    html = start + '<script type="importmap">' + json.dumps(imports) + "</script>" + end
    html = html.replace('href="./style.css"', 'href="../style.css"').replace('src="./viewer.js"', 'src="../viewer.js"')
    html = html.replace('<body>', f'<body data-start="{clip}">').replace('追逐中的寞寞', title)
    html = html.replace('<p class="tips">', f'<p class="tips"><a href="{link}" style="color:#cce5df">{label}</a><br>')
    (directory / "credits.txt").write_text(f"Motions {rev}\n\n" + source("models/pursuer/SOURCES.md").decode())
    return html


def build(ref, shots):
    html = viewer(ref, OUT, "寞寞 · 发量试装", "still", "./", "同机位对照")
    (OUT / "model.html").write_text(html)
    for view in VIEWS:
        for version in ("base", "final"):
            name = f"{view}-{version}.jpg"
            copyfile(shots / name, OUT / name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ref")
    parser.add_argument("shots", type=Path)
    args = parser.parse_args()
    build(args.ref, args.shots)
