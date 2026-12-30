"""Perform local dialogue with Qwen3-TTS (Apache-2.0). Only the roles assigned to this studio in roster.json may use it.

usage: python tools/audio/voices.py cast [who ...]    invent voices and record a reference in each feeling
       python tools/audio/voices.py lines [--all]     perform new or changed lines from those references

Local voices are made up from the descriptions in actors.ts. References
live in tools/audio/cast, so a line written next year still sounds like the same person. Several takes of every line
are made and the best kept: a transcriber checks the words, and the voice print and pitch check who said them.
Needs a graphics card with 6 GB free, qwen-tts, faster-whisper and ffmpeg.
"""
import hashlib, json, os, pickle, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from roster import ROSTER, digest, require
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
os.environ.setdefault('HF_HOME', str(ROOT / 'tools/.cache/hf'))
os.environ['HF_HUB_DISABLE_TELEMETRY'] = '1'
import librosa, torch
from faster_whisper import WhisperModel
from qwen_tts import Qwen3TTSModel

OUT, REFS = ROOT / 'public/audio/voice', ROOT / 'tools/audio/cast'
TIMES, STAMP, CASTING = ROOT / 'src/story/voice-times.json', ROOT / 'tools/audio/voices.lock.json', REFS / 'casting.json'
SR = 24000
# Names the model would otherwise stumble over, and how the transcriber is likely to hear them.
SAY = {'Orihime': 'Oh-ree-hee-meh', 'Lys': 'Leese', 'Vael': 'Vale', 'Corvane': 'Cor-vane', 'Ilma': 'Eel-ma', 'PIP-9': 'Pip nine', 'ISV': 'I S V'}
TAKES = 3


def data():
    env = {k: v for k, v in os.environ.items() if k != 'NODE_OPTIONS'}
    return json.loads(subprocess.run(['node', 'tools/audio/actors.ts'], cwd=ROOT, env=env, capture_output=True, check=True).stdout)


def spoken(text):
    for a, b in SAY.items():
        text = re.sub(rf'\b{a}\b', b, text)
    return text


# ---- judging a take

def words(s):
    s = re.sub(r"[^a-z0-9' ]", ' ', s.lower().replace('-', ' '))
    return s.replace("'", '').split()


NUM = 'zero one two three four five six seven eight nine ten eleven twelve'.split()


def misread(want, got):
    """Share of the words that came out wrong. Names and digits are forgiven: only the transcriber gets those wrong."""
    a, b = [NUM[int(w)] if w.isdigit() and int(w) < 13 else w for w in words(want)], [NUM[int(w)] if w.isdigit() and int(w) < 13 else w for w in words(got)]
    d = np.arange(len(b) + 1)
    for i, x in enumerate(a, 1):
        prev, d[0] = d[0], i
        for j, y in enumerate(b, 1):
            prev, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, prev + (x != y and x[:3] != y[:3]))
    return d[-1] / max(1, len(a))


class Ear:
    def __init__(self):
        self.model = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=4, num_workers=4, download_root=None)

    def hear(self, a):
        segs, _ = self.model.transcribe(librosa.resample(a.astype(np.float32), orig_sr=SR, target_sr=16000), beam_size=2, condition_on_previous_text=False)
        return ' '.join(s.text for s in segs)


def pitch(a):
    f, on, _ = librosa.pyin(a.astype(np.float32), fmin=55, fmax=520, sr=SR, frame_length=2048, hop_length=512)
    f = f[on & np.isfinite(f)]
    return (float(np.median(f)), float(np.std(12 * np.log2(f / np.median(f))))) if len(f) > 6 else (0., 0.)


def tidy(a):
    """Cut the silence at both ends."""
    loud = np.abs(a) > .012
    if not loud.any():
        return a
    return a[max(0, np.argmax(loud) - 700):len(a) - max(0, int(np.argmax(loud[::-1])) - 2600)]


def load(name):
    m = Qwen3TTSModel.from_pretrained(f'Qwen/Qwen3-TTS-12Hz-1.7B-{name}', device_map='cuda:0', dtype=torch.bfloat16)
    return m


def prints(base, takes):
    return [torch.nn.functional.normalize(base.model.extract_speaker_embedding(audio=a.astype(np.float32), sr=SR).float().flatten(), dim=0).cpu() for a in takes]


# ---- inventing the voices

def casting(only):
    d = data()
    REFS.mkdir(exist_ok=True)
    book = json.loads(CASTING.read_text()) if CASTING.exists() else {}
    need = {}
    for l in d['lines']:
        need.setdefault(l['who'], {'calm'}).add(l['feel'])
    who = only or [w for w in d['actors'] if w not in ROSTER and (w not in book or not need.get(w, set()) <= set(book[w]))]
    for actor in who:
        if actor in ROSTER:
            sys.exit(f'{actor} already has a locked voice in roster.json.')
    N = 8
    torch.manual_seed(7)
    model, raw = load('VoiceDesign'), {}
    jobs = [(w, f, i) for w in who for f in sorted(need.get(w, {'calm'})) for i in range(N)]
    for at in range(0, len(jobs), 12):
        some = jobs[at:at + 12]
        t = time.time()
        wavs, _ = model.generate_voice_design(text=[d['feels'][f]['say'] for _, f, _ in some], language=['English'] * len(some), instruct=[f"{d['actors'][w]['voice']} {d['feels'][f]['play']}" for w, f, _ in some], max_new_tokens=260)
        for j, a in zip(some, wavs):
            raw[j] = tidy(np.asarray(a))
        print(f'{at + len(some)}/{len(jobs)} auditions, {time.time() - t:.0f}s', flush=True)
    del model
    torch.cuda.empty_cache()
    base, ear = load('Base'), Ear()
    with ThreadPoolExecutor(6) as pool:
        heard = dict(zip(jobs, pool.map(lambda j: ear.hear(raw[j]), jobs)))
        tone = dict(zip(jobs, pool.map(lambda j: pitch(raw[j]), jobs)))
    face = dict(zip(jobs, prints(base, [raw[j] for j in jobs])))
    for w in who:
        lo, hi = d['actors'][w]['pitch']
        say = {f: d['feels'][f]['say'] for f in d['feels']}
        faults = lambda j: misread(say[j[1]], heard[j]) * 3 + (0 if lo * (1 if j[1] not in ('shout', 'shock') else .9) <= tone[j][0] <= hi * (1.7 if j[1] in ('shout', 'shock') else 1) else .5)
        feels = sorted(need.get(w, {'calm'}))
        # The set of recordings that sound most like one person: try each calm take as the anchor
        best = None
        for a in [j for j in jobs if j[0] == w and j[1] == 'calm']:
            picks = {f: max((j for j in jobs if j[0] == w and j[1] == f), key=lambda j: float(face[a] @ face[j]) - faults(j)) for f in feels}
            picks['calm'] = a
            score = np.mean([float(face[a] @ face[j]) for j in picks.values()]) - faults(a) - np.mean([faults(j) for j in picks.values()]) + min(3, tone[a][1]) * .02
            if best is None or score > best[0]:
                best = (score, picks)
        book[w] = {}
        for f, j in best[1].items():
            a = raw[j] / np.abs(raw[j]).max() * .8
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '96k', str(REFS / f'{w}-{f}.ogg')], input=a.astype('<f4').tobytes(), check=True)
            book[w][f] = {'like': round(float(face[best[1]['calm']] @ face[j]), 3), 'pitch': round(tone[j][0]), 'misread': round(misread(say[f], heard[j]), 3), 'take': j[2]}
        print(w, json.dumps(book[w]), flush=True)
    CASTING.write_text(json.dumps(book, indent=1) + '\n')


# ---- the finished sound

def band(a, lo, hi, n=6):
    f = np.fft.rfft(a)
    q = np.fft.rfftfreq(len(a), 1 / SR)
    f *= 1 / (1 + (lo / np.maximum(q, 1)) ** n) / (1 + (q / hi) ** n)
    return np.fft.irfft(f, len(a))


def hall(a, secs, wet):
    n = int(SR * secs)
    ir = band(np.random.default_rng(4).standard_normal(n) * np.exp(-np.linspace(0, 6.5, n)), 250, 4500)
    ir /= np.sqrt((ir ** 2).sum())
    size = len(a) + n
    return np.concatenate([a, np.zeros(n)]) * (1 - wet * .4) + np.fft.irfft(np.fft.rfft(a, size) * np.fft.rfft(ir, size), size) * wet


def treat(a, fx):
    if fx == 'radio':
        a = np.tanh(band(a, 380, 3100) * 4) * .4
        return a + np.random.default_rng(1).standard_normal(len(a)) * .0025
    if fx == 'comms':
        # A good headset: a little thin and pressed, with nothing lost
        return np.tanh(band(a, 210, 5600, 4) * 2.2) * .5
    if fx == 'robot':
        t = np.arange(len(a)) / SR
        a = a * .72 + a * np.sin(2 * np.pi * 58 * t) * .42
        d = int(SR * .009)
        a[d:] += a[:-d] * .4
        return band(a, 240, 6500, 4)
    if fx == 'hall':
        return hall(a, 1.5, .42)
    return a


def master(a, fx, path):
    a = treat(tidy(a).astype(np.float64), fx)
    a = band(a, 70, 11500, 4)
    a = a / np.sqrt((a[np.abs(a) > .02 * np.abs(a).max()] ** 2).mean()) * .125
    a = np.tanh(a * 1.15) / 1.15
    n = 240
    a[:n] *= np.linspace(0, 1, n)
    a[-n * 4:] *= np.linspace(1, 0, n * 4)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libopus', '-b:a', '48k', str(path)], input=(np.clip(a, -1, 1) * 32767).astype('<i2').tobytes(), check=True)
    return round(len(a) / SR, 2)


# ---- performing the lines

def perform(everything):
    d = data()
    book = json.loads(CASTING.read_text())
    lines = d['lines']
    OUT.mkdir(parents=True, exist_ok=True)
    old = json.loads(STAMP.read_text()) if STAMP.exists() and not everything else {}
    times = json.loads(TIMES.read_text()) if TIMES.exists() else {}
    def ref(line):
        who, feel = line['who'], line['feel']
        return feel if who+'-'+feel in ROSTER[who]['sessions'] else 'calm'
    local_lines = [l for l in lines if ROSTER[l['who']]['service'] == 'local']
    want = {l['id']: hashlib.sha1(json.dumps([l['text'], l['who'], ref(l), l['fx'], book[l['who']][ref(l)], SAY]).encode()).hexdigest()[:12] for l in local_lines}
    remote = json.loads((STAMP.parent / 'eleven.lock.json').read_text(encoding='utf8'))
    sound = json.loads((STAMP.parent / 'sound.lock.json').read_text(encoding='utf8'))
    if remote.keys() & sound.keys():
        sys.exit('A line has two recording sources. Check the cast locks.')
    remote.update(sound)
    for line in lines:
        key = line['id']
        service = ('sound' if key in sound else 'eleven') if key in remote else 'local'
        role = ROSTER[line['who']]
        if role['service'] != service:
            sys.exit(f"{key} requires its assigned {role['service']} recording. No substitutions.")
        if service == 'local':
            require(line['who'],service)
        if service == 'local' and role['model'] != 'Qwen/Qwen3-TTS-12Hz-1.7B-Base':
            sys.exit('This local model has not been assigned to ' + line['who'])
    for line in lines:
        key = line['id']
        if key in remote:
            take = remote[key]
            if (take['actor'] != line['who'] or any(take[k] != line[k] for k in ('text', 'fx', 'feel'))
                    or key not in times or not (OUT / f'{key}.ogg').is_file()):
                studio = 'lastbell.py' if key in sound else 'eleven.py'
                sys.exit(f'{key} needs an updated recording. Check {studio} before mastering the rest.')
            want[key] = ('sound:' if key in sound else 'eleven:') + take['take']
    todo = [l for l in lines if l['id'] not in remote and
            (old.get(l['id']) != want[l['id']] or not (OUT / f"{l['id']}.ogg").exists())]
    local_book = json.loads((STAMP.parent / 'local.lock.json').read_text(encoding='utf8'))
    for line in local_lines:
        key = line['id']
        if line not in todo and digest(OUT / f'{key}.ogg') != local_book[key]['master']:
            sys.exit(f'Changed audio for {key}. Restore its master before recording.')
    if todo:
        torch.manual_seed(11)
        base, ear = load('Base'), Ear()
        voices, faces = {}, {}
        for w, f in sorted({(l['who'], ref(l)) for l in todo} | {(l['who'], 'calm') for l in todo}):
            a, _ = librosa.load(REFS / f'{w}-{f}.ogg', sr=SR)
            voices[w, f] = base.create_voice_clone_prompt(ref_audio=(a, SR), ref_text=d['feels'][f]['say'])[0]
            faces[w, f] = prints(base, [a])[0]
        # The manner comes from the recording in that feeling, the person always from the same one
        for w, f in voices:
            voices[w, f] = replace(voices[w, f], ref_spk_embedding=voices[w, 'calm'].ref_spk_embedding)
        pool = ThreadPoolExecutor(6)
        # Half an hour of work: keep the best takes so far, so that stopping and starting again loses little
        store = ROOT / 'tools/.cache/takes.pickle'
        held = pickle.loads(store.read_bytes()) if store.exists() else {}
        kept = {l['id']: held[want[l['id']]] for l in todo if want[l['id']] in held}
        # Lines of like length together, so a batch wastes nothing on waiting for its longest
        todo.sort(key=lambda l: len(l['text']))
        for round_ in range(3):
            left = [l for l in todo if l['id'] not in kept or kept[l['id']][0] > .3]
            jobs = [l for l in left for _ in range(TAKES)]
            size = 9
            for at in range(0, len(jobs), size):
                some = jobs[at:at + size]
                t = time.time()
                wavs, _ = base.generate_voice_clone(text=[spoken(l['text']) for l in some], language=['English'] * len(some), voice_clone_prompt=[voices[l['who'], ref(l)] for l in some], max_new_tokens=int(60 + max(len(l['text']) for l in some) * 1.7))
                wavs = [tidy(np.asarray(a)) for a in wavs]
                heard, tones = list(pool.map(ear.hear, wavs)), list(pool.map(pitch, wavs))
                for l, a, h, p, f in zip(some, wavs, heard, tones, prints(base, wavs)):
                    lo, hi = d['actors'][l['who']]['pitch']
                    loud = l['feel'] in ('shout', 'shock')
                    rate = len(l['text']) / (len(a) / SR)
                    fault = misread(spoken(l['text']), h) * 2 + max(0, .75 - float(f @ faces[l['who'], ref(l)])) * 1.2 + (0 if lo * .85 <= p[0] <= hi * (1.8 if loud else 1.15) else .35) + max(0, 8 - rate) * .06 + max(0, rate - 23) * .05 - min(3, p[1]) * .02
                    if l['id'] not in kept or fault < kept[l['id']][0]:
                        kept[l['id']] = (fault, a, h, float(f @ faces[l['who'], ref(l)]))
                torch.cuda.empty_cache()
                store.write_bytes(pickle.dumps({want[k]: v for k, v in kept.items()}))
                print(f'round {round_ + 1}: {min(at + size, len(jobs))}/{len(jobs)} takes, {time.time() - t:.0f}s', flush=True)
        for l in todo:
            fault, a, h, like = kept[l['id']]
            times[l['id']] = master(a, l['fx'], OUT / f"{l['id']}.ogg")
            if fault > .3:
                print(f"CHECK {l['id']} ({fault:.2f}, like {like:.2f})\n  wanted {l['text']}\n  heard  {h}")
    times = {k: times[k] for k in want}
    TIMES.write_text(json.dumps(times, indent=1) + '\n', encoding='utf8', newline='\n')
    STAMP.write_text(json.dumps(want, indent=1) + '\n', encoding='utf8', newline='\n')
    local = {l['id']:{'actor':l['who'], 'text':l['text'], 'fx':l['fx'], 'feel':l['feel'],
             'model':ROSTER[l['who']]['model'], 'anchor':ROSTER[l['who']]['anchor'],
             'session':l['who']+'-'+ref(l),
             'source':ROSTER[l['who']]['sessions'][l['who']+'-'+ref(l)],
             'take':want[l['id']], 'master':digest(OUT / (l['id']+'.ogg'))} for l in lines if l['id'] not in remote}
    (STAMP.parent/'local.lock.json').write_text(json.dumps(local, indent=1)+'\n', encoding='utf8', newline='\n')
    print(f'{len(todo)} performed, {len(want)} total, {sum(times.values()):.0f}s of speech')


if sys.argv[1:2] == ['cast']:
    casting(sys.argv[2:])
elif sys.argv[1:2] == ['lines']:
    perform('--all' in sys.argv)
else:
    sys.exit(__doc__)
