import argparse
import json
import math
from pathlib import Path
from PIL import Image, ImageChops, ImageFilter

parser = argparse.ArgumentParser()
parser.add_argument("--queue", required=True)
parser.add_argument("--raw", required=True)
parser.add_argument("--output", required=True)
parser.add_argument("--source-catalog", required=True)
args = parser.parse_args()

queue_path = Path(args.queue)
raw_root = Path(args.raw)
output_root = Path(args.output)
source_catalog_path = Path(args.source_catalog)

queue = json.loads(queue_path.read_text(encoding="utf-8"))
render_catalog = json.loads((raw_root / "render_catalog.json").read_text(encoding="utf-8"))
source_catalog = json.loads(source_catalog_path.read_text(encoding="utf-8"))
camera = render_catalog["camera"]
resolution = int(camera["resolution"][0])
ortho_scale = float(camera["ortho_scale_m"])
game_ppm = float(camera["game_pixels_per_metre"])
vertical_compensation = float(camera["vertical_compensation"])
if abs(vertical_compensation - math.sqrt(2)) > 1e-6:
    raise ValueError("Unexpected vertical camera compensation")
world_pixel_scale = game_ppm / (resolution / ortho_scale)

PADDING = 2
MAX_ATLAS = 2048
PALETTE_COLORS = 32
OUTLINE = (43, 28, 21, 255)
ALPHA_CUTOFF = 127

output_root.mkdir(parents=True, exist_ok=True)

def process_frame(frame_id, meta):
    source = raw_root / meta["render"]
    image = Image.open(source).convert("RGBA")
    src_w, src_h = image.size
    stretched_h = round(src_h * vertical_compensation)
    image = image.resize((src_w, stretched_h), Image.Resampling.NEAREST)
    bbox = image.getchannel("A").getbbox()
    if not bbox:
        raise ValueError(frame_id + ": render is fully transparent")
    left, top, right, bottom = bbox
    if left <= 1 or top <= 1 or right >= src_w - 1 or bottom >= stretched_h - 1:
        raise ValueError(frame_id + ": render clipped at camera boundary " + str(bbox))

    crop = image.crop(bbox)
    anchor_x = float(meta["source_x"]) - left
    anchor_y = float(meta["source_y"]) * (stretched_h / src_h) - top
    scaled_size = (
        max(1, round(crop.width * world_pixel_scale)),
        max(1, round(crop.height * world_pixel_scale))
    )
    resized = crop.resize(scaled_size, Image.Resampling.BOX)
    hard_alpha = resized.getchannel("A").point(
        lambda value: 255 if value > ALPHA_CUTOFF else 0
    )
    resized.putalpha(hard_alpha)

    quantized = resized.convert("RGB").quantize(
        colors=PALETTE_COLORS, dither=Image.Dither.NONE
    ).convert("RGB")
    colored = quantized.convert("RGBA")
    colored.putalpha(resized.getchannel("A"))

    solid = resized.getchannel("A").point(lambda value: 255 if value > 24 else 0)
    expanded = solid.filter(ImageFilter.MaxFilter(3))
    outline_alpha = ImageChops.subtract(expanded, solid)
    outline_layer = Image.new("RGBA", resized.size, OUTLINE)
    outline_layer.putalpha(outline_alpha)
    composed = Image.alpha_composite(outline_layer, colored)

    return {
        "image": composed,
        "scaled_anchor": [
            anchor_x * world_pixel_scale,
            anchor_y * world_pixel_scale
        ],
        "angle_deg": float(meta["angle_deg"]),
        "angle_tenths": int(meta["angle_tenths"]),
        "mirror_local_x": bool(meta["mirror_local_x"])
    }

frames_by_family = {}
for frame_id, meta in render_catalog["frames"].items():
    model_id = meta["model_id"]
    frames_by_family.setdefault(model_id, []).append(
        (frame_id, process_frame(frame_id, meta))
    )

pages = []
families = {}
for model_id, entries in frames_by_family.items():
    max_w = max(item["image"].width for _, item in entries)
    max_h = max(item["image"].height for _, item in entries)
    cell_w, cell_h = max_w + 4, max_h + 4
    if cell_w > MAX_ATLAS or cell_h > MAX_ATLAS:
        raise ValueError(model_id + ": one sprite exceeds atlas size limit")

    columns = min(8, max(1, MAX_ATLAS // cell_w))
    rows_per_page = max(1, MAX_ATLAS // cell_h)
    capacity = columns * rows_per_page
    family_frames = {}
    atlas_page_names = []

    for page_index in range(math.ceil(len(entries) / capacity)):
        page_entries = entries[page_index * capacity:(page_index + 1) * capacity]
        rows = math.ceil(len(page_entries) / columns)
        atlas_w = columns * cell_w
        atlas_h = rows * cell_h
        atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
        atlas_frames = {}

        for index, (frame_id, item) in enumerate(page_entries):
            column, row = index % columns, index // columns
            x, y = column * cell_w, row * cell_h
            sprite = Image.new("RGBA", (cell_w, cell_h), (0, 0, 0, 0))
            sprite_x = (cell_w - item["image"].width) // 2
            sprite_y = cell_h - item["image"].height - 2
            sprite.alpha_composite(item["image"], (sprite_x, sprite_y))
            atlas.alpha_composite(sprite, (x, y))

            anchor_x = sprite_x + item["scaled_anchor"][0]
            anchor_y = sprite_y + item["scaled_anchor"][1]
            origin = [
                round(anchor_x / cell_w, 6),
                round(anchor_y / cell_h, 6)
            ]
            if not all(0 <= value <= 1 for value in origin):
                raise ValueError(frame_id + ": normalized anchor outside sprite canvas")

            atlas_frames[frame_id] = {
                "frame": {"x": x, "y": y, "w": cell_w, "h": cell_h},
                "rotated": False,
                "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": cell_w, "h": cell_h},
                "sourceSize": {"w": cell_w, "h": cell_h}
            }

            family_frames[frame_id] = {
                "frame": frame_id,
                "frameName": frame_id,
                "atlasKey": None,
                "origin": origin,
                "phaserScale": 1.0,
                "canvas_size": [cell_w, cell_h],
                "angle_deg": item["angle_deg"],
                "angle_tenths": item["angle_tenths"],
                "mirror_local_x": item["mirror_local_x"]
            }

        page_token = str(page_index).zfill(2)
        atlas_key = "osm-residential-" + model_id + "-p" + page_token
        file_base = "architecture_" + model_id + "_p" + page_token
        png_path = output_root / (file_base + ".png")
        json_path = output_root / (file_base + ".json")
        atlas.save(png_path, optimize=True)
        atlas_json = {
            "frames": atlas_frames,
            "meta": {
                "app": "Araçatexas OSM residential sprite baker",
                "version": "1.0",
                "image": png_path.name,
                "format": "RGBA8888",
                "size": {"w": atlas_w, "h": atlas_h},
                "scale": "1"
            }
        }
        json_path.write_text(json.dumps(atlas_json, indent=2), encoding="utf-8")
        pages.append({
            "key": atlas_key,
            "png": "assets/environment/osm-residential-v1/" + png_path.name,
            "json": "assets/environment/osm-residential-v1/" + json_path.name,
            "frame_count": len(page_entries),
            "size": [atlas_w, atlas_h]
        })
        atlas_page_names.append(atlas_key)

        for frame_id, frame_data in family_frames.items():
            if frame_id in atlas_frames:
                frame_data["atlasKey"] = atlas_key

    families[model_id] = {
        "frames": family_frames,
        "pages": atlas_page_names,
        "frame_count": len(family_frames)
    }

building_assignments = {}
for key, building in (queue.get("buildings") or {}).items():
    building_assignments[key] = {
        "modelId": building["modelId"],
        "frameName": building["frameName"],
        "fitScale": float(building["fitScale"]),
        "angleDeg": float(building["angleDeg"]),
        "mirrorLocalX": bool(building["mirrorLocalX"]),
        "widthM": float(building["widthM"]),
        "depthM": float(building["depthM"]),
        "areaM2": float(building["areaM2"]),
        "buildingType": building["buildingType"]
    }

manifest = {
    "format": "aracatexas-osm-residential-sprites-v1",
    "source": "Blender 4.5.5 exact-angle renders, post-processed into Phaser atlases",
    "sourceMapVersion": queue.get("sourceMapVersion"),
    "generatedAt": queue.get("generatedAt"),
    "camera": camera,
    "worldPixelScale": world_pixel_scale,
    "pages": pages,
    "families": families,
    "buildings": building_assignments,
    "counts": {
        "uniqueResidentialBuildings": len(building_assignments),
        "uniqueSpriteFrames": sum(family["frame_count"] for family in families.values()),
        "atlasPages": len(pages)
    }
}
(output_root / "catalog.json").write_text(
    json.dumps(manifest, indent=2, ensure_ascii=False),
    encoding="utf-8"
)
print("OSM_RESIDENTIAL_POSTPROCESS_COMPLETE")
print(json.dumps(manifest["counts"], indent=2))
