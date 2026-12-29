"""Build the isolated movement viewer with the latest hair study and the side-by-side recording."""

import argparse
from pathlib import Path
from shutil import copyfile

from build_wraith_decay import viewer
from build_wraith_trial import PREVIEW


def build(ref, movie):
    directory = PREVIEW / "light"
    html = viewer(ref, directory, "寞寞 · 轻步试装", "rush", "./compare.mp4", "原速对照 · 左旧右新")
    copyfile(movie, directory / "compare.mp4")
    (directory / "index.html").write_text(html)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ref")
    parser.add_argument("movie", type=Path)
    args = parser.parse_args()
    build(args.ref, args.movie)
