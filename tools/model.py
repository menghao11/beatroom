"""Run with Blender --background --python tools/model.py from the project root."""
import math
from pathlib import Path
import bpy
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def material(name, color, metal=0, rough=.44, glow=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if glow:
        shader.inputs['Emission Color'].default_value = (*color, 1)
        shader.inputs['Emission Strength'].default_value = glow
    return mat

purple = material('Blackberry lacquer', (.13,.025,.23), .45,.26)
chrome = material('Polished nickel', (.48,.48,.57), .86,.21)
head = material('Coated drumhead', (.56,.49,.59), .15,.58)
black = material('Graphite', (.026,.021,.04), .2,.59)
gold = material('Hammered bronze', (.56,.28,.075), .73,.29)
groove = material('Bronze lathe marks', (.32,.14,.035), .76,.35)
wood = material('Maple', (.57,.31,.11), .05,.44)
wall = material('Charcoal wall', (.025,.016,.044), .04,.82)
panels = material('Acoustic foam', (.039,.024,.061), .03,.87)
floor = material('Smoked oak', (.044,.026,.052), .09,.66)
planks = [material('Oak tone %s'%i, (.041+i*.003,.026+i*.002,.047+i*.003),.08,.65) for i in range(4)]
mat_carpet = material('Woven violet rug', (.056,.029,.077), 0,.99)
edge = material('Rug stitching', (.12,.073,.157), 0,.92)
neon = material('Lavender tubes', (.35,.07,.85), .1,.28, 2.4)
group = None

def attach(obj, name, mat, bevel=0, smooth=False):
    obj.name = name
    obj.data.materials.append(mat)
    if group:
        obj.parent = group
    if smooth:
        for polygon in obj.data.polygons:
            polygon.use_smooth = abs(polygon.normal.z) < .96
    if bevel:
        mod = obj.modifiers.new('Rounded edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        obj.modifiers.new('Surface normals', 'WEIGHTED_NORMAL')
    return obj

def cylinder(name, xyz, radius, depth, mat, axis=(0,0,1), vertices=48, bevel=.007):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=xyz)
    obj = attach(bpy.context.object,name,mat,bevel,True)
    obj.rotation_euler = Vector(axis).to_track_quat('Z','Y').to_euler()
    return obj

def box(name, xyz, size, mat, bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz)
    obj = bpy.context.object
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return attach(obj,name,mat,bevel)

def rod(a,b,r=.016,mat=chrome):
    a,b=Vector(a),Vector(b)
    return cylinder('Hardware', (a+b)/2,r,(b-a).length,mat,b-a,12,.002)

def ring(name, xyz, radius, width, mat, axis=(0,0,1)):
    bpy.ops.mesh.primitive_torus_add(major_segments=56,minor_segments=8,location=xyz,major_radius=radius,minor_radius=width)
    obj = attach(bpy.context.object,name,mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    obj.rotation_euler=Vector(axis).to_track_quat('Z','Y').to_euler()

def instrument(name):
    global group
    group = bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(group)

def tripod(x,y,z,spread=.27):
    rod((x,y,.06),(x,y,z),.021)
    for angle in (0,2.094,4.189):
        foot=(x+spread*math.cos(angle), y+spread*math.sin(angle), .043)
        rod((x,y,.23),foot,.017)
        cylinder('Rubber foot',foot,.033,.04,black,vertices=14)

def drum(name, location, radius, depth, axis=(0,0,1), skin=head, lugs=8):
    instrument(name)
    center=Vector(location)
    up=Vector(axis).normalized()
    rotation=up.to_track_quat('Z','Y')
    cylinder('Lacquer shell', center, radius, depth, purple, up)
    for side in (-1,1):
        rim=center+side*up*depth/2
        cylinder('Drumhead',rim,radius*.975,.021,skin,up)
        ring('Nickel hoop',rim,radius,.019,chrome,up)
        ring('Inner hoop',rim+side*up*.011,radius*.945,.005,black,up)
    for i in range(lugs):
        angle=(i+.5)*2*math.pi/lugs
        radial=rotation@Vector((math.cos(angle),math.sin(angle),0))
        point=center+radial*(radius+.016)
        rod(point-up*depth*.43,point+up*depth*.43,.017)
        cylinder('Lug housing',point,.033,.083,chrome,up,12)
    return center

drum('Kick', (0,.50,.48),.46,.59,(0,-1,0),black,10)
for x in (-.35,.35):
    rod((x,.67,.26),(x*1.45,.9,.055),.022)
box('Kick pedal',(.08,.027,.09),(.13,.047,.28),black)
rod((.08,.16,.05),(.08,.17,.38),.012)
cylinder('Felt beater',(.08,.17,.38),.04,.06,head,(1,0,0),16)

drum('Snare',(-.53,-.43,.74),.335,.185,(.07,.09,1),head,10)
tripod(-.53,-.43,.67,.28)
drum('HighTom',(-.36,.37,1.04),.245,.265,(.04,-.32,1))
rod((0,.47,.82),(-.35,.38,.92))
drum('MidTom',(.27,.40,1.08),.28,.29,(-.08,-.32,1))
rod((0,.47,.82),(.31,.40,.94))
drum('FloorTom',(.76,-.21,.67),.35,.37,(-.14,0,1))
for a in (.2,2.35,4.5):
    x=.76+math.cos(a)*.355
    y=-.21+math.sin(a)*.355
    rod((x,y,.71),(x*1.04,y*1.12,.045),.018)

def cymbal(name, xyz, radius, axis=(0,0,1), paired=False):
    instrument(name)
    center=Vector(xyz)
    up=Vector(axis).normalized()
    rotation=up.to_track_quat('Z','Y')
    profile=[(0,.091),(.14,.091),(.20,.069),(.26,.034),(.37,.018),(.54,.01),(.74,.002),(.91,-.012),(1,-.025)]
    vertices=[]
    faces=[]
    for r,z in profile:
        for i in range(72):
            angle=i*math.tau/72
            vertices.append(tuple(center+rotation@Vector((r*radius*math.cos(angle),r*radius*math.sin(angle),z))))
    for row in range(len(profile)-1):
        for i in range(72):
            j=(i+1)%72
            faces.append((row*72+i,(row+1)*72+i,(row+1)*72+j,row*72+j))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj=bpy.data.objects.new('Bronze cymbal',mesh)
    bpy.context.collection.objects.link(obj)
    attach(obj,'Bronze cymbal',gold)
    mesh.materials.append(groove)
    for face in mesh.polygons:
        face.use_smooth=True
    shell=obj.modifiers.new('Bronze thickness','SOLIDIFY')
    shell.thickness=.009
    for r,z in profile[3:]:
        ring('Lathe groove',center+up*(z+.001),r*radius,.0023,groove,up)
    if paired:
        cylinder('Lower hi-hat',center-up*.043,radius*.981,.024,gold,up)
    cylinder('Felt washer',center+up*.091,.039,.025,black,up,24)
    cylinder('Wing nut',center+up*.113,.019,.033,chrome,up,16)
    tripod(xyz[0],xyz[1],xyz[2]+.07,.28)

cymbal('HiHat',(-1.04,-.07,1.14),.31,(.04,0,1),True)
cymbal('Crash',(-1.02,.77,1.51),.41,(.16,-.22,1))
cymbal('Ride',(1.00,.57,1.36),.47,(-.17,-.17,1))

instrument('Studio')
box('Subfloor',(0,0,-.08),(13,13,.12),floor)
for i in range(32):
    for j in range(4):
        box('Floorboard',(i*.4-6.2, j*3.2-4.8 + (i%2)*.28,-.021),(.394,3.19,.019),planks[(i*7+j*3)%4],.002)
box('Practice rug',(0,.25,.001),(3.95,3.32,.022),mat_carpet,.055)
for x in (-1.92,1.92):
    box('Rug trim',(x,.25,.014),(.024,3.21,.005),edge,.002)
for y in (-1.345,1.845):
    box('Rug trim',(0,y,.014),(3.84,.024,.005),edge,.002)
box('Back wall',(0,3.8,2.2),(14,.18,4.5),wall)
for i in range(31):
    box('Acoustic slat',((i-15)*.28,3.653,2.0),(.182,.17,4.02),panels,.026)
for x in (-2.53,2.53):
    box('Tube mount',(x,3.53,1.27),(.14,.10,2.3),black)
    box('Vertical light',(x,3.46,1.27),(.027,.045,2.15),neon,.01)
box('Baseboard',(0,3.45,.11),(12,.12,.20),black)
for x in (-2.17,2.05):
    box('Monitor housing',(x,2.24,.40),(.42,.36,.72),black,.03)
    for z,r in ((.32,.139),(.62,.081)):
        cylinder('Speaker rim',(x,2.05,z),r,.034,panels,(0,-1,0))
        cylinder('Speaker cone',(x,2.024,z),r*.71,.029,black,(0,-1,0))

instrument('Sticks')
rod((-.43,-1.79,.57),(-.56,-.56,.99),.022,wood)
rod((.49,-1.82,.52),(.29,-.59,.93),.022,wood)

bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(Path('assets/drum-studio.blend').resolve()))
bpy.ops.export_scene.gltf(filepath=str(Path('public/models/drum-studio.glb').resolve()),export_format='GLB')
