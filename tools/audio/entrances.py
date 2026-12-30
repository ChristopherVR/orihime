"""Print the two act entrances from their original orchestral recordings.

Run python tools/audio/entrances.py [session-directory] from the checkout.
These are one-shot cues. Keep the lead-in and the final hall decay on the
same clock as the picture in src/story/entrances.ts.
"""
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

from titles import AUDIO, ROOT, SR, levels

STUDIO = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "tools/.cache/interludes"


def entrance(source, track, duration, marks):
    rate, audio = wavfile.read(STUDIO / (source + ".wav"))
    if rate != SR or audio.shape != (round(duration * SR), 2) or audio.dtype != np.int16:
        raise ValueError(f"Unexpected take for {source}")
    # Keep the solos audible over the last seconds of Roll Call, then
    # leave the original orchestral rise and the brass accents intact.
    samples = np.arange(len(audio)) / SR
    time, gain = zip(*marks)
    y = sosfilt(butter(2, 24, "highpass", fs=SR, output="sos"), audio / 32768., axis=0)
    y *= (10 ** (np.interp(samples, time, gain) / 20))[:, None]
    y *= np.minimum(1., (duration - samples) / .24)[:, None]
    loudness, peak = levels(y)
    y *= 10 ** (min(-18 - loudness, -1.7 - peak) / 20)
    print(track, "LUFS / true peak", levels(y))
    output = STUDIO / (track + "-master.wav")
    wavfile.write(output, SR, y.astype("<f4"))
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", str(output),
                    "-c:a", "libopus", "-b:a", "192k", str(AUDIO / (track + ".ogg"))], check=True)


if __name__ == "__main__":
    entrance("lunarCue", "earthset", 18.8, [(0, 12), (4.6, 12), (7, 6), (9.6, 0)])
    entrance("outerCue", "solitude", 20.8, [(0, 6), (3, 7), (5.4, 10), (8.1, 5), (10.3, 0)])
