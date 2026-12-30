"""The four flight officers. Lofted cheek, jaw and forehead loops with
expression targets. The same surface takes the live eye and mouth painting.
"""
from math import sin, cos, pi, exp, copysign
from forms import mesh, material, step, world, Vector, curve

# Each ring specifies height, centre of the face, distance to the ear,
# back of the skull and forward position at the widest part of the jaw.
# Ease from the flat orbital plane into a long, nearly straight jawline.
PROFILES = {
    'kaito': ('#EDAB79', 3.17, [
        (17.3,-1,.52,-2,-1.4), (16.3,5.6,6.4,-9.2,-1.4),
        (13.7,10,10.1,-14,-1.1), (10,13,11.8,-16.4,-.76),
        (6.1,14.2,12.6,-17.26,-.32), (3,14.42,12.5,-17.1,-.18),
        (0,13.7,12.29,-16.2,-.26), (-3.2,13.68,12.24,-14.2,-.11),
        (-6.8,13.54,11.91,-10.2,.31), (-9.8,13.36,11.06,-5.15,1.5),
        (-11.62,13.31,10.41,-.07,3.25), (-13.61,13.12,7.94,3.68,6.72),
        (-15.41,13.08,5.56,7.24,9.24), (-16.63,12.96,3.11,10.08,11.59),
        (-17.08,12.82,1.14,11.95,12.46)]),
    'mira': ('#F4BD9D', 2.93, [
        (17.2,-1,.52,-2,-1.4), (16.2,5.44,6.42,-9.3,-1.4),
        (13.3,10.52,9.8,-14,-1.2), (10.1,13.17,11.63,-16.4,-.67),
        (6.2,14.2,12.24,-17,-.48), (3,14.06,12.18,-16.53,-.33),
        (0,13.37,11.84,-15.44,-.14), (-3,13.45,11.76,-12.82,.05),
        (-6.5,13.18,11.28,-8.31,.78), (-9,13.02,10.41,-4.08,2.13),
        (-11.7,12.85,8.84,.18,4.83), (-13.6,12.68,6.87,4.67,7.53),
        (-15.44,12.68,4.24,8.08,10.28), (-16.64,12.31,2.31,10.73,11.55),
        (-16.98,12.21,.43,11.64,11.93)]),
    'juno': ('#995539', 3.18, [
        (17,-.93,.56,-2,-1.4), (16.2,5.8,6.83,-9.1,-1.3),
        (13.46,10.62,10.04,-14.34,-.96), (9.5,13.33,11.7,-16.2,-.64),
        (6.1,14.13,12.34,-17.22,-.45), (3,14.05,12.29,-16.65,-.44),
        (0,13.28,12.15,-15.78,-.17), (-3.3,13.48,12.16,-13.32,.0),
        (-6,13.34,11.55,-10.12,.43), (-9,13.22,10.5,-5.21,2.02),
        (-11.6,12.95,8.66,-.77,4.42), (-13.84,12.76,6.29,4.5,8),
        (-15.66,12.76,3.88,8.44,10.21), (-16.5,12.53,1.86,10.48,11.43),
        (-16.94,12.27,.44,11.71,12.)]),
    'reyes': ('#C8845D', 3.47, [
        (17.42,-.91,.55,-2,-1.42), (16.3,5.8,6.6,-9.4,-1.42),
        (13.23,10.41,10.21,-14.1,-1.17), (10.31,12.9,11.89,-16.61,-.68),
        (6.46,14,12.8,-17.36,-.53), (3,14.23,12.68,-17.35,-.34),
        (0,13.55,12.51,-16.33,-.4), (-3.1,13.45,12.29,-14.49,-.22),
        (-6.92,13.24,11.83,-10.4,.38), (-10.3,13.07,11.29,-4.63,1.68),
        (-12.43,12.89,10.53,-.38,4.03), (-14.06,12.61,8.38,3.71,7.19),
        (-16.04,12.63,6.04,7.14,9.75), (-17.27,12.57,3.13,10.11,11.6),
        (-17.64,12.43,.51,11.74,12.11)]),
}


def g(x, r):
    return exp(-.5*(x/r)**2)


def sculpt(name, custom=None):
    if custom is not None:
        skin, nose, profile, femme, lip = custom
    else:
        skin, nose, profile = PROFILES[name]
        femme = name in ('mira', 'juno')
        lip = {'kaito':.38, 'mira':.51, 'juno':.67, 'reyes':.34}[name]
    columns, rows = (60, 54) if custom and name!='tessaly' else (72, 65)
    # How far the point of the chin draws back from the lip in profile.
    taper = {'kaito':.49, 'mira':1.28, 'juno':.899, 'reyes':.54,
             'ilma':1.42, 'maro':.72, 'elias':1.07, 'adeyemi':.64,
             'vael':1.12, 'corvane':.53, 'tessaly':.92,
             'sister':.94, 'brother':.72}[name]
    jawline = {'kaito':.41,'mira':.391,'juno':.21,'reyes':.283,
               'ilma':.48,'maro':.2,'elias':.5,'vael':.31,'tessaly':.16,
               'sister':.026,'brother':.11}.get(name,.06)
    rings = [Vector(row[1:]) for row in profile]
    heights = [row[0] for row in profile]
    points, uvs, faces, accents = [], [], [], []
    masks = {k: [] for k in ('Jaw', 'Round', 'Smile', 'Squint')}

    def point(x, h, z, front, tone=1., crease=0., ear=0.):
        points.append((x,h,z))
        accents.append((tone,crease,ear))
        # The glTF exporter inverts V. Use the same projected paint coordinates
        # as other characters, with the nape outside the live image.
        uvs.append((.5-z/28, .4-h/28) if front else (-.5, .4-h/28))
        center = step(1,10,x)
        chin = step(-8.55,-13.78,h)*step(-3,10,x)
        mouth = g(h+10.32,1.91)*g(z,3.97)*center
        eye = g(h-.6,1.7)*g(abs(z)-5.54,3.62)*center
        masks['Jaw'].append((-.61*chin, -1.33*chin-.39*mouth, -.04*z*mouth))
        masks['Round'].append((.8*mouth, -.18*mouth, -.39*z*mouth))
        masks['Smile'].append((-.2*mouth, .96*mouth*step(0,3.2,abs(z)), .18*z*mouth))
        masks['Squint'].append((.34*eye, -h*.52*eye, 0))

    # Insert several rings exactly where a close-up changes from the
    # lower plane of the nose into the philtrum, upper and lower lip.
    samples=[j/rows for j in range(rows+1)]
    for height in (-5.21,-6.12,-7.33,-8.74,-9.18,-9.57,-10.22,-10.73,-11.46):
        lo,hi=0.,1.
        for _ in range(17):
            mid=(lo+hi)*.5
            if curve(heights,mid)>height: lo=mid
            else: hi=mid
        if min(abs(height-curve(heights,t)) for t in samples)>.165:
            samples.append((lo+hi)*.5)
    rows=len(samples)-1
    for j,t in enumerate(sorted(samples)):
        h = curve(heights, t)
        f, width, back, centre = curve(rings,t)
        # Turn through the cheek, then narrow continuously from the angle
        # of the jaw to the chin. The ear and eyelid seats stay unchanged.
        inset=taper*step(-12,-16.77,h)
        f -= inset*.91
        centre -= inset
        back -= inset*1.12
        width -= jawline*g(h+10.7,3.47)*step(1,6,width)
        for i in range(columns):
            k = 2*i/columns-1
            a = pi*(.345*k+.655*k**3)
            u,v = cos(a),sin(a)
            z = width*copysign(abs(v)**(.93 if u>0 else 1),v)
            brow = 0 if custom else .071*g(h,4.7)
            x = centre + ((f-centre)*u**(.585-brow) if u>0 else (centre-back)*u)
            if u > 0:
                # The bridge catches a narrow wedge of light in profile.
                x += (nose-.27) * step(1.84,-5.56,h)**1.61*step(-7.22,-5.13,h)*g(z,.71+.45*step(-1,-5,h))
                x += .31*g(h+5.9,.6)*g(abs(z)-1.31,.55)
                x -= (.54 if femme else .73)*g(h-.32,1.77)*g(abs(z)-5.31,2.61)
                x += (.26 if femme else .62)*g(h-3.36,1.32)*g(abs(z)-5.2,3.44)
                x += .52*g(h+4.36,2.6)*g(abs(z)-7.3,1.76)
                x += .56*g(h+8.35,1.72)*g(z,2.78)
                x += lip*(g(h+9.02,.41)*g(z,2.52) + .81*g(h+10.16,.49)*g(z,2.39))
                x -= .16*g(h+9.56,.27)*g(z,2.31)
                x -= .24*g(h+11.63,.92)*g(z,2.74)
                x += .16*g(h+13.47,.95)*g(z,2.21)
            point(x,h,z,u>0)
            if j < rows:
                v0, v1 = j*columns+i, j*columns+(i+1)%columns
                faces.append((v0,v1,v1+columns,v0+columns))
    # Cap both ends with fans to keep all silhouette loops watertight.
    for start,y,x in [(0,heights[0]+.04,-1.43),(rows*columns,heights[-1]-.053,rings[-1][3]-taper)]:
        point(x,y,0,False)
        for i in range(columns):
            a,b = start+i,start+(i+1)%columns
            faces.append((b,a,len(points)-1) if not start else (a,b,len(points)-1))

    # A folded helix around a recessed concha. Keep the edge in profile
    # while the tragus covers the ear canal in the portrait view.
    edge = [(3.04,.3),(2.49,2.43),(.82,3.72),(-1.22,3.86),(-2.77,2.29),
            (-3.02,-.11),(-2.16,-2.46),(-.47,-3.94),(1.47,-4.06),
            (2.33,-3.53),(2.51,-2.44),(2.24,-.91),(3.04,.3)]
    loops = [(.24,-1.62,.72,0),(.76,-1.34,.66,.05),(1,-.21,.94,0),(.971,.34,1,0),
             (.854,.81,1,0),(.762,.85,.92,.02),(.736,.76,.45,.42),(.68,.44,.37,.34),
             (.539,.51,.74,.11),(.402,.68,.8,.13),(.31,.49,.4,.38),(.12,.09,.28,.4)]
    count = 36
    for side in [-1,1]:
        start = len(points)
        for j,(ratio,d,tone,crease) in enumerate(loops):
            for i in range(count):
                t = i/count
                x,y = curve([Vector(p) for p in edge], t)
                lobe = step(-1.66,-3.6,y)
                x *= ratio*(1.01 if femme else 1.11)
                y *= ratio
                x += (1-ratio)*.95-.22*y
                h = y+(1-ratio)*.16
                z = 13.24+d-x*.28+.11*y
                if j>5:
                    z += .26*sin(3*t*pi)*step(5,8,j)+.16*lobe
                    h += .47*sin(t*6*pi)*(1-ratio)
                    tone_here = tone+(1-tone)*lobe
                else:
                    tone_here = tone
                # Sit the ear just ahead of the sideburn and level the
                # lobe with the bridge of the nose in the portrait view.
                if name in ('reyes','kaito','mira'):
                    x += .94 if name == 'reyes' else .58
                    h -= .89 if name == 'reyes' else .64
                    z -= .12*x
                # The inner ridge forks toward the temple. Break the
                # concentric helix on its way into the lobe and canal.
                if name == 'tessaly':
                    x += .49
                    z += .28-.081*x
                    h += .21
                if not custom or name in ('tessaly','sister','brother'):
                    fold = g(j-8.65,1.4)*g(t-.15,.19)
                    x -= .73*fold
                    h += .71*fold-.53*g(t-.49,.113)*g(j-8.46,1.76)
                    z += .46*g(t-.88,.088)*g(j-8.65,1.62)
                    tone_here -= .169*fold + .148*g(t-.24,.22)*g(j-2.17,1.94)
                    crease *= step(-.8,1.6,h)*.61+.39
                    crease += .34*g(j-7.1,1.5)*g(t-.36,.165)
                point(x+.23,h-3.52,z*side,False,tone_here,crease*(1-lobe),1.)
                if j:
                    a,b = start+(j-1)*count+i,start+(j-1)*count+(i+1)%count
                    faces.append((a,b,b+count,a+count))
        faces.append(tuple(reversed(range(start,start+count))))
        faces.append(tuple(range(len(points)-count,len(points))))
    face = mesh(name+'_face', points, faces, material(name+'_skin',skin),
                uvs=uvs, colors=accents, outward=True)
    face.shape_key_add(name='Basis', from_mix=False)
    for label,delta in masks.items():
        block = face.shape_key_add(name=label, from_mix=False)
        # Blender 5.3 initialises a newly added shape at full influence.
        # Ship a neutral bind pose even when an importer honours GLB weights.
        block.value = 0.
        for p,d in zip(block.data,delta):
            p.co += world(d)
    return face
