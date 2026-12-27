"""Quét file GLB/glTF trong assets/extra, đếm animation, xương, tam giác.

Cách dùng:
    python tools/scan_extra.py            # in bảng tóm tắt
    python tools/scan_extra.py --json out.json
"""
import json
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXTRA = ROOT / "assets" / "extra"


def read_glb_json(path: Path):
    data = path.read_bytes()
    if data[:4] != b"glTF":
        raise ValueError("not a GLB")
    length = struct.unpack_from("<I", data, 8)[0]
    offset = 12
    while offset < min(length, len(data)):
        chunk_len, chunk_type = struct.unpack_from("<I4s", data, offset)
        offset += 8
        if chunk_type == b"JSON":
            return json.loads(data[offset:offset + chunk_len].decode("utf-8"))
        offset += chunk_len
    raise ValueError("no JSON chunk")


def read_gltf_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def stats(doc):
    accessors = doc.get("accessors", [])
    tris = 0
    prims = 0
    for mesh in doc.get("meshes", []):
        for p in mesh.get("primitives", []):
            prims += 1
            idx = p.get("indices")
            if idx is not None:
                tris += accessors[idx]["count"] // 3
            elif "POSITION" in p.get("attributes", {}):
                tris += accessors[p["attributes"]["POSITION"]]["count"] // 3
    joints = sum(len(s.get("joints", [])) for s in doc.get("skins", []))
    anims = [a.get("name", f"clip{i}") for i, a in enumerate(doc.get("animations", []))]
    targets = 0
    for mesh in doc.get("meshes", []):
        for p in mesh.get("primitives", []):
            targets = max(targets, len(p.get("targets", [])))
    return {
        "animations": len(anims),
        "clips": anims,
        "skins": len(doc.get("skins", [])),
        "joints": joints,
        "meshes": len(doc.get("meshes", [])),
        "primitives": prims,
        "materials": len(doc.get("materials", [])),
        "textures": len(doc.get("textures", [])),
        "morph_targets": targets,
        "nodes": len(doc.get("nodes", [])),
        "triangles": tris,
    }


def main():
    rows = []
    for path in sorted(EXTRA.rglob("*")):
        if path.suffix.lower() not in (".glb", ".gltf"):
            continue
        try:
            doc = read_glb_json(path) if path.suffix.lower() == ".glb" else read_gltf_json(path)
            info = stats(doc)
        except Exception as exc:  # noqa: BLE001
            info = {"error": str(exc)}
        row = {"file": path.relative_to(ROOT).as_posix(), "bytes": path.stat().st_size, **info}
        rows.append(row)
        clips = info.get("clips", [])
        print(f"{row['file']} | anim={info.get('animations')} joints={info.get('joints')} "
              f"tris={info.get('triangles')} morph={info.get('morph_targets')} bytes={row['bytes']}")
        if clips:
            print("    clips:", ", ".join(clips))
    if "--json" in sys.argv:
        out = Path(sys.argv[sys.argv.index("--json") + 1])
        out.write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8")
        print("wrote", out)


if __name__ == "__main__":
    main()
