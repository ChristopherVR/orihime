"""Inside the Shield. Nightforge landing party, encounter and cabin dialogue.
Run after lastbell.py with the private stereo Sound sessions available.
"""
import numpy as np
from lastbell import read, actors, ramp, sec, gain, write

dialogue={
    'atGate-0-0':('Vane-cinders',[(.44,3.72)],-19),
    'atGate-0-2':('Vane-cinders',[(4.27,7.17)],-18.8),
    'atGate-0-4':('Vane-cinders',[(8.02,10.64)],-19.1),
    'atGate-0-5':('Vane-cinders',[(11.39,14.96)],-19.8),
    'atGate-0-7':('Vane-cinders',[(15.42,20.88)],-18.5),
    'atGate-0-9':('Vane-cinders',[(21.62,23.52)],-20.1),
    'atGate-0-10':('Vane-cinders',[(24.2,29.01)],-19.5),
    'firstCut-0-0':('Vane-garrison',[(7.7,10.59)],-19.1),
    'firstCut-0-2':('Vane-pier',[(18.57,21.78)],-18.1),
    'r-forgeVane-0':('Vane-pier',[(24.39,25.4)],-17.9),
    'r-forgeVaneLow-0':('Vane-pier',[(25.71,27.89)],-17.7),
    'r-warmBeds-0':('Vane-garrison',[(22.24,25.32)],-19),
    'r-warmSchool-0':('Vane-garrison',[(18.98,21.76)],-19),
    'r-warmMains-0':('Vane-garrison',[(14.11,18.58)],-18.6),
    'r-warmQuay-0':('Vane-garrison',[(25.84,29.13)],-19),
}


def level(x,marks):
    db=np.interp(np.arange(len(x))/48000,*np.asarray(marks).T)
    y=x*gain(db[:,None])
    return .963*np.tanh(y/.963)

def overlap(x,duration,seconds):
    # Carry the preceding bar and hall tail over the return to the downbeat.
    n=sec(seconds)
    length=sec(duration)
    assert len(x)>=length+n
    y=x[:length].copy()
    a=(.5-.5*np.cos(np.linspace(0,np.pi,n)))[:,None]
    y[:n]=x[length:length+n]*(1-a)+y[:n]*a
    return y

def steel():
    raw=read('vane-steel')
    ring=ramp(raw[sec(4.1):sec(7.35)],.05,.62)
    guard=ramp(raw[sec(.99):sec(2.81)],.025,.27)
    # Let the two swords answer at different pitches and pan them with the hands.
    write('sfx/regency_ring',ring/abs(ring).max()*.76)
    write('sfx/regency_guard',guard/abs(guard).max()*.71)

def music():
    take=read('Pluto-shadow')
    entry=take[:sec(41.8)]
    prelude=level(entry,[(0,13),(1.96,10),(2.68,4.6),(6.21,5.7),(8.18,18.7),
                         (16.22,22),(18,23),(22.4,21),(23,16),(24.62,10),(26,10),
                         (27.76,19),(33.42,20),(34.57,16),(35.83,8),(36.47,6.2),
                         (38.92,7),(40.23,19),(41.8,19)])
    write('music/pluto',ramp(prelude,.12,.46),192)
    # The patrol and alarm span the same game clock. All loops are
    # printed at 48 kHz and rendered by WebAudio without a time stretch.
    patrol=take[sec(41.8):]
    bars=101.5
    quiet=level(patrol,[(0,22),(30,23),(50,25),(67,25),(72,22),(76,23),(101.5,22)])
    write('music/forge',overlap(quiet,bars,.2),176)
    alarm=level(read('Hammer-dark'),[(0,6),(3,10),(17,10),(26,7),(29,8),(34,4),
        (37,3.4),(39,10),(52,11),(54.7,10),(57.48,3.8),(62,5),(73,5),
        (80,6),(82,3.2),(86,4.1),(95,4),(98,7.5),(102,7.5)])
    write('music/forge_fight',overlap(alarm,bars,.102),192)
    waltz=level(read('Vanes-Lesson'),[(0,6.5),(7,7.5),(12,9.2),(18,9.8),(22,7),
        (30,6.1),(34,7.6),(39,9.2),(44.3,10.6),(45.9,5.1),(53,4.2),(60,5.4),
        (71,3.8),(75,3.4),(81,3.6),(85,7),(91,6.6)])
    write('music/duel',overlap(waltz,91.22,.37),192)

if __name__=='__main__':
    music()
    steel()
    actors(dialogue)
