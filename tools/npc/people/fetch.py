#!/usr/bin/env python3
"""Step 0 of the pedestrian pack: download the people and clips named in cast.json from the official Microsoft Rocketbox repository (MIT).

    python3 tools/npc/people/fetch.py      # about 1.9 GB for the full cast, into assets/models/source/rocketbox (git-ignored); files already there are kept

Then:  blender -b --factory-startup -noaudio -P tools/npc/people/extract.py -- clips
       blender -b --factory-startup -noaudio -P tools/npc/people/extract.py -- people
       node tools/npc/people/pack.mjs            # needs tools/pipeline (npm install, bin/ktx) and ImageMagick; then bump ?v= in js/boot-assets.js
"""
import concurrent.futures, json, os, re, urllib.parse, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "../../../assets/models/source/rocketbox")
API, RAW = "https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1", "https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/"
cast = json.load(open(os.path.join(HERE, "cast.json")))
people, clips = {p["name"] for p in cast["people"]}, {c["name"] for c in cast["clips"]}


def wanted(path):
    parts = path.split("/")
    if path == "LICENSE.md":
        return True
    if path.startswith("Assets/Animations/"):
        return parts[-1].split(".")[0] in clips
    return len(parts) == 6 and parts[1] == "Avatars" and parts[3] in people and (
        parts[5] == parts[3] + ".fbx" if parts[4] == "Export" else bool(re.search(r"(body_color|head_color|opacity_color)\.tga$", parts[5].lower())))


def get(item):
    path, size = item
    out = os.path.join(OUT, path.replace("Assets/", "", 1))
    if os.path.exists(out) and os.path.getsize(out) == size:
        return 0
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with urllib.request.urlopen(RAW + urllib.parse.quote(path), timeout=60) as r, open(out + ".part", "wb") as f:
        while block := r.read(1 << 20):
            f.write(block)
    if os.path.getsize(out + ".part") != size:
        raise OSError(f"{path}: wrong size")
    os.rename(out + ".part", out)
    return size


tree = json.load(urllib.request.urlopen(API, timeout=60))["tree"]
todo = [(x["path"], x["size"]) for x in tree if x["type"] == "blob" and wanted(x["path"])]
with concurrent.futures.ThreadPoolExecutor(8) as pool:
    print(f"{len(todo)} files, {sum(pool.map(get, todo)) / 1e6:.0f} MB downloaded")
