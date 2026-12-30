"""Master the prologue and its separate environmental tracks.
Needs FFmpeg, numpy and the dry stereo recordings alongside suite.py's masters.
"""
from pathlib import Path
import subprocess

import numpy as np
from sfx import RNG, SR, T, add, band, bell, decay, glide, line, noise, osc, room, rumble

ROOT = Path(__file__).resolve().parents[2]
TAKES = ROOT / 'tools/.cache/score'
AUDIO = ROOT / 'public/audio'


def stereo(name):
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(TAKES / (name + '.wav')),
                                    '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'])
    return np.frombuffer(data, '<f4').reshape((-1, 2))


def master(path, samples, lufs, fade=.4):
    channels = 1 if samples.ndim == 1 else samples.shape[-1]
    length = len(samples)
    # Moderate the very wide dynamic range for playback with spoken dialogue.
    chain = (f'loudnorm=I={lufs}:LRA=8:TP=-1.6,aresample={SR},apad=whole_len={length},atrim=end_sample={length},'
             f'afade=t=in:d=0.045,afade=t=out:st={length / SR - fade:.5f}:d={fade}')
    print(path, round(length / SR, 2), 's', flush=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(channels),
                    '-i', '-', '-af', chain, '-c:a', 'libopus', '-b:a', '192k' if path.startswith('music/') else '96k',
                    str(AUDIO / (path + '.ogg'))], input=samples.astype('<f4').tobytes(), check=True)


def overture():
    # Land on the cymbal pickup into Blue Flight. Keep the original downbeat
    # 106 seconds later so the final thirty seconds still carry the gun cues.
    a, b = stereo('firstlight'), stereo('overture')
    cue = np.zeros((180 * SR, 2), dtype='f')
    start, end = round(144.82 * SR), round(146.28 * SR)
    cross = np.linspace(0, np.pi / 2, end - start)[:, None]
    cue[:end] = a[:end]
    cue[start:end] *= np.cos(cross)
    second = b[start - 106 * SR:74 * SR].copy()
    # Preserve the rise in dynamics without an album-level mismatch.
    second *= np.std(a[31 * SR:43 * SR]) / np.std(b[42 * SR:54 * SR])
    second[:end-start] *= np.sin(cross)
    cue[start:] += second
    # Release the phrase under the food estimate. Let the hall decay while
    # the pumps wind down and leave the next woodwind pickup intact.
    film = np.zeros((185*SR, 2), dtype='f')
    out = round(104.68*SR)
    pickup = round(103.74*SR)
    film[:out] = cue[:out]
    state = RNG.bit_generator.state
    slope = np.linspace(0, np.pi/2, out-pickup)[:,None]
    film[pickup:out] *= np.cos(slope)**2
    for side in (0,1):
        dry = film[pickup-SR:out, side]
        tail = room(dry, 4, .39, hi=2600, lo=145) - np.pad(dry,(0,4*SR))
        tail[:SR] *= np.linspace(0,1,SR)
        film[pickup-SR:out+4*SR,side] += tail
    RNG.bit_generator.state = state
    start = pickup + 5*SR
    film[start:] = cue[pickup:]
    film[start:out+5*SR] *= np.sin(slope)**2
    master('music/overture', film, -15.8, .22)


def ice_steps():
    # Match walking distance to each boot plant in winter.ts and family.ts.
    RNG.bit_generator.state = np.random.default_rng(139).bit_generator.state
    steps = stereo('flurry')
    # Detach four soft scrapes from the location bed. Keep the centre of each
    # crunch on heel contact, with more cloth and air in the close shot.
    samples = []
    for start in [1.01, 2.13, 3.16, 4.28]:
        take = steps[round(SR*start):round(SR*start)+int(SR*.52)]
        samples.append(take*np.hanning(len(take))[:,None]**.7/np.std(take))
    length = 6.32
    rng = np.random.default_rng(147)
    mix = np.zeros((round(length*SR), 2))
    mix[:len(steps)] = .32*np.tanh(steps/.0026)
    for size, phase, pan in [(1,0,.23),(.69,.27,.08)]:
        period = size * .367 * 64 / 16.6
        for i,at in enumerate(np.arange((.5-phase)*period,length,.5*period)):
            n = round((at-.16)*SR)
            sample = samples[(i+(1 if phase else 0))%4]
            p = np.arange(0,len(sample)-2,rng.uniform(.93,1.04)/size**.29)
            frame = p.astype(int)
            take = sample[frame] + np.diff(sample,axis=0)[frame]*(p-frame)[:,None]
            take = take[:len(mix)-n]
            close = .42 if at > 2.59 else .08
            mix[n:n+len(take)] += take * [1-pan,1+pan] * close * size
    return np.tanh(mix*.84)


def grow_room():
    # Under the long pause the last sounds are water in a return pipe and
    # a small relay. The fans lose pitch and coast to a stop.
    length = 10.6
    RNG.bit_generator.state = np.random.default_rng(411).bit_generator.state
    t = T(length)
    cut = np.maximum(0,t-2.98)
    fans = np.exp(-cut*1.5)
    motor = osc(19+fans*67) + .38*osc(52+fans*207)
    mix = []
    for side in (0,1):
        bed = stereo('glasshouse')[:,side] * 11
        bed += fans*(motor*.021 + band(noise(length),182,1080)*.044)
        parts = [(0,bed)]
        for i,at in enumerate([1.65,2.37,3.16,3.76]):
            click = band(noise(.28),80,3000)*decay(.28,.027)
            contact = osc(glide(.28, 212, 68, .023))*decay(.28,.058)
            parts.append((at+.006*side, (click+.26*contact)*(.048+i*.016)))
        for at,hz in [(4.64,1035),(7.31,920),(7.52,1084),(9.44,1210)]:
            drop = osc(glide(.19,hz*.76,hz,.007))*decay(.19,.019,.004)
            parts.append((at+.016*side,.026*drop))
        mix.append(room(add(*parts),1.87,.89,hi=3600,lo=80)[:len(t)])
    return np.stack(mix,axis=1)


def machinery():
    # Solenoid clicks and the throbbing drive of the looms. Use a separate
    # effects track so a player's music and effects faders stay independent.
    t = T(23)
    pump = np.sin(2 * np.pi * (.56 * t + .018 * t**2))
    drone = osc(51 + 1.8 * pump + .19 * t) + .33 * osc(102.85 + 3 * pump + .38 * t)
    clank = add(*[(t, room(.42 * bell(183, .45, .08) + 1.9 * band(noise(.45), 100, 1550) * decay(.45, .038),
                           1.3, 1.55)) for t in [.8, 2.47, 5.6, 7.19, 9.14, 10.36, 11.87, 12.82, 13.88, 14.72, 15.55]])
    steam = band(noise(23), 70, 360) + .25 * band(noise(23), 1900, 3650)
    base = (.19 * drone + steam) * (.82 + .35 * pump)
    return add((0, base), (.05, .44 * clank), (15.47, rumble(7.53, 2.6) * 1.8))


def squall():
    # The first pressure crack passes underneath the howling wind.
    s = 21
    t = T(s)
    gust = (.62 + .29 * np.sin(2.72 * t) + .25 * np.cos(.98 * t + 1))
    wind = band(noise(s), 35, 440) + gust * band(noise(s), 510, 840)
    wire = osc(407 + 30 * gust + 19 * np.sin(t * 3.3))
    crack = room(band(noise(1), 280, 3800) * decay(1, .08) + .32 * osc(glide(1, 980, 77, .05)) * decay(1, .18), 1.6, 1.2)
    return add((0, wind * (.45 + .42 * gust) + .014 * wire * gust),
               (5.86, .26 * crack), (6.31, rumble(5, 1.5) * .44), (11.35, .14 * crack))


def district():
    # The turbine drones behind running water and muffled conversation.
    rng = np.random.default_rng(2207)
    t = T(6.5)
    pump = osc(52 + .4 * np.sin(2.4*t))*.044
    channels = []
    for side in range(2):
        water = band(noise(6.5), 220, 2400) * (.087 + .033*np.sin(t*3.3 + side))
        parts = [(0, water + pump*.35 + band(noise(6.5), 48, 710)*.16)]
        for n in range(16):
            hz = rng.uniform(104, 272)
            for at in np.arange(.04, 6.36, rng.uniform(.18, .41)):
                if rng.random() < .28:
                    continue
                pitch = glide(.22, hz*rng.uniform(.96, 1.17), hz*rng.uniform(.92, 1.11))
                hum = osc(pitch)*.52 + osc(pitch*2)*.38 + osc(pitch*4)*.6
                parts.append((at, hum * np.sin(np.pi*T(.22)/.22)**2 * rng.uniform(.01,.042)))
        for at in np.arange(.1+side*.15, 6.44, .48):
            at += rng.uniform(-.045,.045)
            level = rng.uniform(.13, .31)
            parts.append((at, (band(noise(.36), 500, 4000) + osc(glide(.36, 144, 76, .025))) * decay(.36, .033) * level))
            parts.append((at + .1, band(noise(.36), 410, 2540) * decay(.36, .055) * level))
        for at, f in [(1.3,1128),(1.41,736),(4.61,1485),(4.77,1116)]:
            parts.append((at+.02*side, bell(f,.5,.12)*rng.uniform(.05,.12)))
        channels.append(room(add(*parts), 1.72, .65)[:len(t)])
    return np.stack(channels,axis=1)


if __name__ == '__main__':
    overture()
    for name in ['quay', 'telemetry', 'infall']:
        master('sfx/' + name, stereo(name), -19)
    master('sfx/loom_drive', machinery(), -19, 1.2)
    master('sfx/ice_wind', squall(), -19, .95)
    master('sfx/district', district(), -19, .6)
    master('sfx/ice_steps', ice_steps(), -19, .37)
    master('sfx/grow_room', grow_room(), -20, .46)
