import bpy
import json
import math
import sys
from pathlib import Path
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

def arg_value(name, default=None):
    return args[args.index(name) + 1] if name in args else default

FACTORY_ROOT = Path(arg_value("--factory-root"))
QUEUE_PATH = Path(arg_value("--queue"))
OUTPUT = Path(arg_value("--output"))
if not FACTORY_ROOT.exists():
    raise FileNotFoundError(FACTORY_ROOT)
if not QUEUE_PATH.exists():
    raise FileNotFoundError(QUEUE_PATH)

manifest_path = FACTORY_ROOT / "reports" / "architecture_library_manifest.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
models = {item["asset_id"]: item for item in manifest["models"] if item.get("asset_id")}
queue = json.loads(QUEUE_PATH.read_text(encoding="utf-8"))
requests = queue.get("requests") or []
if not requests:
    raise RuntimeError("No sprite requests in demand queue")

camera_cfg = queue.get("camera") or {}
resolution = int(camera_cfg.get("resolution", 768))
samples = int(camera_cfg.get("samples", 16))
ortho_scale = float(camera_cfg.get("orthoScaleM", 24))
pixels_per_metre = float(camera_cfg.get("pixelsPerMetre", 16))
vertical_compensation = math.sqrt(2)

OUTPUT.mkdir(parents=True, exist_ok=True)
raw_root = OUTPUT / "raw"
raw_root.mkdir(parents=True, exist_ok=True)

catalog = {
    "format": "aracatexas-osm-residential-blender-renders-v1",
    "camera": {
        "resolution": [resolution, resolution],
        "samples": samples,
        "ortho_scale_m": ortho_scale,
        "game_pixels_per_metre": pixels_per_metre,
        "vertical_compensation": vertical_compensation,
        "angle_convention": "0 degrees = front facing South; model rotates around local/world Z"
    },
    "frames": {}
}

def rotate_camera(camera):
    camera.location = (0, -25, 27.4)
    target = Vector((0, 0, 2.4))
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()

grouped = {}
for request in requests:
    grouped.setdefault(request["modelId"], []).append(request)

total = len(requests)
done = 0

for model_index, (model_id, model_requests) in enumerate(grouped.items(), start=1):
    model = models.get(model_id)
    if not model:
        raise RuntimeError("Model not present in Blender manifest: " + model_id)
    blend_path = FACTORY_ROOT / model["blend_file"]
    if not blend_path.exists():
        raise FileNotFoundError(blend_path)

    print("OSM_MODEL_START", model_index, len(grouped), model_id, flush=True)
    bpy.ops.wm.open_mainfile(filepath=str(blend_path))
    scene = bpy.context.scene
    root = bpy.data.objects.get("ROOT_" + model_id)
    camera = bpy.data.objects.get("Camera_Sprite")
    if root is None or camera is None:
        raise RuntimeError("Missing ROOT_" + model_id + " or Camera_Sprite in " + str(blend_path))

    scene.camera = camera
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = ortho_scale
    rotate_camera(camera)
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.eevee.taa_render_samples = samples
    scene.render.resolution_x = resolution
    scene.render.resolution_y = resolution
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "Standard"
    scene.render.image_settings.compression = 15

    dimensions = model.get("dimensions_m") or {}
    body_depth = float(dimensions.get("depth", 0))
    if body_depth <= 0:
        raise RuntimeError(model_id + ": missing positive body depth")

    model_dir = raw_root / model_id
    model_dir.mkdir(parents=True, exist_ok=True)

    for request in model_requests:
        angle_tenths = int(request["angleTenths"]) % 3600
        angle = angle_tenths / 10.0
        mirror = bool(request["mirrorLocalX"])
        mirror_token = "mx" if mirror else "nx"
        frame_id = model_id + "_a" + str(angle_tenths).zfill(4) + "_" + mirror_token

        root.location = (0.0, 0.0, 0.0)
        root.rotation_mode = "XYZ"
        root.scale = (-1.0 if mirror else 1.0, 1.0, 1.0)
        root.rotation_euler = (0.0, 0.0, math.radians(angle))
        bpy.context.view_layer.update()

        local_anchor = Vector((0.0, -body_depth / 2.0, 0.0))
        world_anchor = root.matrix_world @ local_anchor
        ndc = world_to_camera_view(scene, camera, world_anchor)
        if not (0.0 <= ndc.x <= 1.0 and 0.0 <= ndc.y <= 1.0):
            raise RuntimeError(
                frame_id + ": anchor outside camera at " +
                str((round(ndc.x, 4), round(ndc.y, 4)))
            )

        dst = model_dir / (frame_id + ".png")
        scene.render.filepath = str(dst)
        print("OSM_RENDER_START", frame_id, "progress", done + 1, "/", total, flush=True)
        bpy.ops.render.render(write_still=True)

        catalog["frames"][frame_id] = {
            "frame": frame_id,
            "model_id": model_id,
            "angle_deg": angle,
            "angle_tenths": angle_tenths,
            "mirror_local_x": mirror,
            "source_x": ndc.x * resolution,
            "source_y": (1.0 - ndc.y) * resolution,
            "render": str(dst.relative_to(OUTPUT)).replace("\\", "/"),
            "canvas_size": None,
            "origin": None
        }
        done += 1
        print("OSM_RENDER_DONE", frame_id, "progress", done, "/", total, flush=True)

    (OUTPUT / "render_catalog.json").write_text(
        json.dumps(catalog, indent=2, ensure_ascii=False),
        encoding="utf-8"
    )

print("OSM_RESIDENTIAL_BLENDER_COMPLETE", total, "frames", flush=True)
