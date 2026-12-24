"""Perform every line in src/story with Kokoro (Apache-2.0), offline.

usage: python tools/audio/voices.py <dir with kokoro.onnx and voices.bin> [--all]
Only new or changed lines are rendered unless --all is given. Writes public/audio/voice/*.ogg
and src/story/voice-times.json (seconds per line, used to pace cinematics).
"""
import hashlib, json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
from kokoro_onnx import Kokoro

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/audio/voice'
TIMES = ROOT / 'src/story/voice-times.json'
STAMP = ROOT / 'tools/audio/voices.lock.json'
SR = 24000
# Names the model would otherwise stumble over.
SAY = {'Orihime': 'Oh-ree-hee-meh', 'Lys': 'Leece', 'Vael': 'Vale', 'Corvane': 'Cor-vane', 'Ilma': 'Eel-mah', 'PIP-9': 'Pip nine'}


def resample(a, k):
    return np.interp(np.arange(0, len(a) - 1, k), np.arange(len(a)), a)


def band(a, lo, hi):
    f = np.fft.rfft(a)
    q = np.fft.rfftfreq(len(a), 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(q, 1)) ** 6) / (1 + (q / hi) ** 6)
    return np.fft.irfft(f, len(a))


def hall(a, secs, wet):
    rng = np.random.default_rng(4)
    n = int(SR * secs)
    ir = rng.standard_normal(n) * np.exp(-np.linspace(0, 6.5, n))
    ir = band(ir, 250, 4500)
    ir /= np.sqrt((ir ** 2).sum())
    size = len(a) + n
    tail = np.fft.irfft(np.fft.rfft(a, size) * np.fft.rfft(ir, size), size)
    return np.concatenate([a, np.zeros(n)]) * (1 - wet * .4) + tail * wet


def treat(a, fx):
    if fx == 'radio':
        a = np.tanh(band(a, 420, 2900) * 5) * .4
        a = a + np.random.default_rng(1).standard_normal(len(a)) * .0035
    elif fx == 'robot':
        t = np.arange(len(a)) / SR
        a = a * .55 + a * np.sin(2 * np.pi * 62 * t) * .7
        a = band(a, 260, 5200)
    elif fx == 'hall':
        a = hall(a, 1.5, .5)
    return a


def finish(job):
    line, a = job
    v = line['voice']
    if v.get('pitch'):
        a = resample(a, 2 ** (v['pitch'] / 12))
    a = treat(a, v.get('fx'))
    loud = np.abs(a) > .01
    if loud.any():
        end = len(a) - np.argmax(loud[::-1])
        a = a[max(0, np.argmax(loud) - 600):end + 2400]
    a = a / np.sqrt((a[np.abs(a) > .02] ** 2).mean()) * .13
    a = np.tanh(a * 1.15) / 1.15
    pcm = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '40k', str(OUT / f"{line['id']}.ogg")], input=pcm, check=True)
    return line['id'], round(len(a) / SR, 2)


def main():
    models = Path(sys.argv[1])
    env = {k: v for k, v in os.environ.items() if k != 'NODE_OPTIONS'}
    lines = json.loads(subprocess.run(['node', 'tools/audio/lines.ts'], cwd=ROOT, env=env, capture_output=True, check=True).stdout)
    OUT.mkdir(parents=True, exist_ok=True)
    old = json.loads(STAMP.read_text()) if STAMP.exists() and '--all' not in sys.argv else {}
    times = json.loads(TIMES.read_text()) if TIMES.exists() else {}
    want = {l['id']: hashlib.sha1(json.dumps([l['text'], l['voice'], SAY]).encode()).hexdigest()[:12] for l in lines}
    todo = [l for l in lines if old.get(l['id']) != want[l['id']] or not (OUT / f"{l['id']}.ogg").exists()]
    model = Kokoro(str(models / 'kokoro.onnx'), str(models / 'voices.bin')) if todo else None
    done = {}
    with ThreadPoolExecutor(4) as pool:
        jobs = []
        for l in todo:
            text = l['text']
            for a, b in SAY.items():
                text = text.replace(a, b)
            v = l['voice']
            # Pitch shifting by resampling changes speed, so compensate up front.
            speed = v['speed'] / 2 ** (v.get('pitch', 0) / 12)
            audio, _ = model.create(text, voice=v['id'], speed=min(2, max(.5, speed)), lang='en-gb' if v['id'][0] == 'b' else 'en-us')
            jobs.append(pool.submit(finish, (l, audio.astype(np.float64))))
        for j in jobs:
            k, secs = j.result()
            done[k] = secs
    times = {k: done.get(k, times.get(k)) for k in want}
    TIMES.write_text(json.dumps(times, indent=1) + '\n')
    STAMP.write_text(json.dumps(want, indent=1) + '\n')
    for f in OUT.glob('*.ogg'):
        if f.stem not in want:
            f.unlink()
    print(f'{len(todo)} rendered, {len(want)} total, {sum(times.values()):.0f}s of speech')


main()
