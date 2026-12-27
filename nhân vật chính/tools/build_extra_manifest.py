"""Dựng assets/extra/manifest.json từ file thật trong assets/extra.

Chạy tools/scan_extra.py trước để có assets/extra/_scan.json.
Sau đó: python tools/build_extra_manifest.py
"""
import json
from collections import defaultdict
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXTRA = ROOT / "assets" / "extra"
SCAN = EXTRA / "_scan.json"
OUT = EXTRA / "manifest.json"

ANIM_PACKS = {
    "kinemiq": {
        "name": "KinemIQ Free Animation Pack",
        "author": "KinemIQ",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "KinemIQ (chuyển từ Quaternius Universal Animation Library, CC0)",
        "source": "https://github.com/Kinemiq/free-game-animations",
        "download": "https://github.com/Kinemiq/free-game-animations/releases/download/v1.0/KinemIQ_Free_Animations_CC0_GLB.zip",
        "dir": "assets/extra/animations/kinemiq/KinemIQ_Free_Animations_CC0_GLB/GLB",
        "mannequin": "assets/extra/animations/kinemiq/KinemIQ_Free_Animations_CC0_GLB/KinemIQ_Mannequin.glb",
        "note": "35 clip rời (mỗi file 1 clip) + mannequin, xương Quaternius 66 xương, 30 fps. Có idle, đi, chạy, nhảy, đấm, chém kiếm, chịu đánh, chết, ngồi, nhặt đồ, nhảy múa.",
    },
    "johnisking": {
        "name": "Free 3D Game Animations",
        "author": "johnisking",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "johnisking",
        "source": "https://github.com/johnisking/free-3d-game-animations",
        "download": "https://github.com/johnisking/free-3d-game-animations/raw/main/humanoid_all_motions.glb",
        "file": "assets/extra/animations/johnisking/humanoid_all_motions.glb",
        "note": "40 motion trong 1 file GLB, 38 xương tên kiểu humanoid (Hips, Spine, Head, LeftUpperArm...). Có đi, chạy, nhảy, đấm, đá, chém kiếm, bắn súng, bắn cung, niệm phép, né, leo, chịu đánh, gục, nhảy múa. Motion sinh bằng code, in-place. Repo gốc có thêm BVH từng motion.",
    },
    "threejs-robot": {
        "name": "RobotExpressive",
        "author": "Tomás Laulhé (Quaternius), sửa bởi Don McCurdy",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Tomás Laulhé / Don McCurdy (three.js examples)",
        "source": "https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/RobotExpressive",
        "download": "https://github.com/mrdoob/three.js/raw/refs/heads/dev/examples/models/gltf/RobotExpressive/RobotExpressive.glb",
        "file": "assets/extra/animations/threejs-robot/RobotExpressive.glb",
        "note": "Robot hoạt hình 14 clip + morph target mặt (Yes/No...), dùng làm mẫu thử animation nhanh trong three.js.",
    },
}

MODEL_PACKS = {
    "kaykit-adventurers": {
        "name": "KayKit Adventurers Character Pack 1.0",
        "author": "Kay Lousberg",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kay Lousberg (kaylousberg.com)",
        "source": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0",
        "note": "5 nhân vật low-poly kiểu chibi, mỗi con 76 clip (Idle, Walking_A/B/C, Running_A/B, Jump, tấn công 1H/2H/đôi, khiên, phép, ném, chết, ngồi, nhặt). 41 xương. Cần retarget nếu gắn sang model khác.",
    },
    "kaykit-skeletons": {
        "name": "KayKit Skeletons Character Pack 1.0",
        "author": "Kay Lousberg",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kay Lousberg (kaylousberg.com)",
        "source": "https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0",
        "note": "4 nhân vật xương, mỗi con 95 clip (giàu animation chiến đấu nhất trong bộ này). 41 xương.",
    },
    "mintdotgg": {
        "name": "Free Animated 3D Characters (Mint)",
        "author": "Mint (mint.gg)",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Mint (mintdotgg); motion từ Mesh2Motion (CC0)",
        "source": "https://github.com/mintdotgg/free-animated-3d-characters",
        "note": "5 nhân vật (có anime-gamer-girl), mỗi con 20 clip (idle, walk, jog, jump, punch, kick, nhảy múa, moonwalk...). Character do AI tạo, 17 xương, không có ngón tay. 1,8-3,4 MB.",
    },
    "vuena": {
        "name": "Free Low Poly Characters CC0",
        "author": "Vuena",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Vuena",
        "source": "https://github.com/Vuena/free-low-poly-characters-cc0",
        "note": "8 nhân vật blocky, mỗi con 10 clip (idle, walk, run, jump, fall, wave, punch, death, cheer, dance). 22 xương, tên xương giống Mixamo. Nhẹ (0,3-0,45 MB/file), tốt để test nhanh.",
    },
    "agchow": {
        "name": "3D Godot Robot Platformer Character",
        "author": "AGChow",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "AGChow",
        "source": "https://github.com/AGChow/3D-Godot-Robot-Platformer-Character",
        "note": "1 robot, 20 animation (Attack1, Crouch, Dive, Fall, GroundSlide, Hurt, Idle, Jump 1-3, Kick, LongJump, Run, Sprint, WallJump, WallSlide, T-pose, Emote 1-2). 25 xương.",
    },
}

SPRITE_PACKS = {
    "unitforge_chibi_pack": {
        "name": "Pixel Chibi Character Pack (Knight, Archer, Gunner, Spearman)",
        "author": "UnitForge",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "UnitForge (unitforge.net)",
        "source": "https://opengameart.org/content/pixel-chibi-character-pack-%E2%80%94-knight-archer-gunner-spearman-48%C3%9748-animated",
        "download": "https://opengameart.org/sites/default/files/unitforge_sample_pack.zip",
        "note": "4 nhân vật chibi 48x48, mỗi con 1 sheet: idle, move, attack, attack vũ khí, damaged, death (8 frame/hàng). 69 KB.",
    },
    "ashuuya_chibi_ninja": {
        "name": "2D Chibi Ninja - 8 Actions",
        "author": "ashuuya",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "ashuuya",
        "source": "https://opengameart.org/content/2d-chibi-ninja-8-actions",
        "download": "https://opengameart.org/sites/default/files/ashuuya_chibi-ninja-2d.zip",
        "note": "1 ninja chibi, 8 spritesheet: idle, walk, run, jump/fall, climb, attack kiếm, hurt, death.",
    },
    "segel_samurai": {
        "name": "Samurai Character",
        "author": "Segel (A. Sunardin)",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Segel",
        "source": "https://opengameart.org/content/samurai-character",
        "download": "https://opengameart.org/sites/default/files/samurai1.zip",
        "note": "1 samurai chibi: idle, run, back off, attack1, attack2, jump/fall, hurt, dead. Kèm file nguồn.",
    },
    "segel_trainee_knight": {
        "name": "Trainee Knight Character",
        "author": "Segel (A. Sunardin)",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Segel",
        "source": "https://opengameart.org/content/trainee-knight-character",
        "download": "https://opengameart.org/sites/default/files/tffree1.zip",
        "note": "1 hiệp sĩ tập sự chibi: idle, run, attack, jump attack, jump, fall, hurt, dead.",
    },
    "segel_mascot_bunny": {
        "name": "Mascot Bunny Character",
        "author": "Segel (A. Sunardin)",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Segel",
        "source": "https://opengameart.org/content/mascot-bunny-character",
        "download": "https://opengameart.org/sites/default/files/mascotbunnycharacter.zip",
        "note": "1 thỏ mascot chibi: idle, run, back off, throw, jump throw, jump/fall, jump rolling, hurt, dead.",
    },
    "puny_characters": {
        "name": "Puny Characters",
        "author": "Merchant Shade",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Merchant Shade",
        "source": "https://opengameart.org/content/puny-characters",
        "download": "https://opengameart.org/sites/default/files/puny-characters.zip",
        "note": "Nhiều nhân vật 16x16 (khung 32x32), 8 hướng: idle, walk, attack kiếm/cung/trượng, throw, hurt, death.",
    },
    "tbbk_hero_swordsman": {
        "name": "Hero Swordsman",
        "author": "tbbk",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "tbbk",
        "source": "https://opengameart.org/content/hero-swordsman",
        "download": "https://opengameart.org/sites/default/files/hero_swordsman.zip",
        "note": "1 kiếm sĩ 64x64: idle, run, jump, attack, air attack, slide, hurt, die.",
    },
    "kenney_toon-characters-1": {
        "name": "Toon Characters 1",
        "author": "Kenney",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kenney.nl",
        "source": "https://opengameart.org/content/toon-characters-1",
        "download": "https://opengameart.org/sites/default/files/kenney_toonCharacters1.zip",
        "note": "6 nhân vật hoạt hình, 45 dáng mỗi con (PNG rời + sheet + SVG + XML), có idle, walk, run, jump, attack, hurt... 698 file.",
    },
}

KIT_PACKS = {
    "kenney_car-kit": {
        "name": "Car Kit 3.1",
        "author": "Kenney",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kenney.nl",
        "source": "https://opengameart.org/content/car-kit",
        "note": "45 xe (sedan, van, xe tải, kart), 8 bánh rời, mảnh vỡ xe. FBX/OBJ/GLB.",
    },
    "kenney_city-kit-roads": {
        "name": "City Kit: Roads 2.2",
        "author": "Kenney",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kenney.nl",
        "source": "https://opengameart.org/content/city-kit-roads",
        "note": "90 mảnh: đường, vỉa hè, đèn giao thông, biển báo, rào chắn, thùng rác. FBX/OBJ/GLB.",
    },
    "kenney_city-kit-commercial": {
        "name": "City Kit: Commercial 2.1",
        "author": "Kenney",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kenney.nl",
        "source": "https://opengameart.org/content/city-kit-commercial",
        "note": "Toà nhà văn phòng, cao ốc, cửa hàng. FBX/OBJ/GLB.",
    },
    "kenney_city-kit-suburban": {
        "name": "City Kit: Suburban 2.0",
        "author": "Kenney",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kenney.nl",
        "source": "https://opengameart.org/content/city-kit-suburban",
        "note": "Nhà ở, hàng rào, cây, đường đi. FBX/OBJ/GLB.",
    },
    "kenney_city-kit-industrial": {
        "name": "City Kit: Industrial 2.0",
        "author": "Kenney",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kenney.nl",
        "source": "https://opengameart.org/content/city-kit-industrial",
        "note": "Nhà máy, kho, bồn chứa, tua-bin gió. FBX/OBJ/GLB.",
    },
    "rgsdev_low_poly_vehicles": {
        "name": "Free Low Poly Vehicles Pack",
        "author": "Raphael Gonçalves (Rgsdev)",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Raphael Gonçalves (Rgsdev)",
        "source": "https://opengameart.org/content/free-low-poly-vehicles-pack",
        "download": "https://opengameart.org/sites/default/files/free_low_poly_vehicles_pack_by_rgsdev.zip",
        "note": "21 xe: 4 xe cảnh sát, 2 muscle car, thể thao, sedan, taxi, xe buýt, cứu thương, cứu hoả, limousine... Bánh rời, đổi màu bằng material. License.txt ghi CC0.",
    },
}

AUDIO_PACKS = {
    "kenney_interface-sounds": {
        "name": "Interface Sounds",
        "author": "Kenney",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kenney.nl",
        "source": "https://opengameart.org/content/interface-sounds",
        "download": "https://opengameart.org/sites/default/files/kenney_interfaceSounds.zip",
        "note": "100 file OGG: click, confirm, báo lỗi, chuyển mục...",
    },
    "kenney_rpg-sounds": {
        "name": "RPG Sounds (50 file)",
        "author": "Kenney",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Kenney.nl",
        "source": "https://opengameart.org/content/50-rpg-sound-effects",
        "download": "https://opengameart.org/sites/default/files/RPGsounds_Kenney.zip",
        "note": "50 file OGG: bước chân, vũ khí, va chạm, túi đồ, tiền...",
    },
}


def pack_stats(scan_rows, prefix):
    rows = [r for r in scan_rows if r["file"].startswith(prefix)]
    clips = []
    for r in rows:
        clips.extend(r.get("clips", []))
    return {
        "files": len(rows),
        "animations_total": sum(r.get("animations", 0) for r in rows),
        "clips_unique": len(set(clips)),
        "triangles_total": sum(r.get("triangles", 0) for r in rows),
        "bytes": sum(r["bytes"] for r in rows),
    }


def dir_counts(path: Path):
    exts = defaultdict(int)
    total = 0
    size = 0
    for p in path.rglob("*"):
        if p.is_file():
            total += 1
            size += p.stat().st_size
            exts[p.suffix.lower()] += 1
    return {"files": total, "bytes": size, "by_ext": dict(sorted(exts.items()))}


def display(path: Path):
    return path.relative_to(ROOT).as_posix()


def main():
    scan_rows = json.loads(SCAN.read_text(encoding="utf-8"))
    scan_by_file = {r["file"]: r for r in scan_rows}
    manifest = {
        "generated_at": datetime.now().astimezone().strftime("%Y-%m-%dT%H:%M:%S%z"),
        "note": "Bộ asset bổ sung: CC0 1.0 (trừ khi ghi khác). Animation, model có animation, sprite 2D, kit phố/xe, âm thanh. Số liệu đọc trực tiếp từ file.",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "animations": {},
        "models": {},
        "sprites": {},
        "kits": {},
        "audio": {},
    }

    for slug, meta in ANIM_PACKS.items():
        entry = dict(meta)
        if "file" in meta:
            row = scan_by_file.get(meta["file"], {})
            entry.update({k: row.get(k) for k in ("animations", "joints", "meshes", "triangles", "morph_targets")})
            entry["clips"] = row.get("clips", [])
            entry["bytes"] = row.get("bytes")
        if "dir" in meta:
            files = sorted((ROOT / meta["dir"]).glob("*.glb"))
            entry["files"] = len(files)
            entry["clips"] = [p.stem for p in files]
            ms = scan_by_file.get(meta.get("mannequin", ""), {})
            entry["mannequin_stats"] = {k: ms.get(k) for k in ("joints", "triangles", "animations")}
        manifest["animations"][slug] = entry

    for slug, meta in MODEL_PACKS.items():
        entry = dict(meta)
        prefix = f"assets/extra/models-cc0/{slug}/"
        entry["stats"] = pack_stats(scan_rows, prefix)
        items = []
        for r in scan_rows:
            if r["file"].startswith(prefix):
                items.append({
                    "name": Path(r["file"]).stem,
                    "file": r["file"],
                    "bytes": r["bytes"],
                    "animations": r.get("animations"),
                    "joints": r.get("joints"),
                    "triangles": r.get("triangles"),
                    "morph_targets": r.get("morph_targets"),
                    "clips": r.get("clips", []),
                })
        entry["items"] = items
        manifest["models"][slug] = entry

    for slug, meta in SPRITE_PACKS.items():
        d = EXTRA / "sprites-cc0" / slug
        entry = dict(meta)
        entry["dir"] = display(d)
        entry["stats"] = dir_counts(d)
        manifest["sprites"][slug] = entry
    png = EXTRA / "sprites-cc0" / "ninja_black_32x32.png"
    manifest["sprites"]["ninja_black_32x32"] = {
        "name": "Ninja [Animated] single sheet 32x32",
        "author": "Morgan McGuire & DezrasDragons",
        "license": "CC0 1.0",
        "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
        "credit": "Morgan McGuire & DezrasDragons",
        "source": "https://opengameart.org/content/ninja-animated-0",
        "download": "https://opengameart.org/sites/default/files/ninja-black-32x32.png",
        "note": "1 sheet ninja 32x32: idle, run, jump, attack, swim, climb/crawl, có kiếm/cung tuỳ chọn.",
        "dir": "assets/extra/sprites-cc0",
        "file": display(png),
        "bytes": png.stat().st_size,
    }

    for slug, meta in KIT_PACKS.items():
        d = EXTRA / "kits-cc0" / slug
        entry = dict(meta)
        entry["dir"] = display(d)
        entry["stats"] = dir_counts(d)
        entry["glb_stats"] = pack_stats(scan_rows, f"assets/extra/kits-cc0/{slug}/")
        manifest["kits"][slug] = entry

    for slug, meta in AUDIO_PACKS.items():
        d = EXTRA / "audio-cc0" / slug
        entry = dict(meta)
        entry["dir"] = display(d)
        entry["stats"] = dir_counts(d)
        manifest["audio"][slug] = entry

    manifest["totals"] = {
        "animation_packs": len(manifest["animations"]),
        "animation_clips_unique": 0,
        "model_packs": len(manifest["models"]),
        "models_with_animation": sum(len(e["items"]) for e in manifest["models"].values() if e["stats"]["animations_total"] > 0),
        "sprite_packs": len(manifest["sprites"]),
        "sprite_images": sum(e["stats"]["by_ext"].get(".png", 0) for e in manifest["sprites"].values() if "stats" in e) + 1,
        "kit_packs": len(manifest["kits"]),
        "kit_glb_models": sum(e["glb_stats"]["files"] for e in manifest["kits"].values()),
        "audio_packs": len(manifest["audio"]),
        "audio_files": sum(e["stats"]["by_ext"].get(".ogg", 0) for e in manifest["audio"].values()),
    }
    manifest["totals"]["animation_clips_unique"] = len({
        c for e in manifest["animations"].values() for c in e.get("clips", [])
    })
    OUT.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print("wrote", display(OUT))
    print(json.dumps(manifest["totals"], ensure_ascii=False, indent=2))
    for sec in ("animations", "models", "sprites", "kits", "audio"):
        for slug, e in manifest[sec].items():
            key = "stats" if "stats" in e else None
            if key:
                bt = e['stats'].get('by_ext', {})
                print(f"  {sec}/{slug}: {e['stats']['files']} files, {e['stats']['bytes']/1e6:.1f} MB {bt}")
            else:
                print(f"  {sec}/{slug}: clips={len(e.get('clips', []))} bytes={e.get('bytes')}")


if __name__ == "__main__":
    main()
