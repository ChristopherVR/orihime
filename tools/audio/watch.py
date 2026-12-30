"""The two Reef films. Print the bridge performances with eleven.py."""
from inside import level
import numpy as np
from scipy.signal import resample_poly
from lastbell import band, hz, ramp, read, sec, write

def orchestra():
    for name,take,marks in [
        ('longwatch','Field-of-Sails',[(0,3),(3,4),(5,9),(10,10),(15,8),(17,8),(24,13),
          (28,8),(31,7),(34,3),(36,1.6),(39,2.4),(44,1.4),(49,4),(52,5),(57,1.3),
          (62,1.9),(65,.5),(67,-1),(69,2),(74,1)]),
        ('orders','We-Have-the-Channel',[(0,10),(4,13),(7,18),(14,20),(20,16),(26,16),
          (30,10),(31,6),(32,3),(38,4),(40,8),(44,7),(48,7),(52,6),(55,9),
          (60,19),(66,19),(71,15),(72,4.2),(76,4.7),(82,7)]),
    ]:
        write('music/'+name,ramp(level(read(take),marks),.028,.47),192)

def quarterdeck(walk_only=False):
    """The attack of a deck heel and the channel key are 36 ms into
    their clips. Reserve that headroom in the picture edit."""
    def blank(n):
        return np.zeros((sec(n),2))

    def put(x,source,t=0,gain=1):
        i=sec(t)
        x[i:i+len(source)]+=gain*source[:len(x)-i]

    def unit(x):
        return x/abs(x).max()

    def tap(x,position,duration):
        start=sec(position-.036)
        return unit(ramp(x[start:start+sec(duration)],.003,.061))

    def finish(name,x,peak=.76):
        if walk_only and not name.startswith('hatch_'):
            return
        room=x.copy()
        for offset,level in [(.022,.117),(.043,.082),(.074,.065),(.122,.047),(.188,.03)]:
            put(room,x[:,::-1],offset,level)
        write('sfx/'+name,peak*unit(ramp(room,.003,.044)))

    # A metal deck answers a worn boot. Keep the sole impacts separate
    # so the two turning steps can land closer and much softer.
    boots=read('quay-feet')
    for n,pos in enumerate([1.37,1.73,2.09,2.825]):
        x=blank(.56)
        dry=tap(boots,pos,.291)
        put(x,band(dry,5100,'lowpass'))
        put(x,band(resample_poly(dry,7,5,axis=0),530,'lowpass'),.009,.42)
        finish('deck_boot_'+str(n),x,.57)

    key=read('relay-key')
    click=tap(key,.655,.31)
    motor=read('Helm-pressure')
    stop=tap(motor,3.295,.38)
    air=np.random.default_rng(1753)
    for closing in [False,True]:
        x=blank(1.59)
        put(x,band(stop,2400,'lowpass'),.0,.29 if closing else .8)
        put(x,click,.065,.33 if closing else .48)
        # Two doors with slightly different motor speeds, each reversing
        # its pitch ramp on return. Sum acoustic and driven resonances.
        for n in range(2):
            t=np.arange(sec(.91))/hz
            u=t/t[-1]
            speed=np.sin(np.pi*u)**.72
            pitch=(62+6*n+speed*14+u*(-7 if closing else 4))
            drive=2*np.pi*np.cumsum(pitch)/hz
            audio=(.106*np.sin(drive)+.029*np.sin(3.02*drive)+.01*np.sin(6*drive))*speed
            noise=air.normal(size=(len(t),2))
            slide=unit(band(noise,[85,470],'bandpass'))*.63
            slide+=unit(band(noise,[930,2150],'bandpass'))*.26
            rush=np.exp(-12*u)*np.minimum(65*u,1)
            puff=unit(band(noise,[1850,6500],'bandpass'))*rush[:,None]
            put(x,(audio[:,None]+slide*speed[:,None]+.75*puff)*np.array([1-.78*n,.22+.78*n]),.133+n*.015)
        put(x,band(read('drive')[:sec(.48)],420,'lowpass'),1.059,.65)
        put(x,stop,.957 if closing else 1.036,.87 if closing else .69)
        put(x,band(resample_poly(stop,9,5,axis=0),380,'lowpass'),1.01,.68)
        put(x,tap(key,2.405,.26),1.074 if closing else 1.123,.41 if closing else .24)
        finish('door_seal' if closing else 'door_part',x)

        # The same hardware passes faster on foot. Keep the latch in its
        # original register and shorten only the middle of the motor run.
        y=blank(.91)
        put(y,band(stop,2400,'lowpass'),.0,.26 if closing else .65)
        put(y,click,.038,.26 if closing else .42)
        sweep=ramp(x[sec(.164):sec(.948)],.046,.115)
        put(y,resample_poly(sweep,6,11,axis=0),.041,.93)
        put(y,band(stop,1600,'lowpass'),.402,.68)
        put(y,tap(key,2.405,.25),.471,.38 if closing else .19)
        finish('hatch_seal' if closing else 'hatch_part',y,.64)

    # Link confirmation is the relief-band call answered in reverse.
    # Keep the click under the fingertip. The return is lower and softer.
    for opening in [True,False]:
        x=blank(.72)
        put(x,click if opening else tap(key,2.405,.3),0,.32)
        notes=[(740,.045),(880,.139)] if opening else [(659.26,.042),(554.36,.122)]
        for hz0,at in notes:
            t=np.arange(sec(.51))/hz
            a=t*2*np.pi*hz0
            y=(np.sin(a)+.155*np.sin(2.007*a)+.067*np.sin(3.014*a))
            y*=np.exp(-t*15)*(1-np.exp(-t*208))
            put(x,y[:,None],at,.22 if opening else .17)
        finish('channel_open' if opening else 'channel_clear',x,.56)


if __name__=='__main__':
    orchestra()
    quarterdeck()
