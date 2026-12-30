"""Print the continuous shipboard music and the passage through the Reef.

Use the original stereo Sound sessions in tools/.cache/score. The soundtrack
player and game share the Opus masters.
"""
import numpy as np
from scipy.signal import resample_poly
from inside import level, overlap
from lastbell import read, write, sec, ramp, band


def wardroom():
    # 32 bars. Preserve the rest after the clarinet, with a double bass
    # pickup from the reprise before the harp comes round again.
    y=level(read('Aboard'),[(0,19.7),(11,19),(24,18),(29,15.9),(45,16),
                            (49,17),(55,20.8),(74,20.8),(82,23.5),
                            (96,23.5),(102,22),(106,19),(109,19)])
    write('music/home',overlap(y,106.667,.34),176)


def shoals():
    # First downbeat of the battle recording at 0.29, the walking bass
    # enters at 55.29. Both pieces return every 38 bars, quarter = 96.
    movement=read('Long-Watch')
    drift=level(movement[sec(55):],[(0,24),(12,23.5),(20,22),(36,24),(40,21),
        (44,20),(56,20),(59,22),(64,21.5),(75,23),(86,22),(95,24)])
    write('music/reef',overlap(drift,95,.16),176)
    chase=level(read('Running-Reef'),[(0,10),(8,10),(10.34,4),(13.84,4.4),
        (14.7,9.9),(22,10),(27,8.5),(33,9),(34.24,4.6),(35.5,5),
        (37,10),(40,12),(49,11),(55,7),(61,7),(63,4.5),(66,2.8),
        (68.5,1.5),(70,1),(74,1.2),(75.8,2.5),(78,7),(81,10),(82,6.6),
        (85.7,4),(91,5),(93.5,6.5),(94.9,11)])
    write('music/reef_fight',overlap(chase,95,.13),176)
    # The two new picture cues are printed by watch.py.
    from watch import orchestra
    orchestra()


def calls():
    # Retune the recorded 787 Hz return to the A and F# of the flute.
    # The double attack has to read through the brass and cannon, even
    # on phone speakers. Leave the room for the next line after it.
    original=read('depth-call')[sec(.072):sec(2.63)]
    ping=np.zeros((sec(2.81),2))
    for pitch,at,vol in [(880,0,.92),(740,.295,1),(440,.004,.32),(370,.3,.41)]:
        a=sec(at)
        note=resample_poly(original,787,pitch,axis=0)[:len(ping)-a]
        ping[a:a+len(note)]+=ramp(note,.003,.32)*vol
    def fx(key,y,amount):
        write('sfx/'+key,amount*y/abs(y).max())
    fx('watch_call',ping,.82)
    button=read('relay-key')
    fx('handset',ramp(button[sec(2.12):sec(3.39)],.01,.19),.82)
    fx('transmit',ramp(button[sec(.36):sec(1.43)],.01,.28),.72)
    fx('release_key',ramp(button[sec(3.52):sec(5.32)],.01,.18),.8)
    fx('wake_line',ramp(read('wake-line'),.04,.25),.87)


if __name__ == '__main__':
    wardroom()
    shoals()
    calls()
