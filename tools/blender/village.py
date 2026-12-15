"""Blender 5.3 --background --factory-startup --python tools/blender/village.py"""
from pathlib import Path
from math import pi, sin, cos
from mathutils import Vector
import bpy, random

out = Path(__file__).resolve().parents[2] / "public" / "assets" / "craft"
out.mkdir(exist_ok=True)
random.seed(312)
bpy.ops.wm.read_factory_settings(use_empty=True)
parts = []
materials = {}

def material(name, color, glow=0, metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes=True
    node=mat.node_tree.nodes.get("Principled BSDF")
    rgb=[(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1.]
    node.inputs["Base Color"].default_value=rgb
    node.inputs["Metallic"].default_value=metal
    node.inputs["Roughness"].default_value=.4 if metal else .72
    if glow:
        node.inputs["Emission Color"].default_value=rgb
        node.inputs["Emission Strength"].default_value=glow
    materials[name]=mat
    return name

dark=material("Smoked fir","482b20")
wood=material("Oiled fir","8f512e")
reed=material("Split cane","c0844a")
brass=material("Bronze","da9b48",.11,.54)
iron=material("Iron","423d36",0,.45)
silk=material("Silk","bc2916",.19)
paper=material("Washi","ff993f",1.5)
light=material("Vellum","ffce77",1.45)

def coord(p):
    x,y,z=p
    return (x,-z,y)

def beam(a,b,w,d,mat,n=4,rim=.003):
    a,b=Vector(coord(a)),Vector(coord(b))
    v=b-a
    q=v.to_track_quat("Z","Y")
    if n==4:
        ring=[(-1,-1),(1,-1),(1,1),(-1,1)]
    else:
        ring=[(cos(2*pi*i/n),sin(2*pi*i/n)) for i in range(n)]
    pts=[p+q@Vector((x*w/2,y*d/2,0)) for p in [a,b] for x,y in ring]
    faces=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    faces.extend([tuple(range(n-1,-1,-1)),tuple(range(n,2*n))])
    parts.append((mat,pts,faces,rim))

def pack(name):
    vertices,faces,slots=[],[],[]
    mats=list(dict.fromkeys(item[0] for item in parts))
    for mat,pts,polys,_ in parts:
        j=len(vertices)
        vertices.extend(pts)
        faces.extend(tuple(j+i for i in poly) for poly in polys)
        slots.extend([mats.index(mat)]*len(polys))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    for mat in mats:
        mesh.materials.append(materials[mat])
    mesh.polygons.foreach_set('material_index',slots)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    if name!="Lantern":
        bevel=obj.modifiers.new("Soft timber edges","BEVEL")
        bevel.width=.0035
        bevel.segments=1
        bevel.use_clamp_overlap=False
        bevel.angle_limit=.68
        bevel.harden_normals=True
    parts.clear()
    return obj

def export(name,objs):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objs:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/(name+".glb")),export_format='GLB',
        use_selection=True,export_apply=True,export_animations=False,export_yup=True)

def circle(a,r,z):
    return (cos(a)*r,sin(a)*r,z)

# Two staggered hoops sandwich the spokes and paddle pins.
for i in range(24):
    a=i*pi/12
    for s in [-1,1]:
        z=.184*s
        for r,w in [(.973,.053),(.798,.041)]:
            beam(circle(a,r,z),circle(a+pi/12,r,z),w,w,wood if i%3 else dark)
        beam(circle(a,.091,z*.37),circle(a+.034,1.02,z),.034,.032,reed if i%3 else wood,7)
        beam(circle(a,.96,z*.91),circle(a,.96,z*1.22),.042,.042,iron,9)
        if i%2==0:
            beam(circle(a,.42,z*.7),circle(a+pi/6,.806,z),.022,.023,wood,6)
    beam(circle(a,.913,-.196),circle(a,.913,.196),.04,.04,dark,8)
    for k in range(4):
        r=.932+k*.045
        beam(circle(a,r,-.202),circle(a,r,.202),.046,.031,wood if k%2 else reed)
    if i%2==0:
        beam(circle(a+.089,.87,-.22),circle(a+.089,.87,.22),.111,.111,reed,10)
        for z in [-.166,.166]:
            beam(circle(a+.089,.87,z-.009),circle(a+.089,.87,z+.009),.12,.12,dark,10)
beam((0,0,-.27),(0,0,.27),.32,.32,dark,24)
for s in [-1,1]:
    beam((0,0,.232*s),(0,0,.265*s),.34,.34,brass,24)
rotor=pack("Rotor")
for s in [-1,1]:
    z=.355*s
    for t in [-1,1]:
        beam((t*.51,-1.51,z),(0,.057,z),.096,.094,dark)
        beam((t*.41,-1.42,z),(t*.41,-.93,z),.147,.147,wood,10)
    beam((-.43,-.81,z),(.43,-.81,z),.079,.079,wood)
    beam((-.16,0,z),(.16,0,z),.153,.166,wood)
    beam((0,0,z), (0,0,z*1.35),.111,.111,iron,20)
beam((0,0,-.42),(0,0,.42),.089,.089,iron,16)
base=pack("Trestle")
export("wheel",[rotor,base])

# A faceted silk lantern with bamboo ribs, pierced metal collars and tassels.
def radius(t):
    return .282+.179*(1-t*t)**.75
def lantern(a,t):
    return (cos(a)*radius(t),t*.64,sin(a)*radius(t))
for j in range(20):
    a=j*pi/10
    for k in range(14):
        t=k/7-1
        pts=[coord(lantern(a+u,t+v)) for u,v in [(0,0),(0,1/7),(pi/10,1/7),(pi/10,0)]]
        parts.append((paper if k<3 or k>=11 else light,pts,[(0,1,2,3)],0))
        beam(lantern(a,t),lantern(a,t+1/7),.011,.011,wood)
    for s in [-1,1]:
        for t in [.66,.72,.91]:
            beam(lantern(a,s*t),lantern(a+pi/10,s*t),.014,.014,silk if t==.72 else brass)
        beam((.28*cos(a),s*.64,.28*sin(a)),(.28*cos(a),s*.76,.28*sin(a)),.022,.022,brass,6)
    beam((.021*cos(a),-.885,.021*sin(a)),(.066*cos(a),-1.24+random.random()*.054,.066*sin(a)),.014,.014,silk)
for s in [-1,1]:
    for t,r,h,m in [(.639,.32,.044,dark),(.679,.279,.092,silk),(.746,.315,.032,brass),(.775,.254,.05,dark)]:
        beam((0,t*s,0),(0,(t+h)*s,0),r*2,r*2,m,32)
beam((0,-.8,0),(0,-.93,0),.092,.092,brass,14)
lamp=pack("Lantern")
export("lantern",[lamp])
lamp.location.x=2.1
bpy.ops.wm.save_as_mainfile(filepath=str(Path(__file__).with_name("Village.blend")),compress=True)
