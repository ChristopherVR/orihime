"""Print Keep My Place and the synchronous feature dialogue.
Use the private stereo masters from Sound in tools/.cache/score. Only
the Opus prints, timings and mouth drawings are needed for playback."""
from pathlib import Path
from functools import lru_cache
import json
from roster import digest, require
import subprocess
import numpy as np
import scipy.signal as sig
import soundfile as sf

root=Path(__file__).resolve().parents[2]
audio=root/'public/audio'
hz=48000
sec=lambda n:round(hz*n)
gain=lambda db:10**(db/20)
db=lambda a:10*np.log10(np.mean(np.square(a))+1e-14)

@lru_cache(None)
def read(name):
    x,rate=sf.read(root/'tools/.cache/score'/(name+'.wav'),always_2d=True)
    assert rate==hz and x.shape[1]==2
    return x

def ramp(x,start=.012,tail=.08):
    y=x.copy()
    for a,d in ((y,start),(y[::-1],tail)):
        i=min(len(a),sec(d))
        if i:
            r=.5-.5*np.cos(np.linspace(0,np.pi,i))
            a[:i]*=r.reshape((i,)+(1,)*(y.ndim-1))
    return y

def band(x,cutoff,mode):
    return sig.sosfilt(sig.butter(2,cutoff,btype=mode,fs=hz,output='sos'),x,axis=0)

def write(name,x,bitrate=112):
    path=audio/(name+'.ogg')
    assert np.all(np.isfinite(x))
    peak=abs(x).max()
    assert peak<.981, (name,peak)
    print(f'{name:<32} {len(x)/hz:6.2f} s  peak {20*np.log10(peak):5.1f}  rms {db(x):5.1f}')
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(hz),'-ac','2','-i','pipe:',
                    '-c:a','libopus','-b:a',str(bitrate)+'k',str(path)],input=x.astype('<f4').tobytes(),check=True)
    return path

def music():
    from inside import level
    # These are continuations of one performance. The 86, 170 and 260
    # second joins are inside sustained notes. No fades at the seams.
    score=np.concatenate([read(name) for name in
        ('Black-Tide','The-Regent','Hold-Fast','February-Sun')])
    assert len(score)==sec(350)
    marks=[
        (0,3.7),(3,4.4),(6,5),(11,10),(16,8),(24,9),(34,9.4),(40,8.7),
        (49,10),(53,9),(55,5),(60,9),(63,13),(73,14),(77,13),
        (79,7),(82,4.6),(85,2.2),(88,0),(97,-2),(101,-3.8),(103.7,-3),
        (105.3,1),(107,1.2),(108.3,-2.5),(109,-2),(111,12),(118,15),
        (123,18),(128.3,19),(130,10),(131,5),(133,3),(137,2),(140,4.6),
        (143.7,5),(144.7,4),(146,.7),(149,2),(152.3,4),(155,1),(159,1),
        (162,7),(165,13),(172,16),(175,11),(179,7),(182,5),(185,3.2),
        (190,2.1),(195,2.6),(197,3),(201,9),(206,11),(208,8),(209,3),
        (211,-2.7),(212.75,-2.7),(214.28,2.4),(223,1.8),(231,2.25),
        (237,2.7),(243,3.1),(246,4.5),(249,11),(255,12),(261,10),
        (266,10),(270,14),(274,11),(282,9),(285,9),(287,2),(290,-3.7),
        (292.8,-3.7),(294.25,.9),(301,1.2),(305,.4),(309,2),(311,10),
        (315,13),(322,15),(327.7,14),(329,9),(331.5,10),(334,17),
        (339,18),(342,19),(346,18),(350,12)]
    return ramp(level(score,marks),.012,1.52)

def prelude():
    from inside import level
    y=level(read('Upper-Gate'),[(0,21),(4,21),(7,17),(10,9),(13,5),(18,6),
        (21,7),(25,15),(28,12),(32,11),(37,10),(39,-.7),(40,-1),
        (41,5),(42,11),(46,15)])
    write('music/upperGate',ramp(y,.037,.5),192)

def suite(path):
    y=music()
    sf.write(path,y*(gain(-1.6)/np.max(abs(y))),hz,subtype='PCM_24')

def pressure(x):
    # Short RMS follower preserves articulation while letting quiet words through.
    envelope=sig.fftconvolve(x*x,np.hanning(5040)/2520,mode='same')
    level=10*np.log10(np.maximum(envelope,1e-11))
    return gain(np.clip((-20-level)*.28,-5,4))

def room(x,kind):
    # Diffuse tail after the early reflections. The memory is very close,
    # the metal court is long and the bridge is acoustically live but small.
    timing,bright,wet,tail={
        'forge':(.034,5600,.126,.62),'memory':(.039,5200,.084,.46),
        'shore':(.066,3800,.058,.31),'bridge':(.018,6500,.082,.26),
    }[kind]
    out=[]
    for s in range(2):
        length=sec(tail)
        r=np.random.default_rng(907+s)
        h=band(r.standard_normal(length),[165,bright],'bandpass')*np.exp(-np.linspace(0,6.4,length))
        h[:sec(.012+.005*s)]=0
        h=h/np.linalg.norm(h)
        h[sec(timing+.003*s)]+=.47
        h[sec(timing*1.7-.004*s)]-=.28
        y=sig.fftconvolve(x,h)[:len(x)]
        out.append(x+y*wet)
    return np.stack(out,axis=-1)

# Both sessions come from the same register. The handoff at the end
# of the memory is also the change from near narration to the hall.
takes={
    'pier-1':('Vane-reckoning',[(.45,4.36)],-19.6),
    'pier-2':('Vane-reckoning',[(4.63,10.06)],-20),
    'pier-3':('Vane-reckoning',[(10.17,16.36)],-19.9),
    'pier-4':('Vane-reckoning',[(16.61,19.99)],-19.8),
    'pier-5':('Vane-reckoning',[(20.82,27.34)],-19.7),
    'pier-6':('Vane-reckoning',[(28.02,34.89)],-19.4),
    'pier-7':('Vane-reckoning',[(35.68,39.61)],-19.4),
    'pier-8':('Vane-reckoning',[(40.17,42.75)],-19.6),
    'pier-9':('Vane-reckoning',[(43.73,45.83)],-20.5),
    'pier-10':('Vane-reckoning',[(46.69,52.94)],-19.7),
    'pier-11':('Vane-reckoning',[(53.93,60.67)],-19.1),
    'pier-12':('Vane-reckoning',[(61.25,66.77)],-19.1),
    'pier-13':('Vane-reckoning',[(67.61,71.87)],-19.8),
    'pier-14':('Vane-reckoning',[(72.8,78.57)],-19.8),
    'pier-16':('Vane-cinders',[(30.11,34.46)],-19.9),
    'pier-19':('Vane-cinders',[(38.39,39.421),(39.55,39.774),(39.901,40.789)],-18.3),
    'pier-21':('Vane-cinders',[(41.77,44.08),(44.178,46.92)],-18.3),
    'pier-22':('Vane-cinders',[(47.5,50.41),(50.528,52.056),(52.208,52.77)],-18.2),
    'pier-24':('Vane-cinders',[(54,54.667),(54.816,55.199),(55.32,56.967),(57.051,58.66)],-19),
    'pier-26':('Vane-cinders',[(59.88,62.092)],-19.6),
    'pier-27':('Vane-cinders',[(63.54,63.927),(64.09,65.41)],-19.7),
    'pier-29':('Vane-cinders',[(66.52,68.33),(68.557,70.58)],-19.8),
}

# The vowels in the struggle take were held too long. Bring them into
# time with the answering actor, retaining the breaths on each side.
pace={
    'atGate-0-0':(1.095,.966),'atGate-0-2':(1.10,1),'atGate-0-5':(1.06,.976),
    'atGate-0-7':(1.155,.968),'atGate-0-9':(1.18,1),'atGate-0-10':(1.104,.985),
    'forgeOut-pier-16':(1.11,.981),'forgeOut-pier-19':(1.23,.975),
    'forgeOut-pier-21':(1.205,.99),'forgeOut-pier-22':(1.224,.977),
    'forgeOut-pier-24':(1.138,.98),'forgeOut-pier-26':(1.117,.981),
    'forgeOut-pier-27':(1.053,.978),'forgeOut-pier-29':(1.089,.984),
}

# The fight was pitched for a shout over the full orchestra. We draw the
# strings back here. Bring the top notes of the same take into her speaking
# register without shifting the formants or stretching the consonants.
inflection={
    'forgeOut-pier-16':[(0,.92),(.62,.85),(1.1,.88),(2.3,.95),(2.55,.94),(3.1,.82),(3.68,.78),(4.21,.72)],
    'forgeOut-pier-19':[(0,.661),(.34,.659),(.47,.68),(.625,.736),(.94,.642),(1.24,.639),(1.44,.565),
                        (1.54,.751),(1.63,.811),(2.15,.879)],
    'forgeOut-pier-21':[(0,.91),(.67,.86),(1.9,.85),(2.4,.88),(3,.86),(4.2,.756),(4.8,.734)],
    'forgeOut-pier-22':[(0,.924),(.3,.865),(2,.825),(2.54,.86),(3.1,.85),(3.43,.901),(4.28,.787),(4.92,.71)],
    'forgeOut-pier-24':[(0,.83),(.69,.86),(1.33,.85),(1.63,.89),(2.23,.88),(2.51,.84),(3.62,.79),(4.47,.824)],
    'forgeOut-pier-26':[(0,.84),(.49,.86),(1.26,.769),(1.88,.73)],
    'forgeOut-pier-27':[(0,.915),(.62,.825),(1.26,.756),(1.6,.693)],
    'forgeOut-pier-29':[(0,.722),(.73,.75),(1.31,.764),(2.22,.856),(3,.81),(3.72,.78)],
}

def phrase(x,notes):
    from parselmouth import Sound
    from parselmouth.praat import call
    times,multipliers=np.asarray(notes).T
    source=call(Sound(x,hz),'To Manipulation',.0075,100,545)
    tier=call(source,'Extract pitch tier')
    for i in range(1,1+call(tier,'Get number of points')):
        t=call(tier,'Get time from index',i)
        pitch=call(tier,'Get value at index',i)*np.interp(t,times,multipliers)
        call(tier,'Remove point',i)
        call(tier,'Add point',t,pitch)
    call([tier,source],'Replace pitch tier')
    return call(source,'Get resynthesis (overlap-add)').values[0]

def cadence(x,speed,rate):
    filters=f'asetrate={round(hz*rate)},aresample={hz},atempo={speed/rate}'
    data=subprocess.check_output(['ffmpeg','-v','error','-f','f32le','-ar',str(hz),
        '-ac','1','-i','-','-af',filters,'-f','f32le','-'],input=x.astype('<f4').tobytes())
    return np.frombuffer(data,dtype='<f4').astype(float)

def read_index(path):
    return json.loads(path.read_text(encoding='utf8')) if path.exists() else {}

def save_index(path,data):
    path.write_text(json.dumps(data,indent=1)+'\n',encoding='utf-8',newline='\n')

def actors(extra=None):
    from passage import dialogue as train
    from inside import dialogue as gate
    rows={q['id']:q for q in json.loads(subprocess.check_output(
        ['node','tools/audio/actors.ts'],cwd=root))['lines']}
    times_path=root/'src/story/voice-times.json'
    registry=root/'tools/audio/voices.lock.json'
    delivered=root/'tools/audio/sound.lock.json'
    times,stamps,locked=map(read_index,(times_path,registry,delivered))
    all_takes={**train,**gate,**{'forgeOut-'+k:v for k,v in takes.items()}}
    assert set(all_takes)=={key for key,row in rows.items() if row['who']=='tessaly'}
    edition=extra if extra is not None else all_takes
    verified={}
    for key,(source,cuts,level) in edition.items():
        info=rows[key]
        role=require(info['who'],'sound')
        if source not in verified:
            fingerprint=digest(root/'tools/.cache/score'/(source+'.wav'))
            if role['sessions'].get(source)!=fingerprint:
                raise ValueError('Unknown voice session '+source)
            verified[source]=fingerprint
        if info['who']!='tessaly' or edition[key]!=all_takes[key]:
            raise ValueError('Unapproved dialogue edit '+key)
        parts=[ramp(read(source)[sec(start):sec(stop)].mean(axis=1),.005,.012) for start,stop in cuts]
        kind='memory' if source=='Vane-reckoning' and key not in ('forgeOut-pier-1','forgeOut-pier-14') else 'forge' if key.startswith(
            ('forgeOut-','atGate-','firstCut-','r-forge')) else 'bridge'
        x=band(np.concatenate(parts),103,'highpass')
        if key in inflection:
            x=phrase(x,inflection[key])
        if key in pace:
            x=cadence(x,*pace[key])
        if key.startswith('r-warm'):
            x=band(x,[219,5940],'bandpass')
        # Reference the loudest spoken syllables, not the air around them.
        blocks=len(x)//2400
        rms=10*np.log10(1e-13+(x[:blocks*2400].reshape(-1,2400)**2).mean(axis=1))
        x*=gain(level-np.percentile(rms,86))
        x*=pressure(x)
        x=.896*np.tanh(room(x,kind)/.896)
        path=write('voice/'+key,ramp(x,.009,.078))
        times[key]=round(len(x)/hz,3)
        master=digest(path)
        locked[key]={'actor':info['who'],'text':info['text'],'feel':info['feel'],'fx':info['fx'],
                     'take':master[:16],'master':master,'model':role['model'],'anchor':role['anchor'],
                     'session':source,'source':verified[source]}
        stamps[key]='sound:'+master[:16]
    save_index(times_path,{k:times[k] for k in rows if k in times})
    save_index(registry,{k:stamps[k] for k in rows if k in stamps})
    save_index(delivered,{k:locked[k] for k in rows if k in locked})

def foley():
    def fx(key,x,vol,up=.013,down=.26):
        x=ramp(x,up,down)
        write('sfx/'+key,x*gain(vol)/abs(x).max())
    def rate(name,percent):
        return sig.resample_poly(read(name),100,percent,axis=0)
    fx('kiln',band(read('kiln'),46,'highpass'),-5,.39,1.53)
    tide=band(read('wind-off-pier'),60,'highpass')
    fx('quayside',tide,-7,.67,1.6)
    fx('past_tide',tide[:sec(11.9)],-7,.61,2.1)
    fx('running',read('quay-feet'),-3,.07,.39)
    fx('ratchet',rate('winch-arm',72),-4,.014,.72)
    # Root and octave for the bell on the pier. The last peal moves into
    # Kaito's left earpiece with the harbor's high frequencies rolled off.
    bronze=read('bronze-bell')
    wide=rate('bronze-bell',74)[:sec(9)]
    root=rate('bronze-bell',37)[:sec(9)]
    bell=.24*bronze+.85*wide+.64*root
    fx('ferry_bell',bell,-2,.004,.94)
    fx('bell_return',band(bell[:sec(7.2)],[178,5400],'bandpass'),-3,.004,1.75)
    paper=read('Paper-and-Wool')
    fx('letter',paper[:sec(2.36)],-5)
    fx('turn_page',paper[sec(2.79):sec(4.86)],-4)
    fx('flutter',paper[sec(5.38):],-4)
    # Weight of the guard at the same instant as the scrape's bright attack.
    steel=read('Spent-Steel').copy()
    heavy=rate('Spent-Steel',49)
    steel[sec(.4):]+=1.1*heavy[sec(1.124):sec(5.724)]
    fx('fallen_steel',steel,-2,.012,.42)

def crossing():
    ice=read('Port-Ice')
    mill=read('Steam-Chest')
    def part(key,x,start,stop,db=-4,attack=.016,tail=.18):
        y=ramp(x[sec(start):sec(stop)],attack,tail)
        write('sfx/'+key,y*gain(db)/np.max(abs(y)))
    part('port_wind',ice,0,9.09,-6,.49,.66)
    part('icebound',ice,9.08,17.1,-3,.2,.52)
    part('gangway',ice,17.13,24.67,-4,.08,.39)
    part('ice_parts',ice,24.74,27.55,-2,.07,.3)
    part('wake',ice,27.56,33.64,-5,.22,.61)
    part('fog_horn',ice,33.67,45.61,-4,.28,1.75)
    part('open_valve',mill,.041,7.36,-2,.096,.6)
    part('pawl',mill,8.57,10.56,-3)
    part('sword_brace',mill,16.041,17.27,-3)
    part('sword_shear',mill,11.651,13.77,-2)
    part('steam_jet',mill,34.931,40.4,-2,.02,1.35)
    # Different knuckles on the same steel, each with a 50 ms pickup.
    # Keep the ringing tail on the second strike as we cut back to Vane.
    part('rap',mill,29.09,29.49,-1.8,.003,.041)
    part('reply_rap',mill,29.5,30.8,-1.8,.003,.32)
    part('sea_air',band(read('South-Quay'),72,'highpass'),0,40.91,-4,.77,3.22)

if __name__=='__main__':
    prelude()
    write('music/bell',music(),192)
    actors()
    foley()
    crossing()
