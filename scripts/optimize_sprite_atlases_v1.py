import os, json, math, glob, traceback
from PIL import Image

ROOT = r"C:\Users\guilh\Desktop\python\aracatexas-game"
ENV = os.path.join(ROOT, "public", "assets", "environment")
OUT = os.path.join(ENV, "optimized-atlases-v1")
PADDING = 2
MAX_SIDE = 4096

TARGETS = [
    "architecture-families-v1",
    "compacta-profiles-v1",
    "compacta-matched-v3",
]

def next_pow2(v):
    return 1 << max(0, int(v - 1).bit_length())

def pack_items(items):
    # MaxRects best-short-side-fit: test several bin widths and keep the smallest
    # power-of-two texture area. Rotation is disabled to preserve sprite orientation.
    from rectpack import newPacker, MaxRectsBssf, SORT_AREA
    rects = []
    for i, it in enumerate(items):
        w = it["image"].width + PADDING*2
        h = it["image"].height + PADDING*2
        rects.append((w,h,i))
    best = None
    for bin_w in (512, 768, 1024, 1536, 2048, 3072, 4096):
        packer = newPacker(pack_algo=MaxRectsBssf, sort_algo=SORT_AREA, rotation=False)
        packer.add_bin(bin_w, MAX_SIDE, count=1)
        for w,h,rid in rects:
            packer.add_rect(w,h,rid)
        packer.pack()
        placed = packer.rect_list()
        if len(placed) != len(items):
            continue
        used_w = max(x+w for _,x,y,w,h,rid in placed)
        used_h = max(y+h for _,x,y,w,h,rid in placed)
        atlas_w = next_pow2(max(1,used_w))
        atlas_h = next_pow2(max(1,used_h))
        if atlas_w > MAX_SIDE or atlas_h > MAX_SIDE:
            continue
        score = atlas_w * atlas_h
        candidate = (score, abs(math.log(max(1,atlas_w)/max(1,atlas_h))), atlas_w, atlas_h, placed)
        if best is None or candidate[:2] < best[:2]:
            best = candidate
    if best is None:
        raise RuntimeError("Nao foi possivel empacotar todos os frames em atlas ate 4096px")
    _, _, atlas_w, atlas_h, placed = best
    for _,x,y,w,h,rid in placed:
        items[rid]["packed"] = (x+PADDING,y+PADDING)
    return items, atlas_w, atlas_h
def process_pair(folder, png_path, json_path):
    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)
    frames = data.get("frames")
    if not isinstance(frames, dict) or not frames:
        return None
    source = Image.open(png_path).convert("RGBA")
    items = []
    for name, meta in frames.items():
        fr = meta.get("frame", {})
        x, y, w, h = [int(fr[k]) for k in ("x", "y", "w", "h")]
        if w <= 0 or h <= 0 or x < 0 or y < 0 or x+w > source.width or y+h > source.height:
            raise ValueError("Frame fora da imagem: %s (%s)" % (name, fr))
        original = source.crop((x, y, x+w, y+h))
        alpha_box = original.getchannel("A").getbbox()
        if alpha_box:
            l, t, r, b = alpha_box
            # Include a small transparent guard band without changing any visible pixel.
            l = max(0, l-PADDING); t = max(0, t-PADDING)
            r = min(w, r+PADDING); b = min(h, b+PADDING)
            cropped = original.crop((l, t, r, b))
        else:
            l = t = 0
            cropped = Image.new("RGBA", (1, 1), (0,0,0,0))
        old_ss = meta.get("sourceSize") or {"w": w, "h": h}
        old_pivot = meta.get("pivot")
        items.append({
            "name": name, "meta": meta, "image": cropped,
            "offset": (l,t), "source_size": old_ss, "pivot": old_pivot
        })
    ordered, atlas_w, atlas_h = pack_items(items)
    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0,0,0,0))
    new_frames = {}
    for it in ordered:
        px, py = it["packed"]
        atlas.alpha_composite(it["image"], (px,py))
        sw = int(it["source_size"].get("w", it["meta"]["frame"]["w"]))
        sh = int(it["source_size"].get("h", it["meta"]["frame"]["h"]))
        ow, oh = it["image"].size
        ox, oy = it["offset"]
        entry = {
            "frame": {"x":px, "y":py, "w":ow, "h":oh},
            "rotated": False,
            "trimmed": True,
            "spriteSourceSize": {"x":ox, "y":oy, "w":ow, "h":oh},
            "sourceSize": {"w":sw, "h":sh}
        }
        if it["pivot"] is not None:
            entry["pivot"] = it["pivot"]
        elif "pivot" in it["meta"]:
            entry["pivot"] = it["meta"]["pivot"]
        new_frames[it["name"]] = entry

    rel_folder = os.path.relpath(folder, ENV)
    out_folder = os.path.join(OUT, rel_folder)
    os.makedirs(out_folder, exist_ok=True)
    base = os.path.splitext(os.path.basename(png_path))[0]
    out_png = os.path.join(out_folder, base + ".png")
    out_json = os.path.join(out_folder, base + ".json")
    atlas.save(out_png, optimize=True)
    result = {
        "frames": new_frames,
        "meta": {
            "app": "Aracatexas Sprite Atlas Optimizer v1",
            "version": "1.0",
            "image": base + ".png",
            "format": "RGBA8888",
            "size": {"w": atlas_w, "h": atlas_h},
            "scale": "1"
        }
    }
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, separators=(",",":"))
    old_pixels = source.width * source.height
    new_pixels = atlas_w * atlas_h
    old_bytes = os.path.getsize(png_path)
    new_bytes = os.path.getsize(out_png)
    return {
        "folder": rel_folder, "name": base, "frames": len(items),
        "old_size": [source.width,source.height], "new_size": [atlas_w,atlas_h],
        "old_rgba_mib": round(old_pixels*4/1048576,2),
        "new_rgba_mib": round(new_pixels*4/1048576,2),
        "old_png_kib": round(old_bytes/1024,1), "new_png_kib": round(new_bytes/1024,1),
        "area_reduction_pct": round((1-new_pixels/old_pixels)*100,1),
        "png_reduction_pct": round((1-new_bytes/old_bytes)*100,1),
        "opaque_pct": round(sum(it["image"].width*it["image"].height for it in items)/max(1,new_pixels)*100,1)
    }

def main():
    os.makedirs(OUT, exist_ok=True)
    results=[]
    for rel in TARGETS:
        folder=os.path.join(ENV,rel)
        for png in sorted(glob.glob(os.path.join(folder,"*.png"))):
            js=os.path.splitext(png)[0]+".json"
            if not os.path.isfile(js):
                continue
            result=process_pair(folder,png,js)
            if result: results.append(result)
    report={"schema":"aracatexas.optimized-atlas-report","version":1,"padding":PADDING,"targets":TARGETS,"atlas_count":len(results),"atlases":results}
    report_path=os.path.join(OUT,"optimization-report.json")
    with open(report_path,"w",encoding="utf-8") as f: json.dump(report,f,ensure_ascii=False,indent=2)
    print("ATLAS_OPTIMIZATION_RESULT")
    print(json.dumps({"atlas_count":len(results),"frame_count":sum(x["frames"] for x in results),"before_rgba_mib":round(sum(x["old_rgba_mib"] for x in results),2),"after_rgba_mib":round(sum(x["new_rgba_mib"] for x in results),2),"before_png_kib":round(sum(x["old_png_kib"] for x in results),1),"after_png_kib":round(sum(x["new_png_kib"] for x in results),1),"atlases":results},ensure_ascii=False))
    print("REPORT="+report_path)

if __name__=="__main__":
    main()\n
