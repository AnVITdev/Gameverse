"""Tạo model 3D có xương (.glb) từ ảnh idle qua Tripo 3D API.

Cần API key Tripo: đặt biến môi trường TRIPO_API_KEY, hoặc ghi vào file .env
ở thư mục gốc dự án:  TRIPO_API_KEY=tsk_xxx

Chạy:  python tools/make_models.py            (làm hết, có thể chạy lại để tiếp tục)
       python tools/make_models.py 01 03      (chỉ làm nhân vật số 01 và 03)

Quy trình mỗi nhân vật:
  1. Upload ảnh idle  -> file_token
  2. POST /generation/image-to-model (v3.1)  -> task_id -> model .glb chưa xương
  3. POST /animations/rig (v3.0, biped, mixamo, glb) -> model .glb có xương
  4. Tải về assets/models/<stem>.glb, kiểm tra GLB có skin + joint, ghi manifest.
Tiến độ lưu ở assets/models/.state.json để chạy lại không bị tính phí lần nữa.
Ảnh nguồn: assets/characters/<stem>/idle.png (xem manifest.json).
"""
import json
import os
import re
import struct
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor

import requests

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_MANIFEST = os.path.join(ROOT, "assets", "characters", "manifest.json")
OUT_DIR = os.path.join(ROOT, "assets", "models")
STATE_PATH = os.path.join(OUT_DIR, ".state.json")
OUT_MANIFEST = os.path.join(OUT_DIR, "manifest.json")

BASE = "https://openapi.tripo3d.ai/v3"
MODEL = "v3.1-20260211"        # image-to-model
RIG_MODEL = "v3.0-20260909"    # auto rig cho người (biped)
RIG_TYPE = "biped"
RIG_SPEC = "mixamo"            # tên xương theo chuẩn Mixamo
FACE_LIMIT = 50000             # polycount gợi ý cho game
POLL = 5
MODEL_TIMEOUT = 1800
RIG_TIMEOUT = 1200
WORKERS = 4

_lock = threading.Lock()


def load_key():
    key = os.environ.get("TRIPO_API_KEY", "").strip()
    env_path = os.path.join(ROOT, ".env")
    if not key and os.path.exists(env_path):
        with open(env_path, encoding="utf-8") as f:
            for line in f:
                m = re.match(r"\s*TRIPO_API_KEY\s*=\s*(.+?)\s*$", line)
                if m:
                    key = m.group(1).strip().strip("'\"")
                    break
    if not key:
        sys.exit("Thiếu TRIPO_API_KEY. Đặt biến môi trường hoặc ghi vào .env: TRIPO_API_KEY=...")
    return key


API_KEY = ""


def api(method, path, timeout=60, **kw):
    timeout = kw.pop("timeout", timeout)
    for attempt in range(6):
        try:
            r = requests.request(method, BASE + path,
                                 headers={"Authorization": f"Bearer {API_KEY}"}, timeout=timeout, **kw)
        except requests.RequestException as e:
            if attempt == 5:
                raise
            time.sleep(3 * (attempt + 1))
            continue
        if r.status_code == 429 or r.status_code >= 500:
            if attempt == 5:
                raise RuntimeError(f"{method} {path} -> HTTP {r.status_code}: {r.text[:300]}")
            time.sleep(5 * (attempt + 1))
            continue
        try:
            j = r.json()
        except ValueError:
            raise RuntimeError(f"{method} {path} -> HTTP {r.status_code}: {r.text[:300]}")
        if r.status_code >= 400 or j.get("code") not in (0, None):
            raise RuntimeError(f"{method} {path} -> HTTP {r.status_code} code={j.get('code')} "
                               f"{j.get('message') or j.get('suggestion') or ''}")
        return j["data"]
    raise RuntimeError("Hết lượt thử lại")


def wait_task(task_id, label, timeout):
    start, last = time.time(), None
    while time.time() - start < timeout:
        d = api("GET", f"/tasks/{task_id}")
        status, progress = d.get("status"), d.get("progress", 0)
        if status != last:
            print(f"  [{label}] {status} {progress}%", flush=True)
            last = status
        if status == "success":
            return d.get("output") or {}
        if status in ("failed", "cancelled", "banned", "expired"):
            raise RuntimeError(f"[{label}] task {status}: {json.dumps(d)[:400]}")
        if d.get("files_expired") is True:
            raise RuntimeError(f"[{label}] output đã hết hạn")
        time.sleep(POLL)
    raise TimeoutError(f"[{label}] task {task_id} quá {timeout}s")


def upload_image(path, label):
    with open(path, "rb") as f:
        r = requests.post(BASE + "/files", headers={"Authorization": f"Bearer {API_KEY}"},
                          files={"file": (os.path.basename(path), f, "image/png")}, timeout=120)
    j = r.json()
    if r.status_code >= 400 or j.get("code") not in (0, None):
        raise RuntimeError(f"[{label}] upload lỗi: {j}")
    return j["data"]["file_token"]


def download(url, dest, label):
    tmp = dest + ".part"
    with requests.get(url, stream=True, timeout=180) as r:
        r.raise_for_status()
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)
    if os.path.getsize(tmp) < 1000 or open(tmp, "rb").read(4) != b"glTF":
        os.remove(tmp)
        raise RuntimeError(f"[{label}] file tải về không phải GLB")
    os.replace(tmp, dest)


def glb_info(path):
    """Đọc JSON chunk của GLB: số khớp, số xương, số tam giác."""
    with open(path, "rb") as f:
        magic, ver, _length = struct.unpack("<4sII", f.read(12))
        if magic != b"glTF" or ver != 2:
            raise ValueError("không phải GLB 2.0")
        clen, ctype = struct.unpack("<II", f.read(8))
        if ctype != 0x4E4F534A:
            raise ValueError("chunk đầu không phải JSON")
        g = json.loads(f.read(clen).decode("utf-8"))
    skins = g.get("skins", [])
    joints = max((len(s.get("joints", [])) for s in skins), default=0)
    tris = 0
    for mesh in g.get("meshes", []):
        for prim in mesh.get("primitives", []):
            acc = prim.get("indices")
            if acc is not None:
                tris += g["accessors"][acc]["count"] // 3
    return {
        "skins": len(skins),
        "joints": joints,
        "meshes": len(g.get("meshes", [])),
        "materials": len(g.get("materials", [])),
        "textures": len(g.get("textures", [])),
        "animations": [a.get("name", "") for a in g.get("animations", [])],
        "triangles": tris,
        "bytes": os.path.getsize(path),
    }


def save_state(state):
    tmp = STATE_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, ensure_ascii=False, indent=2)
    os.replace(tmp, STATE_PATH)


def process(char, state):
    stem = char["stem"]
    label = f'{char["id"]:02d} {char["key"]}'
    st = state.setdefault(stem, {})
    glb_path = os.path.join(OUT_DIR, stem + ".glb")

    def checkpoint():
        with _lock:
            save_state(state)

    if st.get("done") and os.path.exists(glb_path):
        print(f"[{label}] bỏ qua, đã có {os.path.basename(glb_path)}", flush=True)
        return

    # 1. upload ảnh idle
    if not st.get("file_token"):
        st["file_token"] = upload_image(os.path.join(ROOT, char["poses"]["idle"]), label)
        checkpoint()

    # 2. ảnh -> model chưa xương
    if not st.get("model_task"):
        d = api("POST", "/generation/image-to-model", json={
            "input": st["file_token"], "model": MODEL, "texture": True, "pbr": True,
            "texture_quality": "standard", "face_limit": FACE_LIMIT})
        st["model_task"] = d["task_id"]
        checkpoint()
    if not st.get("model_url"):
        out = wait_task(st["model_task"], label + " model", MODEL_TIMEOUT)
        st["model_url"] = out.get("model_url") or out.get("pbr_model") or ""
        if not st["model_url"]:
            raise RuntimeError(f"[{label}] không có model_url: {out}")
        checkpoint()

    # 3. gắn xương
    if not st.get("rig_task"):
        d = api("POST", "/animations/rig", json={
            "input": st["model_task"], "model": RIG_MODEL, "rig_type": RIG_TYPE,
            "spec": RIG_SPEC, "out_format": "glb"})
        st["rig_task"] = d["task_id"]
        checkpoint()
    if not st.get("rig_url"):
        out = wait_task(st["rig_task"], label + " rig", RIG_TIMEOUT)
        st["rig_url"] = out.get("model_url") or ""
        if not st["rig_url"]:
            raise RuntimeError(f"[{label}] không có model_url sau khi rig: {out}")
        checkpoint()

    # 4. tải về + kiểm tra
    download(st["rig_url"], glb_path, label)
    info = glb_info(glb_path)
    if info["skins"] < 1 or info["joints"] < 1:
        raise RuntimeError(f"[{label}] GLB không có xương: {info}")
    st.update(done=True, info=info)
    checkpoint()
    print(f"[{label}] OK -> {os.path.basename(glb_path)} | {info['bytes'] / 1e6:.1f} MB | "
          f"{info['joints']} xương | {info['triangles']:,} tam giác", flush=True)


def write_manifest(chars, state):
    models = []
    for c in chars:
        stem = c["stem"]
        st = state.get(stem, {})
        if not (st.get("done") and "info" in st):
            continue
        info = st["info"]
        models.append({
            "id": c["id"], "key": c["key"], "name": c["name"],
            "file": f"assets/models/{stem}.glb",
            "source_image": c["poses"]["idle"],
            **{k: info[k] for k in ("bytes", "joints", "meshes", "materials", "triangles")},
            "skins": info["skins"],
            "rig_type": RIG_TYPE, "skeleton": RIG_SPEC,
            "model_task": st.get("model_task"), "rig_task": st.get("rig_task"),
        })
    manifest = {
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "service": "Tripo 3D API v3", "format": "glb",
        "image_to_model": MODEL, "rig_model": RIG_MODEL,
        "rig_type": RIG_TYPE, "skeleton": RIG_SPEC,
        "models": models,
    }
    with open(OUT_MANIFEST, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)


def main():
    global API_KEY
    API_KEY = load_key()
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(SRC_MANIFEST, encoding="utf-8") as f:
        chars = json.load(f)["characters"]
    wanted = {a.zfill(2) for a in sys.argv[1:]}
    if wanted:
        chars = [c for c in chars if f'{c["id"]:02d}' in wanted]
        if not chars:
            sys.exit("Không tìm thấy nhân vật: " + ", ".join(sorted(wanted)))
    state = {}
    if os.path.exists(STATE_PATH):
        with open(STATE_PATH, encoding="utf-8") as f:
            state = json.load(f)

    failed = []
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        futs = {ex.submit(process, c, state): c for c in chars}
        for fut, c in futs.items():
            try:
                fut.result()
            except Exception as e:  # noqa: BLE001
                failed.append((c["key"], str(e)))
                print(f'[LỖI {c["id"]:02d} {c["key"]}] {e}', flush=True)

    with open(SRC_MANIFEST, encoding="utf-8") as f:
        all_chars = json.load(f)["characters"]
    write_manifest(all_chars, state)
    print(f"Xong: {sum(1 for s in state.values() if s.get('done'))}/{len(all_chars)} model có xương.")
    if failed:
        print("Lỗi:", failed)
        sys.exit(1)


if __name__ == "__main__":
    main()
