"""Build the isolated pursuer art comparison and playable viewer from the trial branch."""

import argparse
import json
from pathlib import Path
from shutil import copyfile
import subprocess

from build_wraith_trial import ROOT, PREVIEW, SCRIPTS

OUT = PREVIEW / "decay"
VIEWS = ("crown", "front", "throat", "legs", "idle", "nape", "rear", "hall", "tall")


def build(ref, shots):
    OUT.mkdir(exist_ok=True)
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
        (OUT / name).write_bytes(source(script))
        imports["imports"][f"/motions/{script}"] = f"./{name}"
    imports["imports"]["./wraith-run-data.js"] = "/motions/motions/wraith-run-data.js"
    html = start + '<script type="importmap">' + json.dumps(imports) + "</script>" + end
    html = html.replace('href="./style.css"', 'href="../style.css"').replace('src="./viewer.js"', 'src="../viewer.js"')
    html = html.replace('<body>', '<body data-start="still">').replace('追逐中的寞寞', '寞寞 · 腐化试装')
    html = html.replace('<p class="tips">', '<p class="tips"><a href="./" style="color:#cce5df">同机位对照</a><br>')
    (OUT / "model.html").write_text(html)
    (OUT / "credits.txt").write_text(f"Motions {rev}\n\n" + source("models/pursuer/SOURCES.md").decode())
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
