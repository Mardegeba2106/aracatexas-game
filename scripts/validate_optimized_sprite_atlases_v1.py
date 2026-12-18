import os, json, glob
from PIL import Image, ImageChops

ROOT = r"C:\Users\guilh\Desktop\python\aracatexas-game"
ENV = os.path.join(ROOT, "public", "assets", "environment")
OPT = os.path.join(ENV, "optimized-atlases-v1")

def main():
    checked_atlases = 0
    checked_frames = 0
    errors = []
    recommendations = []
    total_old = total_new = 0
    total_old_png = total_new_png = 0
    for rel in ("architecture-families-v1","compacta-profiles-v1","compacta-matched-v3"):
        src_folder = os.path.join(ENV,rel)
        out_folder = os.path.join(OPT,rel)
        for src_png in sorted(glob.glob(os.path.join(src_folder,"*.png"))):
            base = os.path.splitext(os.path.basename(src_png))[0]
            src_json = os.path.join(src_folder,base+".json")
            out_png = os.path.join(out_folder,base+".png")
            out_json = os.path.join(out_folder,base+".json")
            if not (os.path.isfile(src_json) and os.path.isfile(out_png) and os.path.isfile(out_json)):
                continue
            with open(src_json,encoding="utf-8") as f: old_data=json.load(f)
            with open(out_json,encoding="utf-8") as f: new_data=json.load(f)
            old_frames=old_data["frames"]; new_frames=new_data["frames"]
            if set(old_frames) != set(new_frames):
                errors.append(rel+"/"+base+": frame names differ")
                continue
            old_img=Image.open(src_png).convert("RGBA")
            new_img=Image.open(out_png).convert("RGBA")
            for name, old_meta in old_frames.items():
                nf=new_frames[name]
                if nf.get("sourceSize") != old_meta.get("sourceSize") and old_meta.get("sourceSize") is not None:
                    errors.append(rel+"/"+base+"/"+name+": sourceSize changed")
                    continue
                if nf.get("pivot") != old_meta.get("pivot"):
                    errors.append(rel+"/"+base+"/"+name+": pivot changed")
                    continue
                of=old_meta["frame"]; nfr=nf["frame"]; ss=nf["sourceSize"]; ssr=nf["spriteSourceSize"]
                original=old_img.crop((of["x"],of["y"],of["x"]+of["w"],of["y"]+of["h"]))
                crop=new_img.crop((nfr["x"],nfr["y"],nfr["x"]+nfr["w"],nfr["y"]+nfr["h"]))
                rebuilt=Image.new("RGBA",(int(ss["w"]),int(ss["h"])),(0,0,0,0))
                rebuilt.alpha_composite(crop,(int(ssr["x"]),int(ssr["y"])))
                # Compare all visible pixels exactly; ignore RGB values hidden under alpha=0.
                mask=Image.eval(original.getchannel("A"),lambda a:255 if a>0 else 0)
                alpha_diff=ImageChops.difference(original.getchannel("A"),rebuilt.getchannel("A"))
                rgb_diffs=[ImageChops.multiply(ImageChops.difference(original.getchannel(ch),rebuilt.getchannel(ch)),mask) for ch in ("R","G","B")]
                if alpha_diff.getbbox() is not None or any(channel.getbbox() is not None for channel in rgb_diffs):
                    errors.append(rel+"/"+base+"/"+name+": visible pixels differ")
                checked_frames += 1
            checked_atlases += 1
            old_area=old_img.width*old_img.height; new_area=new_img.width*new_img.height
            old_bytes=os.path.getsize(src_png); new_bytes=os.path.getsize(out_png)
            total_old += old_area*4; total_new += new_area*4
            total_old_png += old_bytes; total_new_png += new_bytes
            if new_area < old_area:
                recommendations.append({"atlas":rel+"/"+base,"frames":len(old_frames),"old":[old_img.width,old_img.height],"new":[new_img.width,new_img.height],"memory_reduction_pct":round((1-new_area/old_area)*100,1),"png_reduction_pct":round((1-new_bytes/old_bytes)*100,1)})
    report={
        "schema":"aracatexas.optimized-atlas-validation","version":1,
        "atlases_checked":checked_atlases,"frames_checked":checked_frames,
        "visible_pixels_exact":len(errors)==0,"errors":errors[:50],
        "before_rgba_mib":round(total_old/1048576,2),
        "after_rgba_mib":round(total_new/1048576,2),
        "rgba_reduction_pct":round((1-total_new/total_old)*100,1) if total_old else 0,
        "before_png_mib":round(total_old_png/1048576,2),
        "after_png_mib":round(total_new_png/1048576,2),
        "png_reduction_pct":round((1-total_new_png/total_old_png)*100,1) if total_old_png else 0,
        "recommended_only_when_texture_area_shrinks":recommendations
    }
    out=os.path.join(OPT,"validation-report.json")
    with open(out,"w",encoding="utf-8") as f: json.dump(report,f,ensure_ascii=False,indent=2)
    print(json.dumps(report,ensure_ascii=False))
    if errors: raise SystemExit(1)

if __name__=="__main__": main()\n
