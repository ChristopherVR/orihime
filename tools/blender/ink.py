"""Paint for the editable Blender cast. The game's facial masks are packed
into the file and crossfade with the corresponding sculpt controls.
"""
import json
from pathlib import Path
import bpy
import numpy as np


def linear(code):
    values=np.array(list(bytes.fromhex(code[1:])),np.float32)/255
    return np.where(values<.04045,values/12.92,((values+.055)/1.055)**2.4)


swatches=Path(__file__).resolve().parents[2]/'src/client/three/pigments.json'
PALETTE={k:np.stack([linear(code) for code in row])
         for k,row in json.loads(swatches.read_text()).items()}


def groom(actor, points, fibers, uv):
    """An editable underpainting. Use the ridge and growth direction from
    each lock, and the five game inks, in the actor's rest pose. This puts
    light across a group of locks instead of lighting every lock separately.
    """
    x,y,z=points.T
    tone,seed,kind=fibers.T
    u,t=uv.T
    dark,low,base,high,sheen=PALETTE[actor]
    def ramp(a,b,v):
        p=np.clip((v-a)/(b-a),0,1)
        return p*p*(3-2*p)
    def wash(a,b,k):
        return a+(b-a)*np.clip(k,0,1)[:,None]
    length=np.sqrt((x+2)**2+(y-1)**2+z*z).clip(min=.1)
    plane=(.55*(x+2)+.66*(y-1)+.125*z)/length
    lock=kind>.19
    crown=ramp(-4,11,y)
    ridge=np.abs(2*u-1)
    laid=ramp(.28,.46,tone)*lock
    beam=ramp(.25,.59,plane+.33*(tone-.59)-.11*ridge)
    body=(.32+.68*laid)*(.41+.59*crown)
    value=wash(dark,low,(.68+.32*beam)*(.56+.44*body))
    value=wash(value,base,body*beam)
    value=wash(value,high,(.12+.49*seed)*body*ramp(.53,.86,plane))
    value=wash(value,dark,.56*lock*ramp(.64,.99,ridge)+.12*(1-laid))

    # Paint the broad cross-light and the small, curved highlights in the
    # pilot's coils independently. Raised braids catch a second amber stroke.
    phase=u+.12*np.sin(3.8*t+seed*4.)+.14*t
    band=np.abs(.088*y+.013*z-1.099+.117*(seed-.43)+.133*(u-.5))
    mark=(1-ramp(.042,.155,band+.101*np.abs(phase-.71)))*(.43+.47*seed)
    if actor=='juno':
        arc=np.abs(phase-.51-.14*np.sin(t*3.6+seed*9.7))
        value=wash(value,dark,.31*lock)
        mark=(1-ramp(.071,.19,arc+.54*np.abs(t-.36)))*.57
    elif actor=='mira':
        loom=(kind>.62)&(kind<.73)
        crossing=np.abs(t-.43-.113*(u-.32)-.064*(seed-.3))
        copper=wash(low,base,.22+.71*laid*(1-ridge*.8))
        copper=wash(copper,high,laid*.68*(1-ridge))
        value[loom]=copper[loom]
        mark[loom]=(.39*(1-ramp(.021,.113,crossing)))[loom]
    elif actor=='adeyemi':
        beard=(x>1.9)&(y<-2.61)
        grey=wash(low,base,.21+laid*(.43+.16*seed))
        grey=wash(grey,high,laid*(1-ridge)*ramp(-14,-5,y)*.63)
        grey=wash(grey,dark,.68*ramp(.72,1,ridge))
        value[beard]=grey[beard]
    value=wash(value,sheen,mark*laid*beam)
    if actor=='ilma':
        value=wash(value,value*(.32,.57,1.06)+(.015,.063,.146),ramp(-22,-52,y))
    return np.asarray(value,np.float32)


def paint(kind, piece, data, points, rgb, uv):
    """Per-vertex underpainting in scene-linear space."""
    color = np.array(piece['color'], np.float32)
    out = np.tile(color,(len(points),1))
    if rgb is None:
        return out
    if kind == 'face':
        ear = rgb[:,2] > .5
        out[ear & (rgb[:,0] < .71)] *= (.41,.245,.23)
        out[ear & (rgb[:,1] > .24)] *= (.36,.27,.24)
        # Warm the cheeks and shade the underside of the nose.
        x,y,z = points.T
        shade = (y < -5.2) & (y > -6.6) & (x>13.76) & (np.abs(z)<1.3)
        out[shade] *= (.74,.57,.58)
        cheek = np.exp(-.11*(np.abs(z)-7)**2-.16*(y+3.82)**2)*np.clip((x-4)/6,0,1)
        out *= 1+cheek[:,None]*np.array([.105,.02,.005])
        return out
    if kind == 'hair':
        return groom(data['id'],points,rgb,uv)
    out*=rgb
    if kind=='cloth':
        r,g,b=out.T
        # A warm reflected color on the officers' ivory jackets.
        linen=(r>.56)&(g>.5)&(b>.39)&(r>b)&(g>b)
        out[linen]=out[linen]*.52+np.array([.835,.598,.421])*.48
    return out


def driver(owner, prop, rig, channel, formula='value'):
    """A single native variable. No scripted modules are needed on open."""
    d = owner.driver_add(prop).driver
    var = d.variables.new()
    var.name = 'value'
    var.type = 'SINGLE_PROP'
    var.targets[0].id = rig
    var.targets[0].data_path = 'pose.bones["Head"]["' + channel + '"]'
    d.expression = formula


def skin(name, kind, rig, maps):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    connect=mat.node_tree.links.new
    nodes.clear()
    def make(node, x, y, title=''):
        n=nodes.new('ShaderNode'+node)
        n.location=(x,y)
        if title:
            n.label=title
        return n
    def mix(a,b,f,x,y,mode='MIX'):
        m=make('MixRGB',x,y)
        m.blend_type=mode
        if isinstance(f,float):
            m.inputs[0].default_value=f
        else:
            connect(f,m.inputs[0])
        connect(a,m.inputs[1])
        connect(b,m.inputs[2])
        return m.outputs[0]

    c=make('VertexColor',-990,380,'Underpainting')
    c.layer_name='Pigment'
    color=c.outputs[0]
    if kind=='face':
        # The open cel is always visible beneath each expression. Blend
        # against fresh skin at every stage to erase the preceding line.
        under=color
        uv=make('TexCoord',-1300,-320)
        for i,(ctrl,image) in enumerate(maps):
            at=-i*345
            n=make('TexImage',-1010,at,ctrl)
            n.image=image
            n.extension='CLIP'
            connect(uv.outputs['UV'],n.inputs[0])
            cel=mix(under,n.outputs['Color'],n.outputs['Alpha'],-650,at)
            if ctrl=='Rest':
                color=cel
            else:
                v=make('Value',-615,at+149,ctrl)
                v.outputs[0].default_value=0
                driver(v.outputs[0],'default_value',rig,ctrl)
                color=mix(color,cel,v.outputs[0],-553+i*210,120-i*84)

    if kind!='lamp':
        # A deliberately shallow split across the faces, a deep ink band on
        # the dark side of a sleeve. This also works in Cycles without lights.
        geo=make('NewGeometry',-196,880)
        dot=make('VectorMath',70,773,'Key')
        dot.operation='DOT_PRODUCT'
        connect(geo.outputs['Normal'],dot.inputs[0])
        dot.inputs[1].default_value=(-.46,-.71,.53)
        ramp=make('ValToRGB',295,790,'Ink wash')
        r=ramp.color_ramp
        r.interpolation='CONSTANT'
        floor=.82 if kind=='face' else .32 if kind=='cloth' else .67
        r.elements[0].position=.0
        r.elements[0].color=(floor,floor*.84,floor*.99,1)
        r.elements[1].position=.025 if kind=='face' else .115 if kind=='cloth' else .23
        r.elements[1].color=(.96,.92,.96,1)
        r.elements.new(.69).color=(1.09,1.024,.98,1)
        connect(dot.outputs['Value'],ramp.inputs['Fac'])
        color=mix(color,ramp.outputs['Color'],1.,642,310,'MULTIPLY')
        if kind=='hair':
            facing=make('LayerWeight',39,319,'Outer strands')
            rim=make('ValToRGB',271,375)
            rim.color_ramp.interpolation='CONSTANT'
            rim.color_ramp.elements[0].position=.61
            rim.color_ramp.elements[0].color=(0,0,0,1)
            rim.color_ramp.elements[1].position=.781
            rim.color_ramp.elements[1].color=(.048,.27,.59,1)
            connect(facing.outputs['Facing'],rim.inputs[0])
            edge=make('SeparateXYZ',26,-46,'Windward edge')
            connect(geo.outputs['Normal'],edge.inputs['Vector'])
            side=make('MapRange',256,-34,'Rim light')
            connect(edge.outputs['X'],side.inputs['Value'])
            side.inputs['From Min'].default_value=-.83
            side.inputs['From Max'].default_value=.17
            side.inputs['To Min'].default_value=.84
            side.inputs['To Max'].default_value=.045
            color=mix(color,rim.outputs[0],side.outputs[0],871,331,'ADD')
    emission=make('Emission',1137,365)
    connect(color,emission.inputs['Color'])
    target=make('OutputMaterial',1372,365)
    connect(emission.outputs[0],target.inputs[0])
    return mat


def outline():
    mat=bpy.data.materials.new('Contour • ink')
    mat.use_nodes=True
    mat.diffuse_color=(.009,.004,.012,1)
    nodes=mat.node_tree.nodes
    nodes.clear()
    def make(n,x,y):
        item=nodes.new('ShaderNode'+n)
        item.location=x,y
        return item
    line=make('Emission',-70,221)
    line.inputs[0].default_value=mat.diffuse_color
    clear=make('BsdfTransparent',-70,-21)
    facing=make('NewGeometry',-357,400)
    mix=make('MixShader',216,215)
    target=make('OutputMaterial',500,247)
    links=mat.node_tree.links
    links.new(facing.outputs['Backfacing'],mix.inputs[0])
    links.new(line.outputs[0],mix.inputs[1])
    links.new(clear.outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],target.inputs[0])
    return mat
