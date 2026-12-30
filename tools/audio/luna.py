"""Luna, above District Six. Studio sessions in tools/.cache/score.
Preserve the silence under the order and the winding down after impact.
"""
from scipy.signal import resample_poly
from inside import level
from lastbell import read, write, ramp, sec, band, gain

def three_seconds():
    x=level(read('Three-Seconds'),[(0,18),(7,18),(10,19),(16,20),(20,22),(23,20),
        (28,19),(33,16),(37,14),(39,11),(43,8.2),(47,4.6),(50,3.8),(52.7,5),
        (54.71,0),(55.28,-1),(57.47,-1),(59,15),(61,24),(70,20),(73,28),
        (76,29),(83,22),(86,21),(90,24),(94.5,17)])
    write('music/threeSeconds',ramp(x,.054,.8),192)

def controls():
    def fx(name,x,volume):
        x=ramp(x,.018,.14)
        write('sfx/'+name,x*gain(volume)/abs(x).max())
    wire=read('Snapping-hawser')[sec(.08):]
    fx('hawser',wire,-2.48)
    levers=read('Helm-pressure')
    fx('catch',levers[sec(.27):sec(1.39)],-4)
    fx('lever',levers[sec(2.81):sec(4.41)],-2.8)
    fx('overload',resample_poly(levers[sec(6):sec(8.58)],100,73,axis=0),-2.7)
    fx('tremor',band(read('Helm-leather'),106,'highpass'),-3)

if __name__=='__main__':
    controls()
    three_seconds()
