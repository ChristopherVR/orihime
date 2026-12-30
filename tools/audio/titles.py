"""Master the Act II and III title loops from the original stereo sessions.

Use python tools/audio/titles.py with the WAVs in tools/.cache/title-sessions.
An alternative session directory may be passed as the first argument.
"""
from pathlib import Path
import re
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[2]
STUDIO = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "tools/.cache/title-sessions"
AUDIO = ROOT / "public/audio/music"
SR = 48000


def levels(y):
    cmd = ["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(SR), "-ac", "2",
           "-i", "pipe:", "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-"]
    report = subprocess.run(cmd, input=y.astype("<f4").tobytes(), capture_output=True,
                            check=True).stderr.decode(errors="ignore")
    integrated = float(re.findall(r"I:\s+([-\d.]+) LUFS", report)[-1])
    peak = float(re.findall(r"Peak:\s+([-\d.]+) dBFS", report)[-1])
    return integrated, peak


def master(source, track, seconds, overlap, ride):
    sr, data = wavfile.read(STUDIO / (source + ".wav"))
    if sr != SR or data.shape != (100 * SR, 2) or data.dtype != np.int16:
        raise ValueError(f"Unexpected session format for {source}")
    # Tame subsonic room rumble, then ride the quiet solo sections by hand.
    audio = sosfilt(butter(2, 24, "highpass", fs=SR, output="sos"), data / 32768., axis=0)
    points, gain = zip(*ride)
    gain = np.interp(np.arange(len(audio)) / SR, points, gain)
    audio *= (10 ** (gain / 20))[:, None]
    n, k = seconds * SR, overlap * SR
    # Continue the tail over the opening fifth. Sample n-1 now adjoins
    # sample n, and the first solo enters at its recorded level.
    theta = np.linspace(0, np.pi / 2, k)[:, None]
    y = audio[:n].copy()
    y[:k] = audio[n:n+k] * np.cos(theta) + audio[:k] * np.sin(theta)
    loudness, peak = levels(y)
    y *= 10 ** (min(-18.2 - loudness, -2.1 - peak) / 20)
    print(track, seconds, "seconds, LUFS / true peak", levels(y))
    output = STUDIO / (track + "-loop.wav")
    wavfile.write(output, SR, y.astype("<f4"))
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(output),
                    "-c:a", "libopus", "-b:a", "160k", str(AUDIO / (track + ".ogg"))], check=True)


if __name__ == "__main__":
    master("Embers Of Pluto", "embers", 94, 4, [(0, 2), (4, 2.7), (29, 2), (35, 3.5), (53, 3),
                                             (58, 0), (76, 0), (82, 1.5), (94, 2)])
    master("The Last Star", "laststar", 85, 4, [(0, 1), (4, 1.3), (24, 1), (32, 2.3), (49, 2.3),
                                               (55, 0), (76, 0), (82, 1)])
