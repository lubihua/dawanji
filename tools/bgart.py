"""渲染首页背景图的四个方案（竖版和横版）。

    blender -b -P bgart.py -- 输出目录 抠好的大湾鸡目录 [名字里要包含的字串]

大湾鸡目录里是带白边的透明 PNG（01.png 这样的编号）。画面中间特意留空，给首页的按钮用。
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:]
OUT, CHARS = args[0], args[1]
ONLY = args[2] if len(args) > 2 else ""

FOV = math.radians(50)  # 竖直视角
TAN = math.tan(FOV / 2)
CAM_Z = 2.0  # 相机高度，地面是 z=0


def srgb(h):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    h = h.lstrip("#")
    return (lin(int(h[0:2], 16)), lin(int(h[2:4], 16)), lin(int(h[4:6], 16)), 1.0)


MATS = {}


def mat(color, rough=0.45, glow=0.0, metal=0.0):
    key = (color, rough, glow, metal)
    if key not in MATS:
        m = bpy.data.materials.new(f"m{len(MATS)}")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = srgb(color)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        if glow:
            b.inputs["Emission Color"].default_value = srgb(color)
            b.inputs["Emission Strength"].default_value = glow
        MATS[key] = m
    return MATS[key]


def flat(color, strength=1.0):
    """只按本色显示，不受灯光影响。"""
    key = ("flat", color, strength)
    if key not in MATS:
        m = bpy.data.materials.new(f"f{len(MATS)}")
        m.use_nodes = True
        nodes = m.node_tree.nodes
        e = nodes.new("ShaderNodeEmission")
        e.inputs["Color"].default_value = srgb(color)
        e.inputs["Strength"].default_value = strength
        m.node_tree.links.new(e.outputs["Emission"], nodes["Material Output"].inputs["Surface"])
        MATS[key] = m
    return MATS[key]


def link(ob):
    bpy.context.collection.objects.link(ob)
    return ob


def mesh(verts, faces, material, smooth=False, bevel=0.0):
    me = bpy.data.meshes.new("o")
    me.from_pydata(verts, [], faces)
    me.materials.append(material)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    ob = link(bpy.data.objects.new("o", me))
    if bevel:
        mod = ob.modifiers.new("b", "BEVEL")
        mod.width = bevel
        mod.segments = 3
    return ob


def box(x, y, z, sx, sy, sz, material, bevel=0.03):
    v = [(x + dx * sx / 2, y + dy * sy / 2, z + dz * sz / 2) for dz in (-1, 1) for dy in (-1, 1) for dx in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    return mesh(v, f, material, bevel=bevel)


def lathe(x, y, z, profile, material, sides=40, smooth=True):
    """旋转体：profile 是 (高度, 半径)。"""
    v, f = [], []
    for h, r in profile:
        for i in range(sides):
            a = i * math.tau / sides
            v.append((x + r * math.cos(a), y + r * math.sin(a), z + h))
    for n in range(len(profile) - 1):
        a, b = n * sides, (n + 1) * sides
        f += [(a + i, a + (i + 1) % sides, b + (i + 1) % sides, b + i) for i in range(sides)]
    return mesh(v, f, material, smooth)


def ball(x, y, z, r, material, squash=1.0, sides=32):
    prof = [(-r * squash * math.cos(i * math.pi / 14), max(0.0005, r * math.sin(i * math.pi / 14))) for i in range(15)]
    return lathe(x, y, z, prof, material, sides)


def cyl(x, y, z0, z1, r, material, sides=32):
    return lathe(x, y, 0, [(z0, 0.001), (z0, r), (z1, r), (z1, 0.001)], material, sides, smooth=False)


def tube(points, r, material, sides=8):
    pts = [Vector(p) for p in points]
    v, f = [], []
    for k, p in enumerate(pts):
        d = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
        side = d.orthogonal().normalized()
        up = d.cross(side)
        v += [tuple(p + (side * math.cos(i * math.tau / sides) + up * math.sin(i * math.tau / sides)) * r) for i in range(sides)]
    for k in range(len(pts) - 1):
        a, b = k * sides, (k + 1) * sides
        f += [(a + i, a + (i + 1) % sides, b + (i + 1) % sides, b + i) for i in range(sides)]
    return mesh(v, f, material, True)


class View:
    """按画面比例摆东西：u 从左到右 0..1，v 从上到下 0..1。"""

    def __init__(self, w, h, horizon):
        self.w, self.h, self.hz = w, h, horizon
        self.aspect = w / h
        self.tall = h > w

    def at(self, u, v, d):
        hh = d * TAN
        return Vector(((u - 0.5) * 2 * hh * self.aspect, d, CAM_Z + (self.hz - v) * 2 * hh))

    def size(self, frac, d):
        """画面高度的 frac 在距离 d 处有多长。"""
        return frac * 2 * d * TAN

    def ground(self, u, v):
        """画面上 (u, v) 这一点落在地面的位置。"""
        d = CAM_Z / ((v - self.hz) * 2 * TAN)
        return self.at(u, v, d)


def setup(view, sky, ambient, sun_energy, sun_color, exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 128
    scene.cycles.use_denoising = True
    scene.cycles.transparent_max_bounces = 24
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = exposure
    scene.render.resolution_x, scene.render.resolution_y = view.w, view.h
    scene.render.image_settings.file_format = "PNG"

    # 天空：按视线高度做渐变，镜头看到的是本色，打到物体上的光按 ambient 算
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    nt = world.node_tree
    nodes = nt.nodes
    coord = nodes.new("ShaderNodeTexCoord")
    sep = nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(coord.outputs["Generated"], sep.inputs[0])
    ramp = nodes.new("ShaderNodeValToRGB")
    remap = nodes.new("ShaderNodeMapRange")
    # 画面顶部和底部对应的视线仰角（sin）
    top = math.sin(math.atan(view.hz * 2 * TAN))
    remap.inputs["From Min"].default_value = -0.05
    remap.inputs["From Max"].default_value = top
    nt.links.new(sep.outputs["Z"], remap.inputs["Value"])
    nt.links.new(remap.outputs["Result"], ramp.inputs["Fac"])
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = sky[0][0], srgb(sky[0][1])
    els[1].position, els[1].color = sky[-1][0], srgb(sky[-1][1])
    for pos, color in sky[1:-1]:
        els.new(pos).color = srgb(color)
    seen = nodes["Background"]
    nt.links.new(ramp.outputs["Color"], seen.inputs["Color"])
    soft = nodes.new("ShaderNodeBackground")
    soft.inputs["Color"].default_value = srgb(ambient[0])
    soft.inputs["Strength"].default_value = ambient[1]
    path = nodes.new("ShaderNodeLightPath")
    mix = nodes.new("ShaderNodeMixShader")
    nt.links.new(path.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(soft.outputs["Background"], mix.inputs[1])
    nt.links.new(seen.outputs["Background"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], nodes["World Output"].inputs["Surface"])
    scene.world = world

    sun = bpy.data.lights.new("s", "SUN")
    sun.energy = sun_energy
    sun.angle = math.radians(18)
    sun.color = srgb(sun_color)[:3]
    ob = link(bpy.data.objects.new("s", sun))
    ob.rotation_euler = (math.radians(45), math.radians(-30), 0)

    cam = bpy.data.cameras.new("c")
    cam.sensor_fit = "VERTICAL"
    cam.angle_y = FOV
    cam.clip_end = 2000
    # 地平线放在画面 hz 处：镜头保持水平，靠平移取景
    cam.shift_y = (view.hz - 0.5) * view.h / max(view.w, view.h)
    cam.dof.use_dof = True
    cam.dof.focus_distance = 7.5
    cam.dof.aperture_fstop = 0.55
    ob = link(bpy.data.objects.new("c", cam))
    ob.location = (0, 0, CAM_Z)
    ob.rotation_euler = (math.pi / 2, 0, 0)
    scene.camera = ob
    return scene


def card(path, height, strength):
    """立着的贴纸：本色显示，透明处看得到后面。"""
    image = bpy.data.images.load(path)
    m = bpy.data.materials.new("card")
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.extension = "CLIP"
    e = nodes.new("ShaderNodeEmission")
    e.inputs["Strength"].default_value = strength
    links.new(tex.outputs["Color"], e.inputs["Color"])
    clear = nodes.new("ShaderNodeBsdfTransparent")
    mix = nodes.new("ShaderNodeMixShader")
    links.new(tex.outputs["Alpha"], mix.inputs["Fac"])
    links.new(clear.outputs["BSDF"], mix.inputs[1])
    links.new(e.outputs["Emission"], mix.inputs[2])
    links.new(mix.outputs["Shader"], nodes["Material Output"].inputs["Surface"])
    w = height * image.size[0] / image.size[1]
    ob = mesh([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, 0, height), (-w / 2, 0, height)], [(0, 1, 2, 3)], m)
    uv = ob.data.uv_layers.new()
    for loop, co in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = co
    return ob


def shadow(x, y, rx, ry, strength=0.35):
    for k, (scale, a) in enumerate(((1.25, 0.35), (1.0, 0.45), (0.7, 0.5))):
        m = bpy.data.materials.new("shadow")
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (0.05, 0.01, 0.02, 1)
        b.inputs["Alpha"].default_value = a * strength
        v = [(x + math.cos(i * math.tau / 40) * rx * scale, y + math.sin(i * math.tau / 40) * ry * scale, 0.006 + k * 0.002) for i in range(40)]
        mesh(v, [tuple(range(40))], m)


def mascot(view, n, u, v_feet, frac, turn=0.0, strength=1.0):
    """把第 n 只放在画面 (u, v_feet)，高占画面的 frac，脚踩在地面上。"""
    p = view.ground(u, v_feet)
    ob = card(os.path.join(CHARS, f"{n:02d}.png"), view.size(frac, p.y), strength)
    ob.location = (p.x, p.y, 0.0)
    ob.rotation_euler = (0, math.radians(turn), 0)
    shadow(p.x, p.y, view.size(frac, p.y) * 0.24, view.size(frac, p.y) * 0.1)


def gang(view, ns, strength=1.0):
    """底部两角的大湾鸡，中间留给按钮。"""
    if view.tall:
        spots = [(0.17, 0.965, 0.19, -4), (0.83, 0.97, 0.19, 5), (0.41, 0.915, 0.12, 0), (0.62, 0.92, 0.125, 3)]
    else:
        spots = [(0.085, 0.965, 0.40, -4), (0.915, 0.97, 0.40, 5), (0.20, 0.90, 0.26, 2), (0.80, 0.90, 0.26, -3)]
    for n, (u, v, frac, turn) in zip(ns, spots):
        mascot(view, n, u, v, frac, turn, strength)


def floor(color, rough=0.5, y0=2.0, y1=400.0):
    mesh([(-400, y0, 0), (400, y0, 0), (400, y1, 0), (-400, y1, 0)], [(0, 1, 2, 3)], mat(color, rough))


def cloud(c, r, material, rnd):
    for i in range(6):
        dx = (i - 2.5) * r * 0.55
        ball(c.x + dx, c.y + rnd.uniform(-0.3, 0.3) * r, c.z + rnd.uniform(-0.1, 0.35) * r * (1 - abs(i - 2.5) / 3), r * (1 - abs(i - 2.5) * 0.17), material, 0.82, 24)


def balloon(p, r, color, rnd):
    m = mat(color, 0.18, 0.08)
    ball(p.x, p.y, p.z, r, m, 1.18)
    lathe(p.x, p.y, p.z - r * 1.33, [(0, r * 0.14), (r * 0.16, 0.001)], m, 12)
    tube([(p.x + math.sin(k * 0.9) * r * 0.14, p.y, p.z - r * 1.33 - k * r * 0.42) for k in range(7)], r * 0.018, flat("#c9a0ae"), 5)


def lantern(p, r, rnd, glow=1.1):
    red, gold = mat("#e8232f", 0.35, glow * 0.45), mat("#ffc63a", 0.25, 0.25, 0.6)
    ball(p.x, p.y, p.z, r, red, 0.82)
    for k in range(6):
        a = k * math.pi / 6
        tube([(p.x + math.cos(a) * r * 1.01 * math.sin(t), p.y + math.sin(a) * r * 1.01 * math.sin(t), p.z - r * 0.82 * math.cos(t)) for t in [i * math.pi / 10 for i in range(11)]], r * 0.018, gold, 5)
    for z in (p.z + r * 0.8, p.z - r * 0.8):
        cyl(p.x, p.y, z - r * 0.1, z + r * 0.1, r * 0.42, gold)
    tube([(p.x, p.y, p.z + r * 0.9), (p.x, p.y, p.z + r * 4)], r * 0.025, gold, 5)
    for k in range(-3, 4):
        tube([(p.x + k * r * 0.07, p.y, p.z - r * 0.9), (p.x + k * r * 0.09, p.y, p.z - r * 1.75)], r * 0.022, gold, 5)


def canton_tower(x, y, height, frame, core, rings):
    """广州塔：两组反向扭转的斜撑，中间细腰。"""
    def radius(t):
        return height * (0.045 + 0.42 * (t - 0.62) ** 2 * 0.42)
    for direction in (1, -1):
        for k in range(12):
            a0 = k * math.tau / 12
            tube([(x + math.cos(a0 + direction * t * 2.2) * radius(t), y + math.sin(a0 + direction * t * 2.2) * radius(t), t * height) for t in [i / 24 for i in range(25)]], height * 0.0022, frame, 5)
    lathe(x, y, 0, [(t * height, radius(t) * 0.45) for t in [i / 16 for i in range(17)]], core, 20)
    for i, t in enumerate((0.16, 0.33, 0.5, 0.64, 0.8, 1.0)):
        tube([(x + math.cos(a) * radius(t), y + math.sin(a) * radius(t), t * height) for a in [j * math.tau / 40 for j in range(41)]], height * 0.005, rings[i % len(rings)], 6)
    tube([(x, y, height), (x, y, height * 1.22)], height * 0.006, frame, 6)


def city(view, rnd, colors, lit, d=120, base=0.0, count=34, low=6, high=22):
    for i in range(count):
        u = (i + rnd.random()) / count * 1.3 - 0.15
        p = view.at(u, view.hz, d + rnd.uniform(-8, 8))
        w, h = view.size(0.026, d) * rnd.uniform(0.7, 1.5), rnd.uniform(low, high) * (0.45 if 0.38 < u < 0.62 else 1)
        box(p.x, p.y, base + h / 2, w, w, h, mat(rnd.choice(colors), 0.5), 0.1)
        if lit:
            z = base + 1.0
            while z < base + h - 0.6:
                for k in (-0.28, 0.08):
                    if rnd.random() < 0.55:
                        box(p.x + k * w + w * 0.1, p.y - w / 2 - 0.02, z, w * 0.2, 0.05, 0.42, flat(rnd.choice(lit), 1.6), 0)
                z += 1.05


# ---------------- 方案一：糖果嘉年华（沿用原横幅的粉奶油色） ----------------
def carnival(view):
    rnd = random.Random(3)
    setup(view, [(0.0, "#fff3e2"), (0.35, "#ffdfe4"), (1.0, "#ffbfd2")], ("#fff0f2", 0.75), 2.1, "#fff2df", -0.1)
    floor("#ffe6d2", 0.65)
    dots = ["#ff8aa6", "#ffc43d", "#8bdbe6", "#b9a4f5", "#ffffff"]
    for _ in range(420):  # 地上的糖粒
        p = view.ground(rnd.uniform(-0.1, 1.1), rnd.uniform(view.hz + 0.03, 1.0))
        cyl(p.x, p.y, 0, 0.012, rnd.uniform(0.04, 0.09), mat(rnd.choice(dots), 0.35), 14)
    white = mat("#ffffff", 0.9, 0.16)
    for u, v, d, r in ((0.08, 0.36, 60, 3.0), (0.93, 0.27, 70, 3.6), (0.3, view.hz - 0.035, 90, 5), (0.72, view.hz - 0.03, 95, 5.5), (0.52, 0.06, 80, 2.6)):
        cloud(view.at(u, v, d), r * (1 if view.tall else 1.2), white, rnd)
    # 摩天轮
    c = view.at(0.86 if view.tall else 0.83, view.hz - 0.11 if view.tall else view.hz - 0.2, 44)
    R = view.size(0.1 if view.tall else 0.19, 44)
    for r in (R, R * 0.82):
        tube([(c.x + math.cos(a) * r, c.y, c.z + math.sin(a) * r) for a in [i * math.tau / 60 for i in range(61)]], R * 0.02, mat("#ff7c9a", 0.3), 8)
    for i in range(12):
        a = i * math.tau / 12
        tube([(c.x, c.y, c.z), (c.x + math.cos(a) * R, c.y, c.z + math.sin(a) * R)], R * 0.01, mat("#ffffff", 0.4), 6)
        ball(c.x + math.cos(a) * R, c.y, c.z + math.sin(a) * R, R * 0.13, mat(dots[i % 4], 0.25), 1.0, 20)
    ball(c.x, c.y, c.z, R * 0.12, mat("#ffc43d", 0.3))
    for side in (-1, 1):
        tube([(c.x, c.y, c.z), (c.x + side * R * 0.6, c.y, 0)], R * 0.035, mat("#ffb3c4", 0.4), 8)
    # 马戏帐篷
    p = view.at(0.13 if view.tall else 0.17, view.hz, 38)
    h = view.size(0.1 if view.tall else 0.2, 38)
    for i in range(16):
        a, b = i * math.tau / 16, (i + 1) * math.tau / 16
        m = mat("#f0566a" if i % 2 else "#fff4e4", 0.5)
        q = [(p.x + math.cos(t) * h * 0.62, p.y + math.sin(t) * h * 0.62, z) for t, z in ((a, 0), (b, 0), (b, h * 0.62), (a, h * 0.62))]
        mesh(q, [(0, 1, 2, 3)], m)
        mesh([(p.x + math.cos(a) * h * 0.75, p.y + math.sin(a) * h * 0.75, h * 0.58), (p.x + math.cos(b) * h * 0.75, p.y + math.sin(b) * h * 0.75, h * 0.58), (p.x, p.y, h * 1.2)], [(0, 1, 2)], m)
        ball(p.x + math.cos(a) * h * 0.75, p.y + math.sin(a) * h * 0.75, h * 0.55, h * 0.045, mat("#ffc43d", 0.3), 1.0, 12)
    tube([(p.x, p.y, h * 1.2), (p.x, p.y, h * 1.5)], h * 0.015, mat("#8a4a5a"))
    mesh([(p.x, p.y, h * 1.5), (p.x + h * 0.3, p.y, h * 1.42), (p.x, p.y, h * 1.34)], [(0, 1, 2)], mat("#ffc43d", 0.4))
    # 气球
    for u, v, col in ((0.07, 0.16, "#ff5a72"), (0.15, 0.235, "#ffb02f"), (0.93, 0.12, "#5fc8e0"), (0.86, 0.19, "#ff8ab0"), (0.97, 0.43, "#b49af2"), (0.035, 0.52, "#7fd8a8")):
        balloon(view.at(u if view.tall else 0.5 + (u - 0.5) * 0.96, v, 13), view.size(0.028 if view.tall else 0.05, 13), col, rnd)
    # 飘在空中的彩色圆点和星星
    for _ in range(70):
        u, v = rnd.random(), rnd.uniform(0.0, view.hz - 0.04)
        if 0.22 < u < 0.78 and 0.2 < v < view.hz:
            continue
        d = rnd.uniform(9, 26)
        q = view.at(u, v, d)
        ball(q.x, q.y, q.z, view.size(rnd.uniform(0.003, 0.008), d), mat(rnd.choice(dots[:4]), 0.25, 0.25), 1.0, 12)
    gang(view, [10, 19, 1, 8])


# ---------------- 方案二：花市迎春（广州味） ----------------
def flower_market(view):
    rnd = random.Random(8)
    setup(view, [(0.0, "#ffd9a0"), (0.3, "#ffb08a"), (0.65, "#f77c8c"), (1.0, "#b8507e")], ("#ffd8c8", 0.6), 2.4, "#ffcf9a", -0.05)
    floor("#c9705a", 0.4)
    for k in range(-14, 15):  # 石板缝
        box(k * 0.9, 30, 0.002, 0.025, 60, 0.004, mat("#a85446", 0.6), 0)
    for k in range(3, 60):
        box(0, k * 0.9, 0.002, 40, 0.025, 0.004, mat("#a85446", 0.6), 0)
    city(view, rnd, ["#c8607a", "#d87a80", "#a85a84"], ["#fff0b0"], d=130, count=30, low=5, high=17)
    p = view.at(0.5, view.hz, 110)
    canton_tower(p.x, p.y, view.size(0.28 if view.tall else 0.42, 110), mat("#ff5f8a", 0.3, 0.7), mat("#ffd0b0", 0.4, 0.3), [flat("#ffe27a"), flat("#ff9ad0"), flat("#fff4d0")])
    sun = view.at(0.5, view.hz - 0.1, 400)
    ball(sun.x, sun.y, sun.z, view.size(0.07, 400), flat("#ffe6a0", 1.0))
    white = mat("#ffd8d0", 0.9, 0.2)
    for u, v, d, r in ((0.1, view.hz - 0.17, 90, 4), (0.9, view.hz - 0.22, 100, 4.5)):
        cloud(view.at(u, v, d), r, white, rnd)

    # 两排花市档口
    for side in (-1, 1):
        for i, d in enumerate((13, 18, 25, 35)):
            u = 0.5 + side * (0.58 if view.tall else 0.40)
            x = view.at(u, view.hz, d).x + side * (0.5 if view.tall else 0.6)
            for dx in (-1.1, 1.1):
                box(x + dx, d, 1.2, 0.12, 0.12, 2.4, mat("#8a3020", 0.4))
            box(x, d, 0.5, 2.5, 1.0, 1.0, mat("#a8362a", 0.5))
            mesh([(x - 1.5, d - 0.9, 2.25), (x + 1.5, d - 0.9, 2.25), (x + 1.25, d, 2.95), (x - 1.25, d, 2.95)], [(0, 1, 2, 3)], mat("#d81f2a" if i % 2 == 0 else "#f0a020", 0.45))
            for k in range(9):
                ball(x - 1.35 + k * 0.34, d - 0.9, 2.2, 0.17, mat("#ffd25a", 0.4), 0.8, 12)
            for _ in range(46):
                ball(x + rnd.uniform(-1.1, 1.1), d - 0.55 + rnd.uniform(-0.2, 0.2), 1.05 + rnd.uniform(0, 0.35), rnd.uniform(0.07, 0.13), mat(rnd.choice(["#ffb020", "#ff5a6a", "#ffe04a", "#ff8ac0", "#ffffff"]), 0.5, 0.08), 1.0, 10)

    # 两角的桃花树
    def blossom(u, v, d, reach):
        root = view.at(u, v, d)
        tip = view.size(reach, d)
        dirx = 1 if u < 0.5 else -1
        for b in range(5):
            pts = [root]
            p = root.copy()
            ang = -0.5 + b * 0.32 + rnd.uniform(-0.1, 0.1)
            for s in range(5):
                ang += rnd.uniform(-0.25, 0.25)
                p = p + Vector((dirx * math.cos(ang) * tip / 5, rnd.uniform(-0.15, 0.15), math.sin(ang) * tip / 5))
                pts.append(p)
                for _ in range(9):
                    q = p + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * tip * 0.07
                    ball(q.x, q.y, q.z, tip * rnd.uniform(0.018, 0.034), mat(rnd.choice(["#ff8ab0", "#ffb0c8", "#ff6a98", "#ffd0dc"]), 0.6, 0.18), 0.8, 8)
            tube(pts, tip * 0.012, mat("#5a2a20", 0.7), 6)

    blossom(-0.04, 0.22, 10, 0.17 if view.tall else 0.3)
    blossom(1.04, 0.30, 11, 0.15 if view.tall else 0.27)
    # 一串串灯笼
    for i in range(9):
        u = 0.04 + i * 0.115
        v = 0.045 + math.sin(i / 8 * math.pi) * 0.035
        d = 12
        lantern(view.at(u, v, d), view.size(0.019 if view.tall else 0.032, d), rnd)
    # 年橘
    for u, v in (((0.04, 0.88), (0.96, 0.87)) if view.tall else ((0.30, 0.91), (0.70, 0.91))):
        p = view.ground(u, v)
        s = view.size(0.07 if view.tall else 0.12, p.y)
        lathe(p.x, p.y, 0, [(0, s * 0.22), (s * 0.28, s * 0.34), (s * 0.34, s * 0.3)], mat("#d82a2a", 0.25), 24)
        for k, (z, r) in enumerate(((0.55, 0.38), (0.85, 0.28), (1.08, 0.18))):
            ball(p.x, p.y, s * z, s * r, mat("#2f8a3a", 0.7), 0.8)
            for _ in range(16 - k * 4):
                a = rnd.uniform(math.pi, math.tau)
                ball(p.x + math.cos(a) * s * r, p.y + math.sin(a) * s * r, s * z + rnd.uniform(-0.5, 0.5) * s * r, s * 0.052, mat("#ff9a1a", 0.3, 0.15), 1.0, 10)
    gang(view, [2, 14, 5, 22])


# ---------------- 方案三：满洲窗（岭南风） ----------------
def manchu_window(view):
    rnd = random.Random(11)
    setup(view, [(0.0, "#ffe9b8"), (0.35, "#ffc48a"), (0.7, "#ff9a86"), (1.0, "#e87a9a")], ("#fff0e0", 0.7), 2.2, "#ffe0b0", -0.08)
    floor("#7a2e24", 0.22)
    city(view, rnd, ["#e8906a", "#d8785a", "#f0a070"], [], d=140, count=34, low=5, high=19)
    p = view.at(0.5, view.hz, 100)
    canton_tower(p.x, p.y, view.size(0.34 if view.tall else 0.5, 100), mat("#e8503a", 0.35, 0.25), mat("#ffc090", 0.4, 0.2), [flat("#fff0b0"), flat("#ffd060")])
    for u, v, d, r in ((0.2, view.hz - 0.07, 80, 3.5), (0.8, view.hz - 0.1, 85, 3.8), (0.5, view.hz + 0.0, 150, 8)):
        cloud(view.at(u, v, d), r, mat("#fff0e0", 0.9, 0.25), rnd)
    for _ in range(9):  # 飞鸟
        u, v = rnd.uniform(0.2, 0.8), rnd.uniform(0.25, 0.42)
        q = view.at(u, v, 70)
        s = view.size(0.008, 70)
        tube([(q.x - s, q.y, q.z + s * 0.4), (q.x - s * 0.4, q.y, q.z + s * 0.5), (q.x, q.y, q.z), (q.x + s * 0.4, q.y, q.z + s * 0.5), (q.x + s, q.y, q.z + s * 0.4)], s * 0.12, flat("#ffffff"), 5)

    # 窗框：上面一排拱形彩色玻璃，两侧各一列
    D = 9.0
    wood, gold = mat("#9a2a1e", 0.25), mat("#f0b83a", 0.2, 0.15, 0.7)
    glass = [flat(c, 1.05) for c in ("#e8343c", "#17985a", "#2a62c8", "#f0b42a")]
    pale = flat("#fdeecb", 1.0)
    W = view.size(view.aspect, D)  # 画面宽
    cell = view.size(0.052 if view.tall else 0.09, D)

    def pane(cx, cz, w, h, i):
        box(cx, D, cz, w * 0.96, 0.03, h * 0.96, wood)
        box(cx, D - 0.04, cz, w * 0.8, 0.02, h * 0.82, pale if i % 3 == 0 else glass[i % 4], 0.01)
        r = min(w, h) * 0.26
        mesh([(cx, D - 0.065, cz + r), (cx - r, D - 0.065, cz), (cx, D - 0.065, cz - r), (cx + r, D - 0.065, cz)], [(0, 1, 2, 3)], glass[(i + 2) % 4] if i % 3 else glass[i % 4])
        for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            ball(cx + dx * w * 0.44, D - 0.05, cz + dz * h * 0.44, min(w, h) * 0.035, gold, 1.0, 8)

    def xz(u, v):
        q = view.at(u, v, D)
        return q.x, q.z

    cols = 7 if view.tall else 13
    for i in range(cols):  # 顶上一排
        x, z = xz((i + 0.5) / cols, 0.035 if view.tall else 0.05)
        pane(x, z, W / cols, cell * 1.25, i + 1)
    side = 0.055 if view.tall else 0.05
    rows = 12 if view.tall else 8
    top, bottom = (0.07, 0.80) if view.tall else (0.11, 0.80)
    for i in range(rows):
        v = top + (i + 0.5) * (bottom - top) / rows
        for k, u in enumerate((side / 2, 1 - side / 2)):
            x, z = xz(u, v)
            pane(x, z, W * side, view.size((bottom - top) / rows, D), i + k * 2)
    for u in (side, 1 - side):  # 红木立柱
        x = xz(u, 0)[0]
        box(x, D - 0.08, view.at(0, 0.4, D).z, W * 0.016, 0.1, view.size(0.86, D), wood)
        box(x, D - 0.14, view.at(0, 0.4, D).z, W * 0.004, 0.02, view.size(0.86, D), gold, 0)
    for k in range(cols * 3):  # 拱形垂花
        u = (k + 0.5) / (cols * 3)
        x, z = xz(u, (0.07 if view.tall else 0.11) + abs(math.sin(u * math.pi * cols)) * 0.018)
        ball(x, D - 0.1, z, view.size(0.006, D), gold, 1.0, 10)
    for u in (0.14, 0.86):
        lantern(view.at(u, 0.15 if view.tall else 0.22, 8.4), view.size(0.032 if view.tall else 0.055, 8.4), rnd)
    # 金元宝和红包
    for u, v in (((0.30, 0.975), (0.52, 0.99), (0.71, 0.975), (0.93, 0.86), (0.07, 0.855)) if view.tall else ((0.30, 0.96), (0.40, 0.985), (0.62, 0.975), (0.72, 0.955))):
        p = view.ground(u, v)
        s = view.size(0.022 if view.tall else 0.04, p.y)
        g = mat("#ffca30", 0.18, 0.08, 0.9)
        ball(p.x, p.y, s * 0.55, s, g, 0.55)
        ball(p.x, p.y, s * 0.95, s * 0.55, g, 0.8)
        for dx in (-1, 1):
            ball(p.x + dx * s * 0.9, p.y, s * 0.8, s * 0.42, g, 0.7, 16)
    gang(view, [19, 2, 22, 5])


# ---------------- 方案四：湾区跨年夜 ----------------
def fireworks_night(view):
    rnd = random.Random(21)
    setup(view, [(0.0, "#5a3a8a"), (0.25, "#2c2468"), (0.6, "#121446"), (1.0, "#070a26")], ("#8a90d8", 0.45), 0.9, "#b8c8ff", 0.0)
    shore = view.at(0.5, view.hz + 0.06, CAM_Z / (0.06 * 2 * TAN)).y
    # 水面和近处的码头
    m = mat("#0a0e30", 0.06, 0.0, 0.3)
    mesh([(-400, shore, -0.02), (400, shore, -0.02), (400, 400, -0.02), (-400, 400, -0.02)], [(0, 1, 2, 3)], m)
    mesh([(-400, 2, 0), (400, 2, 0), (400, shore, 0), (-400, shore, 0)], [(0, 1, 2, 3)], mat("#2a2458", 0.25))
    box(0, shore, 0.06, 60, 0.15, 0.12, flat("#ff5fb8", 2.0))
    city(view, rnd, ["#1a1a4e", "#242060", "#161a44"], ["#ffd84a", "#4ae8ff", "#ff8ad8", "#fff4d0"], d=115, count=40, low=5, high=20)
    p = view.at(0.5, view.hz, 108)
    canton_tower(p.x, p.y, view.size(0.3 if view.tall else 0.46, 108), flat("#ff5fc0", 2.2), mat("#6a3a8a", 0.4, 0.5), [flat("#ffe27a", 3), flat("#4ae8ff", 3), flat("#7aff9a", 3)])

    def burst(u, v, d, frac, color, second):
        c = view.at(u, v, d)
        R = view.size(frac, d)
        for i in range(70):
            # 球面上均匀撒开
            z = 1 - 2 * (i + 0.5) / 70
            a = i * 2.39996
            q = Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z) * 0.4, z))
            far = R * rnd.uniform(0.85, 1.05)
            drop = Vector((0, 0, -R * 0.12))
            tube([c + q * far * 0.45, c + q * far * 0.75 + drop * 0.3, c + q * far + drop], R * 0.006, flat(color, 3.5), 4)
            tip = c + q * far * 1.04 + drop * 1.15
            ball(tip.x, tip.y, tip.z, R * 0.022, flat(second, 4.5), 1.0, 8)

    big = 1.0 if view.tall else 1.9
    burst(0.17, 0.17, 100, 0.085 * big, "#ff5fa8", "#ffd0e8")
    burst(0.84, 0.11, 105, 0.07 * big, "#ffc63a", "#fff4c0")
    burst(0.88, 0.36, 130, 0.055 * big, "#4ae8ff", "#d8fcff")
    burst(0.10, 0.40, 140, 0.045 * big, "#a87aff", "#ecdcff")
    burst(0.55, 0.055, 120, 0.04 * big, "#7aff9a", "#e0ffe8")
    for _ in range(260):  # 星星
        u, v = rnd.random(), rnd.uniform(0, view.hz - 0.2)
        q = view.at(u, v, 500)
        ball(q.x, q.y, q.z, view.size(rnd.uniform(0.0006, 0.0016), 500), flat("#ffffff", rnd.uniform(0.8, 2.5)), 1.0, 6)
    for _ in range(24):  # 孔明灯
        u = rnd.choice([rnd.uniform(0.02, 0.24), rnd.uniform(0.76, 0.98)])
        v, d = rnd.uniform(0.2, view.hz - 0.04), rnd.uniform(16, 55)
        q = view.at(u, v, d)
        s = view.size(0.009 if view.tall else 0.016, 24)
        lathe(q.x, q.y, q.z, [(-s, s * 0.55), (0, s * 0.85), (s * 0.8, s * 0.7), (s, 0.001)], flat("#ffa84a", 1.7), 12)
    for x in range(-12, 13):  # 码头边的灯柱
        if abs(x) < 2:
            continue
        cyl(x * 1.5, shore - 0.3, 0, 0.55, 0.03, mat("#8a90c0", 0.3), 8)
        ball(x * 1.5, shore - 0.3, 0.62, 0.09, flat("#ffe8a0", 3.0), 1.0, 10)
    lamp = bpy.data.lights.new("front", "AREA")
    lamp.energy, lamp.size, lamp.color = 140, 6, (1.0, 0.7, 0.85)
    ob = link(bpy.data.objects.new("front", lamp))
    ob.location, ob.rotation_euler = (0, 3, 5), (math.radians(65), 0, 0)
    gang(view, [1, 10, 8, 14], strength=0.92)


SCENES = {"bg-1-carnival": carnival, "bg-2-market": flower_market, "bg-3-window": manchu_window, "bg-4-night": fireworks_night}
SHAPES = {"": (1080, 2160, 0.66), "-wide": (1920, 1080, 0.62)}

for name, build in SCENES.items():
    for suffix, shape in SHAPES.items():
        full = name + suffix
        if ONLY and not any(k in full for k in ONLY.split(",")):
            continue
        build(View(*shape))
        bpy.context.scene.render.filepath = os.path.join(OUT, full + ".png")
        bpy.ops.render.render(write_still=True)
        print("DONE", full)
