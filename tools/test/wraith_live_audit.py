"""离线核对多条实录的音频采样、时钟漂移和容器视频时间。不会改动原始证据。"""

import argparse
import json
from math import log10, sqrt
from pathlib import Path
from statistics import median
import subprocess
import wave
from array import array


def load(path):
    return json.loads(path.read_text())


def clocks(data):
    if "sync" in data:
        # CDP 逐帧 audioTime 是根据起点推算的，只看独立采到的原始音频时钟。
        src = [data["sync"], *data["rows"], data["events"][-1]]
        return [(s["ms"], s["audioTime"]) for s in src if "audioTime" in s]
    # 直接取两块画布的记录在页面内完成，没有跨进程时钟校准。
    samples = sorted(
        (s["wallMs"], s["audioTime"])
        for k in ("draws", "steps", "events")
        for s in data[k]
        if "audioTime" in s
    )
    return [s for s in samples if s[0] >= data["firstDrawMs"]]


def probe(folder):
    data = load(folder / "record.json")
    rate = data["device"]["sampleRate"]
    packet = data["blockSize"]
    counters = data["counters"]
    trim0, trim1 = data["audioTrim"]
    first = data["audioFirstSample"]
    assert 0 <= trim0 < trim1 <= len(counters) * packet
    assert all(c[0] == i + counters[0][0] for i, c in enumerate(counters)), "Worklet 处理块缺号"
    labels = [t - first - i * packet for i, (_, t) in enumerate(counters) if trim0 <= i * packet < trim1]
    with wave.open(str(folder / "master.wav")) as raw:
        assert raw.getframerate() == rate and raw.getnframes() == len(counters) * packet
    movie = str(folder / "record.webm")
    pts = subprocess.check_output(
        [
            "ffprobe",
            "-loglevel",
            "error",
            "-show_entries",
            "frame=best_effort_timestamp_time",
            "-select_streams",
            "v",
            "-of",
            "csv=p=0",
            movie,
        ],
        text=True,
    )
    video = [round(float(s) * 1000) for s in pts.splitlines()]
    assert video == [r["videoPtsMs"] for r in data["frames"]], "录像 PTS 与记录不符"
    gaps = [b - a for a, b in zip(video, video[1:])]
    assert all(t > 0 for t in gaps)
    pcm = array(
        "h",
        subprocess.check_output(
            [
                "ffmpeg",
                "-loglevel",
                "error",
                "-i",
                movie,
                "-vn",
                "-ac",
                "1",
                "-ar",
                "48000",
                "-f",
                "s16le",
                "-",
            ]
        ),
    )
    rms = sqrt(sum(x * x for x in pcm) / len(pcm)) / 32768
    assert rms > 0, "录像缺音轨或静音"
    anchor = clocks(data)
    t0, a0 = anchor[0]
    drift = [(t - t0, (a - a0) * 1000 - (t - t0)) for t, a in anchor]
    i = max(range(1, len(drift)), key=lambda j: abs(drift[j][1] - drift[j - 1][1]))
    epoch = [d["cdpTimeMs"] for d in data["draws"] if "cdpTimeMs" in d]
    rtt = data.get("clock", {}).get("rttMs")
    frame = median(gaps)
    # G0 不设额外准入阈值。这里只突出量级超过一帧的测量误差，便于挑出复测项。
    flags = []
    if rtt is not None and rtt > frame:
        flags.append("RTT")
    if abs(drift[-1][1]) > frame:
        flags.append("end")
    if max(abs(x[1]) for x in drift) > frame:
        flags.append("peak")
    return dict(
        run=data["run"],
        case=data.get("case", "corridor"),
        samplePairs=len(anchor),
        endDriftMs=drift[-1][1],
        minDriftMs=min(v for t, v in drift),
        maxDriftMs=max(v for t, v in drift),
        largestChangeMs=drift[i][1] - drift[i - 1][1],
        largestChangeAtMs=[drift[i - 1][0], drift[i][0]],
        rttMs=rtt,
        videoFrames=len(video),
        medianIntervalMs=frame,
        maxIntervalMs=max(gaps),
        containerOffsetMs=video[0],
        videoLastPtsMs=video[-1],
        rawClipMs=(trim1 - trim0) * 1000 / rate,
        encodedAudioMs=len(pcm) / 48,
        mixDbFS=20 * log10(rms),
        rawCdpMaxBackwardMs=max([0] + [a - b for a, b in zip(epoch, epoch[1:])]),
        counterLabelChanges=sum(v != 0 for v in labels),
        maxCounterErrorMs=max(abs(v) for v in labels) * 1000 / rate,
        overMedianFrame=flags,
        samples=drift,
    )


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "inputs",
        nargs="+",
        type=Path,
        help="含 record.json、master.wav、record.webm 的单项目录，或其上层批次目录",
    )
    p.add_argument("--json", type=Path, help="另存完整逐点漂移表")
    args = p.parse_args()
    result = {}
    print("目录 | 对时点 | RTT ms | 末端漂移 ms | 最小/最大 ms | 视频间隔中位 ms | 超一帧")
    for root in args.inputs:
        paths = (
            [root]
            if (root / "record.json").exists()
            else sorted(x.parent for x in root.glob("*/record.json"))
        )
        if not paths:
            raise FileNotFoundError(root)
        for path in paths:
            r = result[str(path)] = probe(path)
            rtt = "—" if r["rttMs"] is None else f"{r['rttMs']:.2f}"
            print(
                f"{path} | {r['samplePairs']} | {rtt} | {r['endDriftMs']:+.2f} | "
                f"{r['minDriftMs']:.2f}/{r['maxDriftMs']:.2f} | {r['medianIntervalMs']:.2f} | "
                f"{','.join(r['overMedianFrame']) or '—'}"
            )
    if args.json:
        args.json.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
