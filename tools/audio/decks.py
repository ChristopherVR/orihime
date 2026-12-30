"""Interior sound beds for the evacuation, Mars and the return to the ice docks."""
import numpy as np

from opening import master
from sfx import T, SR, add, band, bell, decay, glide, line, noise, osc, room, rumble


def bridge(damage):
    # Turbines share the same fundamental on both sides. The shafts on the
    # damaged ship have gone slightly out of step. Ventilation is diffuse.
    span = 16
    t = T(span)
    pump = np.sin(t * (4.5 if damage else 2.7) + .48 * np.sin(1.9 * t))
    speed = 46.1 + .33 * pump
    if damage:
        speed *= line(span, (0, 1.08), (2.4, 1), (4.3, .96), (6.4, .98), (9, .86), (12, .89), (16, .89))
    drive = .13 * osc(speed) + .062 * osc(speed * 2.009) + .031 * osc(speed * 4.003)
    drive *= .83 + (.26 if damage else .05) * pump
    frame = add(*[(at, (.55 * rumble(1.4, .27) + .1 * bell(137, 1.4, .63)))
                  for at in ([1.26, 5.33, 8.41, 12.16] if damage else [4.92, 10.27])])
    # Relay changes, a warning bank, and the decaying chatter of a loose panel.
    clicks = [(at, band(noise(.27), 580, 3600) * decay(.27, .024) * .5)
              for at in [1.77, 1.92, 2.62, 6.32, 6.89, 10.87, 11.05]]
    if damage:
        ping = (.24 * osc(glide(.62, 553, 548)) + .048 * osc(glide(.62, 827, 820)))
        ping *= line(.62, (0, 0), (.02, 1), (.24, .6), (.62, 0))
        clicks.extend([(at, ping) for at in [1.93, 2.49, 7.54, 8.1]])
        for n in range(9):
            clicks.append((5.4 + n * .081, bell(316, .33, .12) * .26 * .87 ** n))
    switches = add(*clicks)
    fade = line(span, (0, 0), (.38, 1), (13.3, 1), (16, 0))
    channels = []
    for side in [-1, 1]:
        air = band(noise(span), 65, 530) + .19 * band(noise(span), 900, 2700)
        channel = add((0, drive + .87 * air), (.15, room(frame, 1.3, .52, 810) * (1 if damage else .42)),
                      (.07 + .015 * side, room(switches, .93, .66) * (.79 + .14 * side)))
        channels.append(channel[:len(t)] * fade)
    return np.stack(channels, axis=1)


def abandon(span, offset=0):
    # Motor-driven alarm. Let it wind down between pulses so voices can cut through.
    t = T(span) + offset
    cycle = (t + .21) % 1.86
    rotor = np.interp(cycle, [0,.14,.44,.75,1.32,1.86], [254,339,457,466,315,254])
    rotor += 2.8*np.sin(2*np.pi*8.4*t)
    level = np.interp(cycle,[0,.14,.31,.76,1.19,1.68,1.86],[.18,.38,1,.81,.44,.21,.18])
    siren = (osc(rotor) + .52*osc(rotor*1.475) + .34*osc(rotor*2.013) + .21*osc(rotor*3.022) +
             .18*osc(rotor*4.41)+.26*osc(rotor*.51))*level*(.83+.17*np.sin(87*t))
    fade = line(span, (0,0),(.08,1),(.74,.91),(1.24,.66),(span-.47,.56),(span,0))
    channels = []
    for q in [-1,1]:
        crackle = [(at, (band(noise(.3),1580,7100)+.46*noise(.3))*decay(.3,.036)*.78)
                   for at in [.13,.21,.32,1.85,2.88,2.91,3.45,5.23,5.36,6.86]]
        rattle = [(at, .72*rumble(1,.41) + .23*bell(86,1,.48)) for at in [.05,2.86,5.3]]
        alarm = room(siren, 1.08, .57, 2500, 245)[:len(t)]
        channel = add((0,.38*alarm),(.018+q*.009, .17*alarm),(.032+q*.012, room(add(*crackle,*rattle),.71,.52)))
        channels.append(channel[:len(t)]*fade)
    return np.stack(channels, axis=1)


def debris():
    # Fragments rain into the crater after the initial impact.
    rng = np.random.default_rng(2214)
    parts = []
    for i in range(2):
        rubble = [(0, rumble(4, .84) * .22), (0, band(noise(4), 86, 1790) * decay(4, 2, .32))]
        for _ in range(92):
            at = rng.uniform(.05, 3.16)
            f = rng.uniform(170, 870)
            chip = band(noise(.235), f, f * 5.5) + .61 * osc(glide(.235, f * 1.68, f, .012))
            rubble.append((at, chip * decay(.235, rng.uniform(.013, .047)) * rng.uniform(.12, .4) / (1 + at)))
        parts.append(room(add(*rubble), .61, .39)[:4 * SR])
    return np.stack(parts, axis=1)


if __name__ == '__main__':
    master('sfx/bridge', bridge(False), -21, .7)
    master('sfx/damage_control', bridge(True), -21, .95)
    master('sfx/ejecta', debris(), -20, .65)
    master('sfx/general_quarters', abandon(7.92), -20, .18)
    master('sfx/distress', abandon(5.30, 13.09), -22, .54)
