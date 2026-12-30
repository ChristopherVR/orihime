"""Record the recurring cast in roster.json with the signed-in ElevenLabs CLI.

The default is a dry run. --credits N allows at most N credits for this invocation.
Takes are cached outside git. --install masters the cached takes and refreshes the game timings.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

import numpy as np
from roster import ROSTER, digest, require

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / 'tools/.cache/eleven'
OUT = ROOT / 'public/audio/voice'
STAMP = ROOT / 'tools/audio/eleven.lock.json'
TIMES = ROOT / 'src/story/voice-times.json'
FEEL = {'stern': 'firmly', 'warm': 'wryly', 'calm': 'matter-of-fact', 'shock': 'alarmed', 'shout': 'shouts', 'sad': 'grieving'}
DIRECTION = {
    'saturn-dawn-0': 'warmly, remembering', 'saturn-watch-0': 'reflective', 'saturn-arrival-0': 'uneasy',
    'saturn-hail-0': 'ominous', 'saturn-patrol-0': 'urgent', 'saturn-patrol-1': 'shouts',
    'saturn-loss-0': 'grave', 'saturn-loom-0': 'awed', 'saturn-weft-0': 'measured',
    'saturn-0-0': 'somber, measured', 'saturn-shadow-0': 'somber', 'saturn-noon-0': 'reflective',
    'saturn-cold-0': 'somber', 'saturn-shelter-0': 'sadly', 'saturn-signal-0': 'hopeful, steady',
    'saturn-1-0': 'somber, full voice', 'saturn-harvest-0': 'grave, measured',
    'saturn-2-0': 'hopeful', 'saturn-2-1': 'serious', 'saturn-3-0': 'grave',
    'saturn-4-0': 'brisk, reporting', 'saturn-10-0': 'commanding shout',
    'saturn-4-1': 'tense', 'saturn-left-0': 'reassuring', 'saturn-5-0': 'relieved, teasing',
    'saturn-5-1': 'warm, smiling', 'saturn-8-0': 'commanding',
    'saturn-11-0': 'steely', 'saturn-12-0': 'commanding', 'rearguard-1-1': 'urgent',
    'carrionCome-0-1': 'alarmed, shouting', 'rearguard-0-1': 'shouts in panic',
    'rearguard-1-0': 'astonished', 'rearguard-2-0': 'strained',
    'rearguard-2-1': 'desperate, voice breaks', 'rearguard-4-0': 'gently, pleading',
    'rearguard-5-0': 'fighting back tears, commanding', 'alone-0-0': 'solemn', 'alone-3-1': 'urgent', 'alone-3-2': 'commanding',
    'descent-0-0': 'precise', 'message-0-0': 'in awe', 'message-1-0': 'tenderly',
    'message-1-1': 'sadly', 'message-2-0': 'pleading', 'message-2-1': 'in disbelief',
    'message-2-2': 'matter-of-fact', 'message-3-0': 'relieved', 'message-3-1': 'resolute',
    'r-saturnStart-0': 'commanding', 'r-saturnFall-0': 'calls out, tense', 'r-saturnOut-0': 'firmly',
    'r-marsStart-0': 'firmly', 'r-marsBox-0': 'deadpan', 'r-marsDone-0': 'urgent',
    'homecoming-0-0': 'brisk radio call', 'homecoming-1-0': 'solemn, authoritative',
    'homecoming-1-1': 'decisive', 'homecoming-2-0': 'matter-of-fact', 'homecoming-2-1': 'curious',
    'homecoming-2-2': 'confident', 'homecoming-3-0': 'with awe', 'homecoming-3-1': 'proudly, measured',
    'launch-0-0': 'wryly', 'launch-0-2': 'commanding', 'launch-1-0': 'commanding',
    'launch-3-0': 'excited', 'launch-4-0': 'proud, emotional', 'launch-4-1': 'gently',
    'crossing-1-0': 'warm, resolute',
    'underRed-0-1':'surprised','underRed-0-3':'shouting urgently','underRed-0-5':'skeptical',
    'underRed-0-7':'determined','underRed-0-9':'urgent question',
    'passengerList-0-1':'catching breath','passengerList-0-3':'puzzled','passengerList-0-5':'reassuring',
    'passengerList-0-7':'matter-of-fact','twoKnocks-0-1':'relieved','twoKnocks-0-3':'brisk',
    'twoKnocks-0-5':'decisive','inTow-0-0':'teasing','inTow-0-2':'curious','inTow-0-4':'shocked',
    'inTow-0-7':'earnestly, offering',
    'dawn-0-0':'calls out sharply','dawn-0-1':'urgent','dawn-0-2':'stunned',
    'dawn-1-0':'urgent','dawn-1-1':'calls back urgently','dawn-1-2':'pressing','dawn-1-3':'brisk, blunt',
    'dawn-1-4':'insistent','dawn-1-5':'calling back, firm','dawn-1-6':'asks sharply','dawn-1-7':'certain',
    'dawn-1-8':'decisive','dawn-3-0':'commanding shout','dawn-3-1':'calling out',
    'dawn-3-2':'calling out','dawn-3-3':'terse','dawn-3-4':'shouts','dawn-3-5':'excited shout',
    'dawn-2-0':'sharp battle cry','dawn-4-0':'concerned','dawn-4-1':'stunned',
    'dawn-4-2':'in disbelief','dawn-4-3':'voice trembling','dawn-4-4':'gently, honest',
    'dawn-4-5':'grave, full voice','dawn-5-0':'solemn, heartfelt',
    'firstJump-0-0':'dry humor','firstJump-0-1':'dryly','firstJump-1-0':'explaining casually',
    'firstJump-1-1':'skeptical','firstJump-1-2':'deadpan','firstJump-2-0':'rallying the crew',
    'carrionIn-0-0':'tense','carrionIn-0-1':'contained grief','carrionIn-1-0':'cold, determined',
    'carrionOut-0-0':'stunned','carrionOut-0-1':'somber','carrionOut-0-2':'bitter',
    'carrionOut-0-3':'weary, kind',
    'forgeIn-0-0':'calls out','forgeIn-0-1':'serious, clear','forgeIn-0-2':'crisp',
    'forgeIn-0-3':'surprised','forgeIn-1-0':'eager','forgeIn-1-1':'skeptical, amused',
    'forgeIn-1-2':'protesting','forgeIn-1-3':'dryly','forgeIn-1-4':'chuckles, smiling',
    'forgeIn-2-0':'warm, sincere',
    'atGate-0-1':'honestly, ashamed','atGate-0-3':'insistent','atGate-0-6':'urgent, persuading',
    'atGate-0-8':'hurt, angry','atGate-0-11':'remembering','firstCut-0-1':'resolute',
    'forgeOut-pier-0':'winded, bitter anger','forgeOut-pier-15':'reassuring, full voice',
    'forgeOut-pier-17':'steady, asking for help','forgeOut-pier-18':'urgent, calling out',
    'forgeOut-pier-20':'urgent','forgeOut-pier-23':'calls out, determined',
    'forgeOut-pier-25':'pleading, voice catching','forgeOut-pier-28':'steady, tender',
    'forgeOut-pier-30':'grief under control, giving the order',
    'forgeOut-2-0':'astonished','forgeOut-2-1':'overwhelmed with joy','forgeOut-year-0':'somber',
    'forgeOut-3-0':'brisk, questioning','forgeOut-order-0':'wry','forgeOut-order-1':'commanding',
    'forgeOut-4-0':'pleased','forgeOut-4-1':'brisk announcement','forgeOut-4-2':'steady countdown',
    'forgeOut-4-3':'triumphant shout',
    'forgeOut-post-0':'reading a letter aloud, gentle','forgeOut-post-1':'reading aloud, wry',
    'forgeOut-post-2':'warm, trying not to laugh',
    'reefIn-0-0':'breathless, reporting','reefIn-0-1':'urgent, direct','reefIn-0-2':'calls back, exasperated',
    'reefIn-1-0':'surprised, alert','reefIn-1-1':'brisk','reefIn-1-2':'alarmed, quickening',
    'reefIn-1-3':'commanding','reefIn-1-4':'horrified, full voice','reefIn-1-5':'realizing, tense',
    'reefIn-1-6':'tense, demanding','reefIn-1-7':'urgent shout','reefIn-1-8':'commanding shout',
    'reefIn-1-9':'frantic','reefIn-1-10':'alarmed','reefIn-1-11':'shouts sharply',
    'reefOut-0-0':'urgent, clear','reefOut-0-1':'reading aloud, solemn',
    'reefOut-0-2':'firm, direct','reefOut-0-3':'calling out a report','reefOut-0-4':'earnest, full voice',
    'reefOut-0-5':'firm','reefOut-0-6':'formal, hailing','reefOut-0-7':'declares formally, commanding',
    'reefOut-0-8':'moved, determined','reefOut-1-0':'brisk report','reefOut-1-1':'brisk',
    'reefOut-1-2':'dry humor','reefOut-1-3':'lightly amused','reefOut-1-4':'explaining brightly',
    'glassOut-1-0':'guarded','glassOut-1-1':'gentle but firm','glassOut-1-2':'resolute',
    'choirIn-0-2':'grave','gateIn-0-1':'confident','gateIn-0-3':'dryly',
    'gateIn-1-0':'inspiring, building','gateOut-0-1':'respectful',
    'crossing-0-1':'fondly','crossing-0-2':'wistful','crossing-1-1':'warm, moved',
    'crossing-2-0':'reflective','crossing-3-0':'assured','crossing-4-0':'solemn, hopeful',
    'secretPenelope-0-1':'vulnerable','penelopeLog-0-1':'holding back tears',
    'r-forgeQuiet-0':'low, clear','r-forgeStart-0':'wry','r-reefDown-0':'announcing solemnly',
    't-kaito4-0':'shaken','t-kaito4-1':'somber','t-kaito4-a0':'remembering, regret','t-kaito4-b0':'wry, gentle',
}
SAY = {'Orihime': 'Oh-ree-hee-meh', 'Lys': 'Leese', 'Ilma': 'Eel-ma'}


def take_id(role, performance):
    return hashlib.sha256(json.dumps([role['model'], role['voice'], performance]).encode()).hexdigest()[:16]


def verify_request(row, performance, path):
    role = require(row['who'], 'eleven')
    take = take_id(role, performance)
    if path.name != f"{row['id']}-{take}.wav":
        raise ValueError(f"{row['id']}: wrong recording for this line or actor")
    return take


def receipt(row, performance, path):
    return {'actor':row['who'], 'take':verify_request(row,performance,path), 'source':digest(path)}


def verify_source(job, locked):
    """Approved sources travel with the project as hashes. Unreleased takes
    have a receipt next to the WAV, created by the recording command."""
    row, performance, path = job
    actual = receipt(row, performance, path)
    approved = locked.get(row['id'], {})
    if approved.get('take') != actual['take']:
        sidecar = path.with_suffix('.json')
        if not sidecar.exists():
            raise ValueError(f'{path.name}: no recording receipt. Cannot verify this source.')
        approved = json.loads(sidecar.read_text(encoding='utf8'))
    if any(approved.get(k) != v for k,v in actual.items()):
        raise ValueError(f"{row['id']}: actor or raw recording differs from the approved take")
    return actual


def script():
    rows = json.loads(subprocess.check_output(['node', 'tools/audio/actors.ts'], cwd=ROOT))['lines']
    for row in rows:
        if ROSTER[row['who']]['service'] != 'eleven':
            continue
        role = require(row['who'], 'eleven')
        text = row['text'].replace('’', "'")
        for name, pronunciation in SAY.items():
            text = text.replace(name, pronunciation)
        direction = DIRECTION.get(row['id'], FEEL[row['feel']])
        if row['id'].startswith('t-') and row['id'] not in DIRECTION:
            direction = {'sad':'reflective', 'stern':'earnest', 'calm':'conversational',
                         'warm':'smiling', 'shout':'excited', 'shock':'surprised'}[row['feel']]
        if row['id'].startswith('r-') and row['id'] not in DIRECTION and row['feel']=='calm':
            direction = 'clearly'
        performance = f'[{direction}] {text}'
        fingerprint = take_id(role, performance)
        yield row, performance, CACHE / f"{row['id']}-{fingerprint}.wav"


def cli(*args):
    # Avoid the npm .cmd wrapper and its second round of shell expansion on Windows.
    exe = shutil.which('elevenlabs')
    if not exe:
        sys.exit('Install @elevenlabs/cli and run elevenlabs auth login first.')
    cmd = [exe]
    if os.name == 'nt' and exe.lower().endswith('.cmd'):
        cmd = ['node', str(Path(exe).parent / 'node_modules/@elevenlabs/cli/bin/cli.js')]
    return subprocess.check_output([*cmd, *args], cwd=ROOT)


def usage():
    return json.loads(cli('user', 'subscription', 'get', '--query', '[character_count, character_limit]'))


def record(jobs, cap):
    if not jobs:
        return
    for row, text, path in jobs:
        verify_request(row,text,path)
        if path.exists():
            raise ValueError(f'{path.name}: recording already exists')
    CACHE.mkdir(parents=True, exist_ok=True)
    start, limit = usage()
    ceiling = min(start + cap, limit)
    reserved = start
    for row, text, path in jobs:
        # Standard premade v4 rate is one credit per character, including directions.
        reserved = max(reserved, usage()[0]) + len(text)
        if reserved > ceiling:
            sys.exit(f"Credit limit reached before {row['id']}. No more requests sent.")
        print(f"{row['id']}  {len(text)} characters, {reserved - start} reserved", flush=True)
        tmp = path.with_suffix('.part.wav')
        if tmp.exists():
            sys.exit(f'Interrupted recording for {row["id"]}. Check {tmp.name} before paying for a second take.')
        role = require(row['who'], 'eleven')
        cli('text-to-speech', 'convert', '--model-id', role['model'], '--voice-id', role['voice'],
            '--text', text, '--output-format', 'wav_24000', '--output', str(tmp))
        subprocess.run(['ffmpeg', '-v', 'error', '-xerror', '-i', str(tmp), '-f', 'null', '-'], check=True)
        tmp.replace(path)
        path.with_suffix('.json').write_text(json.dumps(receipt(row,text,path),indent=1)+'\n', encoding='utf8')
    print('Characters submitted:', sum(len(text) for _, text, _ in jobs))


def master(row, path, dst):
    sr = 24000
    samples = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-'])
    a = np.frombuffer(samples, dtype='<f4').astype(np.float64)
    # Trim the throat clear on this specific print. Future performances keep their own attack.
    if path.stem == 'r-forgeStart-1-61575fc14d290fc3':
        a = a[sr:]
    loud = np.flatnonzero(np.abs(a) > max(.001, .014 * np.max(np.abs(a))))
    if not len(loud):
        raise ValueError(f'Empty take: {path.name}')
    a = a[max(0, loud[0] - 1100):loud[-1] + 3500]
    # Answer Vane from the same spot on the metal floor. Keep the
    # departing ferry intercom and the coda close and dry.
    if row['id'].startswith(('atGate-','forgeOut-pier-','firstCut-')) and row['id']!='forgeOut-pier-30':
        from lastbell import room, ramp
        import scipy.signal as sig
        hall=room(sig.resample_poly(np.pad(a,(0,1200)),2,1),'forge')
        a=ramp(sig.resample_poly(hall.mean(axis=1),1,2),.004,.055)
    # Flight deck, fighter and ship-to-ship transmissions have narrower bandwidth.
    fx = row['fx']
    comm = (fx == 'comms' or row['who'] == 'elias' or (row['who'] == 'juno' and not fx)
            or (row['who'] == 'adeyemi' and not row['id'].startswith('homecoming-')))
    filters = ['highpass=f=85']
    if comm:
        filters += ['highpass=f=175', 'lowpass=f=6100', 'equalizer=f=2300:t=q:w=1:g=2.5']
    if fx == 'robot':
        a *= .85 + .25 * np.sin(2 * np.pi * 58 * np.arange(len(a)) / sr)
        filters += ['aecho=0.85:0.9:11:0.35']
    if fx == 'hall':
        filters += ['aecho=0.9:0.9:55|110|180:0.22|0.12|0.08']
    filters += ['loudnorm=I=-18:TP=-2:LRA=8', 'aresample=24000', 'afade=t=in:d=0.006', 'areverse', 'afade=t=in:d=0.03', 'areverse']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-',
                    '-af', ','.join(filters), '-c:a', 'libopus', '-b:a', '64k', str(dst)], input=a.astype('<f4').tobytes(), check=True)
    return round(float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(dst)])), 2)


def install(jobs):
    for row, _, path in jobs:
        require(row['who'], 'eleven')
        if not path.exists():
            sys.exit(f'Missing take: {path.name}')
    if not jobs:
        return
    times = json.loads(TIMES.read_text())
    locked = json.loads(STAMP.read_text(encoding='utf8')) if STAMP.exists() else {}
    registry_path = STAMP.with_name('voices.lock.json')
    registry = json.loads(registry_path.read_text(encoding='utf8'))
    sound_path = STAMP.with_name('sound.lock.json')
    sound = json.loads(sound_path.read_text(encoding='utf8'))
    sources=[verify_source(job, locked) for job in jobs]
    # Validate and master the whole batch before replacing any playback file.
    with tempfile.TemporaryDirectory(dir=OUT) as stage:
        files=[]
        for (row, performance, path), source in zip(jobs, sources):
            key=row['id']
            dst=Path(stage) / (key + '.ogg')
            times[key] = master(row, path, dst)
            locked[key] = {**source,'text':row['text'], 'fx':row['fx'], 'feel':row['feel'],
                           'performance':performance, 'master':digest(dst)}
            sound.pop(key, None)
            registry[key] = 'eleven:' + source['take']
            files.append(dst)
        for dst in files:
            dst.replace(OUT / dst.name)
    for file, data in [(TIMES, times), (STAMP, locked), (registry_path, registry), (sound_path, sound)]:
        file.write_text(json.dumps(data, indent=1) + '\n', encoding='utf8', newline='\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('ids', nargs='*')
    parser.add_argument('--credits', type=int, default=0)
    parser.add_argument('--install', action='store_true')
    opt = parser.parse_args()
    jobs = [j for j in script() if not opt.ids or j[0]['id'] in opt.ids]
    if opt.ids and len(jobs) != len(set(opt.ids)):
        parser.error('Unknown line or role assigned to another studio.')
    # A fresh checkout has the masters, not the private production cache. Never bill for those again.
    locked = json.loads(STAMP.read_text(encoding='utf8')) if STAMP.exists() else {}
    def current(job):
        row, _, path = job
        stamp = locked.get(row['id'], {})
        if path.exists():
            verify_source(job, locked)
        same_take = stamp.get('take') == path.stem.split('-')[-1]
        game = OUT / (row['id'] + '.ogg')
        current_master = game.is_file() and stamp.get('master') == digest(game)
        if same_take and not path.exists() and not current_master:
            sys.exit(f"{row['id']}: restore the approved audio or source file before recording.")
        return (same_take and current_master and stamp.get('fx') == row['fx']
                and stamp.get('actor') == row['who'] and stamp.get('feel') == row['feel']
                and stamp.get('text') == row['text'])
    jobs = [j for j in jobs if not current(j)]
    jobs.sort(key=lambda j: 0 if j[0]['id'].startswith('reefIn-') else 1 if j[0]['who']=='maro' else 2 if j[0]['id'].startswith('reefOut-') else 3)
    need = [j for j in jobs if not j[2].exists()]
    print(len(need), 'new takes,', sum(len(j[1]) for j in need), 'characters', flush=True)
    if opt.credits > 0:
        record(need, opt.credits)
    if opt.install:
        install(jobs)
