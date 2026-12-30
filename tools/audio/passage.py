"""Score and cast the two rescues. Keep the same vocal chain from the
first meeting to the end of Nightforge. Times are seconds on each reel."""
import numpy as np
from inside import level
from lastbell import actors, band, ramp, read, write, sec, gain, hz

def vane(a,b,gain=-18.8):
    return 'Vane-register',[(a,b)],gain

dialogue={
    'underRed-0-0':vane(.40,4.25),
    'underRed-0-2':vane(4.67,8.49),
    'underRed-0-4':vane(8.85,11.93),
    'underRed-0-6':vane(12.31,13.89,-19.4),
    'underRed-0-8':vane(14.22,17.63),
    'underRed-0-10':vane(18.12,21.87),
    'r-pinned-0':vane(22.17,25.03,-17.6),
    'r-doubleKnock-0':vane(25.30,28.35,-17.5),
    'passengerList-0-0':vane(28.88,30.57,-19.6),
    'passengerList-0-2':vane(8.84,10.25,-19.2),
    'passengerList-0-4':vane(32.73,35.7,-19.6),
    'passengerList-0-6':vane(36.11,38.87,-19.3),
    'passengerList-0-8':vane(39.25,42.7,-19.2),
    'passengerList-0-9':vane(42.98,45.97,-19.2),
    'twoKnocks-0-0':vane(46.31,49.09),
    'twoKnocks-0-2':vane(49.42,53.18),
    'twoKnocks-0-4':vane(53.47,57.88),
    'inTow-0-1':vane(58.24,60.39,-19.7),
    'inTow-0-3':vane(60.78,64.36,-19.7),
    'inTow-0-5':vane(64.47,67.73,-19.3),
    'inTow-0-6':vane(67.99,71.61,-19.5),
    'inTow-0-8':vane(71.93,74.21,-19.5),
    'inTow-0-9':vane(74.43,77.48,-19.5),
}

def register():
    """Catch the nib and release it on each downstroke of the last name."""
    stock=band(read('Paper-and-Wool')[:sec(1.18)],[540,11600],'bandpass')
    # Align friction to arc length. The hand accelerates into the d and
    # eases off on the final e. One quiet scrape marks the pen lifting.
    marks=[(.00,.46),(.48,.92),(.98,1.46),(1.49,1.72),(1.8,2.29),
           (2.34,2.7),(2.735,2.96),(3,3.38),(3.41,3.65),(3.69,4.11),
           (4.15,4.48),(4.51,4.85),(4.91,5.34)]
    mix=np.zeros((sec(5.61),2))
    for i,(a,b) in enumerate(marks):
        n=sec(b-a)
        t=np.arange(n)/hz
        v=.85+.116*np.cos(4.7*i)
        pos=.275+.33*(i%3)+t*v
        pos=sec(1)*(.59+.35*np.sin(9.18*pos+.22*np.sin(30*t)))*.91
        grain=stock[np.minimum(len(stock)-1,pos.astype(int))]
        snip=stock[sec(.21+.011*i):sec(.21+.011*i)+n]
        if i%2:snip=snip[::-1]
        x=.093*grain+snip
        x=band(x,8100,'lowpass')
        e=.71+.29*np.sin(i*2.33)
        x=ramp(x,.022+.012*(i%3),min(.152,.47*(b-a)))
        mix[sec(a):sec(a)+n]+=x*e/(np.sqrt(np.mean(x*x))+1e-6)
    write('sfx/pen_strokes',gain(-6)*mix/abs(mix).max())

def roof():
    # The brass cuts off on Vane's last sentence. Keep the room decay
    # over the two knocks before the first string pickup of Express.
    stock=read('Across-the-Salt')[:sec(38.2)]
    marks=[(0,6),(3,7),(6,6),(11,1),(17,1),(21,7),(24,6),(29,2),(34,1),
           (35.61,1),(36.04,-2.8),(36.58,-4.2),(37.36,1.3)]
    tail=ramp(stock[sec(37.48):][::-1],.084,.71)*.45
    cue=np.zeros((sec(39.47),2))
    cue[:len(stock)]=ramp(level(stock,marks),.045,.149)
    cue[sec(38.08):sec(38.08)+len(tail)]+=tail
    write('music/redline',cue,192)

def orchestra():
    roof()
    mars='Across-the-Salt'
    jupiter='The-Last-Thirteen'
    for name,take,start,duration,marks in [
        ('express',mars,38.2,62,[(0,6),(8,6),(11,1.7),(19,2),(42,4),(47,4.5),(55,3),(62,4)]),
        ('thirteen',mars,101,41,[(0,13),(5,11),(11,11),(13,-2),(15,3),(18,6),(24,1.2),(31,1.5),(35,.5),(37,5),(41,7)]),
        ('twoknocks',jupiter,0,28,[(0,9),(8,6),(14,8),(22,8),(25,7),(27,-4),(28,-9)]),
        ('screening',jupiter,28,62,[(0,-5),(6,0),(15,-1),(21,-3),(23,-4),(28,-.8),(35,0),(45,-2.3),(51,.5),(60,2)]),
        ('million',jupiter,91,42,[(0,7),(5,3),(9,8),(12,9),(16,4),(25,5),(28,2),(31,-4),(36,-6),(38,-2),(42,0)]),
    ]:
        music=read(take)[sec(start):sec(start+duration)]
        write('music/'+name,ramp(level(music,marks),.045,.28),192)

if __name__=='__main__':
    orchestra()
    register()
    actors(dialogue)
