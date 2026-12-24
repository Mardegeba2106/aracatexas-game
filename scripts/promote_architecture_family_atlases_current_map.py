from pathlib import Path
import json
import shutil

GAME_ROOT = Path(__file__).resolve().parents[1]
FACTORY_ROOT = Path(r"C:\Users\guilh\Desktop\casa 3d\Aracatexas-Sprite-Factory-v2\architecture_library\v1")
SOURCE = FACTORY_ROOT / "output" / "architecture-candidates-v1"
DEST = GAME_ROOT / "public" / "assets" / "environment" / "architecture-families-v1"
CATALOG_IN = SOURCE / "candidate_sprite_catalog.json"
CATALOG_OUT = DEST / "candidate_sprite_catalog.json"

def main():
    catalog = json.loads(CATALOG_IN.read_text(encoding="utf-8"))
    copied = []
    total_frames = 0
    max_dimension = 0

    for family_id, family in catalog.get("families", {}).items():
        pages = family.get("atlases") or ([family["atlas"]] if family.get("atlas") else [])
        if not pages:
            raise RuntimeError(f"{family_id}: no atlas pages")

        for page in pages:
            src_png = FACTORY_ROOT / page["png"]
            src_json = FACTORY_ROOT / page["json"]
            if not src_png.is_file() or not src_json.is_file():
                raise FileNotFoundError(f"Missing page assets for {family_id}: {src_png}")
            w, h = page["size"]
            if max(w, h) > 4096:
                raise RuntimeError(f"{family_id} page {page['key']} exceeds 4096px: {w}x{h}")

            dst_png = DEST / Path(page["png"]).name
            dst_json = DEST / Path(page["json"]).name
            shutil.copy2(src_png, dst_png)
            shutil.copy2(src_json, dst_json)
            page["png"] = "assets/environment/architecture-families-v1/" + dst_png.name
            page["json"] = "assets/environment/architecture-families-v1/" + dst_json.name
            copied.extend([dst_png.name, dst_json.name])
            max_dimension = max(max_dimension, w, h)

        family["atlas"] = pages[0]
        family["atlases"] = pages
        total_frames += len(family.get("frames", {}))

    catalog["version"] = "2.0.0"
    catalog["status"] = "MAP_EXPANDED_DEMAND_ANGLE_ATLASES_READY"
    catalog["source_map"] = {
        "lot_polygons": 49404,
        "valid_house_specs": 31772,
        "rendered_family_lots": 21652,
        "demanded_angle_variants": 2314,
        "angle_step_deg": 0.5,
        "render_resolution": [512, 512],
        "render_samples": 4,
        "max_atlas_dimension": max_dimension
    }
    DEST.mkdir(parents=True, exist_ok=True)
    CATALOG_OUT.write_text(json.dumps(catalog, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({
        "catalog": str(CATALOG_OUT),
        "copied_files": len(copied),
        "copied_names": copied,
        "families": len(catalog.get("families", {})),
        "frames": total_frames,
        "max_atlas_dimension": max_dimension
    }, indent=2, ensure_ascii=False))

if __name__ == "__main__":
    main()
