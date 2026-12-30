"""Master the recorded symphonic suite. Requires FFmpeg and the local stereo WAV originals."""
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'tools/.cache/score'
OUT = ROOT / 'public/audio/music'
RATE = 48000

# Take, first second, exclusive end, master, target LUFS, fade-out.
# Cut just before each downbeat. Both the end of a film and the skip button
# then put the same pickup at the very start of the playable segment.
CUES = [
    ('vanguard', 0, 94, 'vanguard', -16.5, .24),
    ('dreadnought', 0, 19.80, 'dreadnought', -18, .03),
    ('dreadnought', 19.80, 72.50, 'standfast', -16.5, .21),
    ('lifeline', 0, 41.32, 'lifeline', -18.5, .03),
    ('lifeline', 41.32, 104, 'breakout', -16.5, .28),
    ('redfall', 0, 30.68, 'redfall', -18.5, .06),
    ('redfall', 30.68, 70.54, 'lys', -19, .4),
    ('outpost', 0, 13.27, 'outpost', -19.5, .09),
    ('outpost', 13.27, 26.63, 'contact', -18, .04),
    ('outpost', 26.63, 97.5, 'wardens', -16.5, .27),
    ('homecoming', 0, 52, 'drydock', -18, .16),
    ('homecoming', 52, 93, 'icebreak', -17.5, .24),
]


def render(take, a, b, name, target, fade):
    source = ['ffmpeg', '-hide_banner', '-nostats', '-i', str(RAW / (take + '.wav'))]
    samples = round((b - a) * RATE)
    cut = (f'aresample={RATE},atrim=start_sample={round(a * RATE)}:end_sample={round(b * RATE)},'
           f'asetpts=PTS-STARTPTS,afade=t=in:d=0.006,afade=t=out:st={b-a-fade:.5f}:d={fade}')
    measure = subprocess.run(source + ['-af', cut + ',ebur128=peak=true', '-f', 'null', '-'],
                             check=True, capture_output=True, text=True)
    level = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', measure.stderr)[-1])
    # Match integrated levels while keeping the contrast of the orchestra.
    gain = target - level
    mix = (cut + f',volume={gain:.3f}dB,alimiter=limit=0.79:attack=4:release=100:latency=1:level=0,'
           f'apad=whole_len={samples},atrim=end_sample={samples}')
    subprocess.run(source + ['-loglevel', 'error', '-af', mix, '-map_metadata', '-1',
                             '-c:a', 'libopus', '-b:a', '160k', '-y', str(OUT / (name + '.ogg'))], check=True)
    print(f'{name:<14} {samples / RATE:5.2f}s  {gain:+.1f} dB')


if __name__ == '__main__':
    for cue in CUES:
        if not (RAW / (cue[0] + '.wav')).is_file():
            raise SystemExit(f'Missing stereo take: {cue[0]}.wav')
    for cue in CUES:
        render(*cue)
