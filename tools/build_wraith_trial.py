"""Build the isolated movement review page without changing the game's Motions pointer."""
import argparse
import json
from pathlib import Path
from shutil import copyfile
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PREVIEW = ROOT / "tools/preview/wraith"
OUT = PREVIEW / "stride"
SCRIPTS = ("wraith", "wraith-v2-walk", "wraith-v2-hunt", "wraith-v2-presence", "pursuer-arm")


def build(ref, videos):
    OUT.mkdir(exist_ok=True)
    revision = subprocess.check_output(
        ["git", "-C", ROOT / "Motions", "rev-parse", "--verify", "--end-of-options", f"{ref}^{{commit}}"],
        text=True,
    ).strip()

    def source(path):
        return subprocess.check_output(["git", "-C", ROOT / "Motions", "show", f"{revision}:site/{path}"])

    index = (PREVIEW / "index.html").read_text()
    prefix, tail = index.split('<script type="importmap">')
    raw, suffix = tail.split("</script>", 1)
    table = json.loads(raw)
    for name in SCRIPTS:
        path = f"motions/{name}.js"
        (OUT / f"{name}.js").write_bytes(source(path))
        table["imports"][f"/motions/{path}"] = f"./{name}.js"
    table["imports"]["./wraith-run-data.js"] = "/motions/motions/wraith-run-data.js"
    html = prefix + '<script type="importmap">' + json.dumps(table) + "</script>" + suffix
    html = html.replace('href="./style.css"', 'href="../style.css"')
    html = html.replace('src="./viewer.js"', 'src="../viewer.js"')
    html = html.replace('<body>', '<body data-start="crawl">').replace('追逐中的寞寞', '寞寞 · 动作试做')
    links = []
    if videos:
        for name, label in (("corridor.html", "走廊改动前后"), ("height.html", "走廊身高对照"),
                            ("knees.mp4", "腿姿修改前后")):
            if (videos / name).is_file():
                copyfile(videos / name, OUT / name)
                links.append(f'<a style="color:#d1e6e4" href="./{name}">{label}</a>')
        for key, label in (("steps-grab", "三机位对照"), ("chase13", "13 米实录"), ("chase17", "17 米实录")):
            copyfile(videos / f"{key}.mp4", OUT / f"{key}.mp4")
            links.append(f'<a style="color:#d1e6e4" href="./{key}.mp4">{label}</a>')
    for name, label in (("compare", "短步对比"), ("first-look", "短步原速")):
        if (OUT / f"{name}.mp4").exists():
            links.append(f'<a style="color:#d1e6e4" href="./{name}.mp4">{label}</a>')
    credits = source("models/pursuer/SOURCES.md").decode()
    (OUT / "credits.txt").write_text(f"Motions {revision}\n\n" + credits[credits.index("## 小跑动捕"):])
    links.append('<a style="color:#d1e6e4" href="./credits.txt">动捕来源与授权</a>')
    html = html.replace('<p class="tips">', '<p class="tips">' + '　'.join(links) + '<br>')
    (OUT / "index.html").write_text(html)
    print(OUT)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ref", help="Motions revision to preview")
    parser.add_argument("--videos", type=Path)
    args = parser.parse_args()
    build(args.ref, args.videos)
