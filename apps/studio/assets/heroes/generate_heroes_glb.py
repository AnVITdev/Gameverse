"""Generate 5 stylized anime-proportioned 3D hero models as valid glTF 2.0 binary (.glb) files.

Zero external dependencies (uses only stdlib json/math/struct/os).
Orientation: Y-up, facing +Z, feet resting at y = 0.0 (ready for Godot 4 import).
"""

import json
import math
import os
import struct
from typing import List, Tuple

OUT_DIR = os.path.join("apps", "studio", "assets", "heroes")


def _add_vec(a, b):
    return (a[0] + b[0], a[1] + b[1], a[2] + b[2])


def _normalize(v):
    length = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    if length < 1e-9:
        return (0.0, 1.0, 0.0)
    return (v[0] / length, v[1] / length, v[2] / length)


def _rot_xyz(p, rx_deg, ry_deg, rz_deg):
    x, y, z = p
    if rx_deg:
        r = math.radians(rx_deg)
        c, s = math.cos(r), math.sin(r)
        y, z = y * c - z * s, y * s + z * c
    if ry_deg:
        r = math.radians(ry_deg)
        c, s = math.cos(r), math.sin(r)
        x, z = x * c + z * s, -x * s + z * c
    if rz_deg:
        r = math.radians(rz_deg)
        c, s = math.cos(r), math.sin(r)
        x, y = x * c - y * s, x * s + y * c
    return (x, y, z)


class MeshBuilder:
    def __init__(self):
        self.primitives = []  # list of (material_name, positions, normals, indices)

    def _transform(self, verts, norms, pos, rot=(0.0, 0.0, 0.0)):
        out_v = [_add_vec(_rot_xyz(v, *rot), pos) for v in verts]
        out_n = [_normalize(_rot_xyz(n, *rot)) for n in norms]
        return out_v, out_n

    def add_sphere(self, mat, pos, radius, scale=(1.0, 1.0, 1.0), rot=(0.0, 0.0, 0.0), segs=16, rings=10):
        verts, norms, idx = [], [], []
        for i in range(rings + 1):
            phi = math.pi * i / rings
            sp, cp = math.sin(phi), math.cos(phi)
            for j in range(segs + 1):
                theta = 2.0 * math.pi * j / segs
                st, ct = math.sin(theta), math.cos(theta)
                nx, ny, nz = sp * ct, cp, sp * st
                verts.append((nx * radius * scale[0], ny * radius * scale[1], nz * radius * scale[2]))
                norms.append(_normalize((nx / scale[0], ny / scale[1], nz / scale[2])))
        stride = segs + 1
        for i in range(rings):
            for j in range(segs):
                a = i * stride + j
                b = a + stride
                idx.extend([a, a + 1, b, b, a + 1, b + 1])
        v, n = self._transform(verts, norms, pos, rot)
        self.primitives.append((mat, v, n, idx))

    def add_cylinder(self, mat, pos, r_top, r_bot, height, rot=(0.0, 0.0, 0.0), segs=14):
        verts, norms, idx = [], [], []
        hh = height * 0.5
        for i in range(segs + 1):
            theta = 2.0 * math.pi * i / segs
            ct, st = math.cos(theta), math.sin(theta)
            verts.append((ct * r_bot, -hh, st * r_bot))
            norms.append(_normalize((ct, 0.15, st)))
            verts.append((ct * r_top, hh, st * r_top))
            norms.append(_normalize((ct, 0.15, st)))
        for i in range(segs):
            a = i * 2
            idx.extend([a, a + 1, a + 2, a + 2, a + 1, a + 3])
        # Caps
        b_center = len(verts)
        verts.append((0.0, -hh, 0.0))
        norms.append((0.0, -1.0, 0.0))
        t_center = len(verts)
        verts.append((0.0, hh, 0.0))
        norms.append((0.0, 1.0, 0.0))
        for i in range(segs):
            theta = 2.0 * math.pi * i / segs
            theta2 = 2.0 * math.pi * (i + 1) / segs
            idx.extend([b_center, (i * 2), ((i + 1) * 2)])
            idx.extend([t_center, ((i + 1) * 2 + 1), (i * 2 + 1)])
        v, n = self._transform(verts, norms, pos, rot)
        self.primitives.append((mat, v, n, idx))

    def add_cone(self, mat, pos, radius, height, rot=(0.0, 0.0, 0.0), segs=10):
        self.add_cylinder(mat, pos, 0.005, radius, height, rot=rot, segs=segs)

    def add_box(self, mat, pos, size, rot=(0.0, 0.0, 0.0)):
        hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        faces = [
            ((0, 0, 1), [(-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]),
            ((0, 0, -1), [(hx, -hy, -hz), (-hx, -hy, -hz), (-hx, hy, -hz), (hx, hy, -hz)]),
            ((1, 0, 0), [(hx, -hy, hz), (hx, -hy, -hz), (hx, hy, -hz), (hx, hy, hz)]),
            ((-1, 0, 0), [(-hx, -hy, -hz), (-hx, -hy, hz), (-hx, hy, hz), (-hx, hy, -hz)]),
            ((0, 1, 0), [(-hx, hy, hz), (hx, hy, hz), (hx, hy, -hz), (-hx, hy, -hz)]),
            ((0, -1, 0), [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, -hy, hz), (-hx, -hy, hz)]),
        ]
        verts, norms, idx = [], [], []
        for nrm, corners in faces:
            base = len(verts)
            for c in corners:
                verts.append(c)
                norms.append(nrm)
            idx.extend([base, base + 1, base + 2, base, base + 2, base + 3])
        v, n = self._transform(verts, norms, pos, rot)
        self.primitives.append((mat, v, n, idx))


def build_hero_glb(hero: dict, out_path: str) -> int:
    mb = MeshBuilder()

    # Core anime body proportions (total height ~1.82m, feet at y=0)
    # Boots / Feet
    mb.add_box("accent", (-0.11, 0.06, 0.04), (0.11, 0.12, 0.22))
    mb.add_box("accent", (0.11, 0.06, 0.04), (0.11, 0.12, 0.22))
    # Legs
    mb.add_cylinder("outfit", (-0.11, 0.36, 0.0), 0.078, 0.062, 0.56)
    mb.add_cylinder("outfit", (0.11, 0.36, 0.0), 0.078, 0.062, 0.56)
    # Belt / Skirt flare
    mb.add_cylinder("accent", (0.0, 0.72, 0.0), 0.17, 0.23, 0.22)
    # Torso
    mb.add_cylinder("outfit", (0.0, 1.03, 0.0), 0.18, 0.145, 0.48)
    # Shoulders
    mb.add_sphere("outfit", (-0.21, 1.22, 0.0), 0.085)
    mb.add_sphere("outfit", (0.21, 1.22, 0.0), 0.085)
    # Arms (A-pose)
    mb.add_cylinder("outfit", (-0.29, 1.02, 0.0), 0.055, 0.048, 0.44, rot=(0, 0, -22))
    mb.add_cylinder("outfit", (0.29, 1.02, 0.0), 0.055, 0.048, 0.44, rot=(0, 0, 22))
    # Hands
    mb.add_sphere("skin", (-0.37, 0.80, 0.02), 0.052)
    mb.add_sphere("skin", (0.37, 0.80, 0.02), 0.052)
    # Neck
    mb.add_cylinder("skin", (0.0, 1.32, 0.0), 0.052, 0.058, 0.12)
    # Head (slightly stylized anime ratio)
    mb.add_sphere("skin", (0.0, 1.54, 0.0), 0.21, scale=(0.95, 1.02, 0.94))
    # Eyes (facing +Z)
    mb.add_sphere("eye", (-0.075, 1.53, 0.182), 0.036, scale=(0.9, 1.25, 0.4))
    mb.add_sphere("eye", (0.075, 1.53, 0.182), 0.036, scale=(0.9, 1.25, 0.4))
    # Hair Crown
    mb.add_sphere("hair", (0.0, 1.62, -0.025), 0.228, scale=(1.02, 0.88, 1.04))
    # Bangs & Spikes
    mb.add_cone("hair", (0.0, 1.79, -0.06), 0.09, 0.24, rot=(-25, 0, 0))
    mb.add_cone("hair", (-0.16, 1.68, 0.04), 0.075, 0.20, rot=(0, 0, 42))
    mb.add_cone("hair", (0.16, 1.68, 0.04), 0.075, 0.20, rot=(0, 0, -42))
    mb.add_cone("hair", (0.0, 1.64, 0.17), 0.08, 0.15, rot=(148, 0, 0))

    # Hero-specific hair / cape / weapon
    w = hero["weapon"]
    if w == "sword":
        # Scarf + Katana
        mb.add_cylinder("accent", (0.0, 1.28, 0.0), 0.115, 0.125, 0.09)
        mb.add_box("hair", (0.06, 1.12, -0.18), (0.10, 0.34, 0.03), rot=(18, 0, -8))
        mb.add_box("accent", (0.43, 1.02, 0.14), (0.038, 0.96, 0.065), rot=(16, 0, -18))
        mb.add_box("hair", (0.31, 0.62, 0.03), (0.12, 0.03, 0.09), rot=(16, 0, -18))
    elif w == "staff":
        # Long hair + Ice Crystal Staff
        mb.add_cylinder("hair", (0.0, 1.22, -0.14), 0.16, 0.21, 0.62)
        mb.add_cylinder("accent", (0.44, 0.92, 0.08), 0.022, 0.022, 1.56)
        mb.add_sphere("eye", (0.44, 1.76, 0.08), 0.11, scale=(0.8, 1.25, 0.8))
    elif w == "bow":
        # Hood/Cloak + Quiver + Bow
        mb.add_box("outfit", (0.0, 0.98, -0.17), (0.34, 0.56, 0.05), rot=(10, 0, 0))
        mb.add_cylinder("accent", (-0.12, 1.12, -0.22), 0.055, 0.05, 0.42, rot=(10, 0, 22))
        mb.add_cylinder("accent", (0.42, 0.96, 0.16), 0.022, 0.022, 1.06, rot=(18, 0, -12))
    elif w == "gauntlet":
        # Twin-tails + Glowing Gauntlets
        mb.add_cylinder("hair", (-0.28, 1.38, -0.06), 0.055, 0.035, 0.58, rot=(12, 0, 22))
        mb.add_cylinder("hair", (0.28, 1.38, -0.06), 0.055, 0.035, 0.58, rot=(12, 0, -22))
        mb.add_box("accent", (-0.38, 0.82, 0.05), (0.14, 0.18, 0.15))
        mb.add_box("accent", (0.38, 0.82, 0.05), (0.14, 0.18, 0.15))
    elif w == "shield":
        # Half-cape + Kite Shield
        mb.add_box("outfit", (0.0, 0.92, -0.18), (0.40, 0.68, 0.04), rot=(12, 0, 0))
        mb.add_box("accent", (-0.38, 0.94, 0.22), (0.36, 0.52, 0.05), rot=(0, 18, 0))
        mb.add_cone("accent", (-0.38, 0.58, 0.22), 0.18, 0.22, rot=(180, 18, 0))

    # Build glTF 2.0 binary buffer
    mat_names = ["skin", "hair", "eye", "outfit", "accent"]
    mat_map = {n: i for i, n in enumerate(mat_names)}
    materials = []
    for n in mat_names:
        r, g, b = hero[n]
        materials.append({
            "name": f"{hero['id']}_{n}",
            "pbrMetallicRoughness": {
                "baseColorFactor": [r, g, b, 1.0],
                "metallicFactor": 0.15 if n == "accent" else 0.0,
                "roughnessFactor": 0.65 if n == "eye" else 0.85,
            },
        })

    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    gltf_primitives = []

    def push_bytes(data: bytes, target: int) -> int:
        offset = len(bin_chunks)
        bin_chunks.extend(data)
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        bv_idx = len(buffer_views)
        buffer_views.append({
            "buffer": 0,
            "byteOffset": offset,
            "byteLength": len(data),
            "target": target,
        })
        return bv_idx

    for mat_name, verts, norms, indices in mb.primitives:
        pos_data = b"".join(struct.pack("<fff", *v) for v in verts)
        nrm_data = b"".join(struct.pack("<fff", *n) for n in norms)
        idx_data = b"".join(struct.pack("<I", i) for i in indices)

        xs = [v[0] for v in verts]
        ys = [v[1] for v in verts]
        zs = [v[2] for v in verts]

        bv_pos = push_bytes(pos_data, 34962)
        bv_nrm = push_bytes(nrm_data, 34962)
        bv_idx = push_bytes(idx_data, 34963)

        acc_pos = len(accessors)
        accessors.append({
            "bufferView": bv_pos,
            "componentType": 5126,
            "count": len(verts),
            "type": "VEC3",
            "min": [min(xs), min(ys), min(zs)],
            "max": [max(xs), max(ys), max(zs)],
        })
        acc_nrm = len(accessors)
        accessors.append({
            "bufferView": bv_nrm,
            "componentType": 5126,
            "count": len(verts),
            "type": "VEC3",
        })
        acc_idx = len(accessors)
        accessors.append({
            "bufferView": bv_idx,
            "componentType": 5125,
            "count": len(indices),
            "type": "SCALAR",
        })
        gltf_primitives.append({
            "attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm},
            "indices": acc_idx,
            "material": mat_map[mat_name],
        })

    gltf = {
        "asset": {"version": "2.0", "generator": "GameVerse Anime Hero Generator"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": hero["id"], "mesh": 0}],
        "meshes": [{"name": f"{hero['id']}_mesh", "primitives": gltf_primitives}],
        "materials": materials,
        "buffers": [{"byteLength": len(bin_chunks)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_chunks), 0x004E4942))
        f.write(bin_chunks)
    return total_len


HEROES = [
    {
        "id": "ren",
        "weapon": "sword",
        "skin": (0.98, 0.85, 0.76),
        "hair": (0.88, 0.18, 0.20),
        "eye": (1.00, 0.72, 0.16),
        "outfit": (0.14, 0.18, 0.32),
        "accent": (0.95, 0.68, 0.18),
    },
    {
        "id": "sora",
        "weapon": "staff",
        "skin": (0.99, 0.88, 0.82),
        "hair": (0.92, 0.95, 1.00),
        "eye": (0.18, 0.82, 0.98),
        "outfit": (0.16, 0.38, 0.78),
        "accent": (0.68, 0.92, 1.00),
    },
    {
        "id": "kaito",
        "weapon": "bow",
        "skin": (0.97, 0.84, 0.74),
        "hair": (0.18, 0.68, 0.42),
        "eye": (0.98, 0.80, 0.18),
        "outfit": (0.16, 0.36, 0.24),
        "accent": (0.94, 0.88, 0.72),
    },
    {
        "id": "yuki",
        "weapon": "gauntlet",
        "skin": (0.98, 0.86, 0.79),
        "hair": (0.56, 0.24, 0.86),
        "eye": (0.96, 0.26, 0.72),
        "outfit": (0.12, 0.11, 0.18),
        "accent": (0.16, 0.92, 0.96),
    },
    {
        "id": "aria",
        "weapon": "shield",
        "skin": (0.99, 0.88, 0.81),
        "hair": (0.96, 0.80, 0.28),
        "eye": (0.18, 0.76, 0.48),
        "outfit": (0.90, 0.92, 0.96),
        "accent": (0.95, 0.76, 0.22),
    },
]

if __name__ == "__main__":
    os.makedirs(OUT_DIR, exist_ok=True)
    for h in HEROES:
        path = os.path.join(OUT_DIR, f"{h['id']}.glb")
        size = build_hero_glb(h, path)
        print(f"OK {path} ({size} bytes)")
