"""Bake the two opening WebPs from public geodata. Offline authoring only.

Install numpy, scipy, Pillow and pyshp in an authoring environment, then run
python tools/opening/bake_atlas.py /path/to/download-cache assets/opening
"""
import argparse
from io import BytesIO
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen
from zipfile import ZipFile
import shutil

import numpy as np
import shapefile
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy.io import netcdf_file
from scipy.ndimage import affine_transform, gaussian_filter


NATURAL_EARTH = "https://naturalearth.s3.amazonaws.com/"
ETOPO = "https://oceanwatch.pifsc.noaa.gov/erddap/griddap/ETOPO_2022_v1_60s.nc"
VECTORS = {
    "land": "land", "minor_islands": "minor_islands", "lakes": "lakes",
    "rivers": "rivers_lake_centerlines", "borders": "admin_0_boundary_lines_land",
    "rivers_europe": "rivers_europe", "lakes_europe": "lakes_europe",
    "glaciated_areas": "glaciated_areas", "urban_areas": "urban_areas",
}
PRINTS = [
    ("atlas", "wide", (-137, -65, 62, 85), (5120, 3086), 2),
    ("isles", "uk", (-30, 44, 12, 63), (4096, 1480), 1),
]


def cached(directory, name, url):
    path = directory / name
    if not path.is_file():
        partial = path.with_suffix(".part")
        with urlopen(url, timeout=180) as response, partial.open("wb") as file:
            shutil.copyfileobj(response, file)
        partial.replace(path)
    return path


def vector_layer(directory, name):
    kind = "cultural" if name in {"borders", "urban_areas"} else "physical"
    url = f"{NATURAL_EARTH}10m_{kind}/ne_10m_{VECTORS[name]}.zip"
    with ZipFile(cached(directory, name + ".zip", url)) as archive:
        stem = next(path[:-4] for path in archive.namelist() if path.endswith(".shp"))
        return shapefile.Reader(shp=BytesIO(archive.read(stem + ".shp")),
                                dbf=BytesIO(archive.read(stem + ".dbf")))


def elevation(directory, tag, bounds, size, step):
    west, south, east, north = bounds
    tiles = []
    spacing = step / 60
    # ETOPO has cell-centred longitudes in [0, 360). Keep downloads manageable
    # and place the Greenwich seam exactly one sample after the western tile.
    width_degrees = 24 if tag == "wide" else 45
    for side, start, stop in [("west", west + 360, 360), ("east", 0, east + 1)]:
        for index, degree in enumerate(range(start, stop, width_degrees)):
            left = degree + 1 / 120
            last = 360 - spacing if side == "west" else east
            right = min(degree + width_degrees - spacing, last) + 1 / 120
            query = quote(f"z[({south}):{step}:({north})][({left:.6f}):{step}:({right:.6f})]")
            name = f"atlantic-{side}-{index}.nc" if tag == "wide" else f"uk-{side}.nc"
            with netcdf_file(cached(directory, name, f"{ETOPO}?{query}"), mmap=False) as file:
                lon = file.variables["longitude"][:].copy()
                lat = file.variables["latitude"][:].copy()
                # Reject a shifted, duplicated or incomplete grid before joining
                # the strips; a one-cell offset is visible along shaded ridges.
                if (not np.allclose(lon, np.linspace(left, right, len(lon)), rtol=0, atol=1e-6)
                        or not np.allclose(np.diff(lon), spacing)
                        or not np.allclose(lat, np.arange(len(lat)) * spacing + south + 1 / 120)
                        or not np.isclose(lat[-1], north + 1 / 120)):
                    raise ValueError(f"Unexpected ETOPO coordinates in {name}")
                if not tiles:
                    x0, y0 = lon[0] - 360, lat[-1]
                tiles.append(file.variables["z"][:].astype("f4")[::-1])
    source = np.concatenate(tiles, axis=1)
    width, height = size
    dx, dy = (east - west) / width, (north - south) / height
    return affine_transform(source, np.diag([dy / spacing, dx / spacing]),
                            [(y0 - north + dy / 2) / spacing, (west - x0 + dx / 2) / spacing],
                            output_shape=(height, width), order=1, mode="nearest")


def terrain_colors(directory, bounds, size):
    # Extract broad vegetation / aridity hues only. ETOPO supplies the relief.
    url = NATURAL_EARTH + "50m_raster/NE2_50M_SR.zip"
    with ZipFile(cached(directory, "land-cover.zip", url)) as archive:
        raster = next(name for name in archive.namelist() if name.lower().endswith(".tif"))
        with Image.open(BytesIO(archive.read(raster))) as source:
            w, h = source.size
            west, south, east, north = bounds
            box = ((west + 180) * w / 360, (90 - north) * h / 180,
                   (east + 180) * w / 360, (90 - south) * h / 180)
            colors = source.transform(size, Image.Transform.EXTENT, box, Image.Resampling.BILINEAR)
    return np.asarray(colors.convert("RGB").filter(ImageFilter.GaussianBlur(4)))


def intersects(box, bounds):
    return box[0] <= bounds[2] and box[2] >= bounds[0] and box[1] <= bounds[3] and box[3] >= bounds[1]


def feature_mask(layers, names, bounds, size, isles):
    scale = 2
    width, height = size
    west, south, east, north = bounds
    xscale, yscale = scale * width / (east - west), scale * height / (north - south)
    image = Image.new("L", (scale * width, scale * height))
    draw = ImageDraw.Draw(image)
    for name in names:
        for feature in layers[name].iterShapeRecords(bbox=bounds):
            s = feature.shape
            if not intersects(s.bbox, bounds):
                continue
            cuts = [*s.parts, len(s.points)]
            rings = []
            for start, end in zip(cuts, cuts[1:]):
                pts = np.array(s.points[start:end])
                if not intersects((*pts.min(axis=0), *pts.max(axis=0)), bounds):
                    continue
                projected = np.column_stack(((pts[:, 0] - west) * xscale, (north - pts[:, 1]) * yscale))
                path = [tuple(pair) for pair in projected]
                if s.shapeType == shapefile.POLYGON:
                    area = np.sum(pts[:-1, 0] * pts[1:, 1] - pts[1:, 0] * pts[:-1, 1])
                    rings.append((area, path))
                elif name == "borders":
                    draw.line(path, fill=230, width=scale * 2)
                else:
                    attrs = feature.record.as_dict()
                    rank = attrs["scalerank"]
                    if "centerline" in attrs["featurecla"].lower() or rank > (12 if isles else 8):
                        continue
                    weight = max(.8, 3.7 - .28 * rank)
                    draw.line(path, fill=max(115, 235 - 10 * rank), width=round(scale * weight))
            for area, path in sorted(rings, key=lambda ring: -abs(ring[0])):
                draw.polygon(path, fill=255 if area < 0 else 0)
    return image.resize(size, Image.Resampling.LANCZOS)


def hillshade(z, bounds, blur, gain):
    height, width = z.shape
    west, south, east, north = bounds
    degrees = (north - south) / height
    metres_y = 111200 * degrees
    lat = north - (np.arange(height, dtype="f4") + .5) * degrees
    metres_x = 111200 * (east - west) / width * np.cos(np.deg2rad(lat[:, None]))
    dy, dx = np.gradient(gaussian_filter(z, blur))
    dx *= gain / metres_x
    dy *= gain / metres_y
    # Fixed upper-left light, normalized so flat ground has zero change.
    return (.76 * dx + .47 * dy + .45) / np.sqrt(1 + dx * dx + dy * dy) - .45


def palette(z, stops, modulation):
    levels, colors = zip(*stops)
    channels = [np.interp(z, levels, ramp) + modulation for ramp in zip(*colors)]
    return Image.fromarray(np.stack([np.clip(c, 0, 255).astype("uint8") for c in channels], axis=-1))


def printed_map(directory, layers, name, tag, bounds, size, step):
    isles = name == "isles"
    z = elevation(directory, tag, bounds, size, step)
    land = feature_mask(layers, ["land", "minor_islands"], bounds, size, isles)
    lakes = feature_mask(layers, ["lakes", "lakes_europe"] if isles else ["lakes"], bounds, size, isles)
    ice = feature_mask(layers, ["glaciated_areas"], bounds, size, isles)
    borders = feature_mask(layers, ["borders"], bounds, size, isles)
    rivers = feature_mask(layers, ["rivers", "rivers_europe"] if isles else ["rivers"], bounds, size, isles)
    urban = feature_mask(layers, ["urban_areas"], bounds, size, isles)
    land_z, sea_z = np.maximum(z, 0), np.minimum(z, 0)
    local = hillshade(land_z, bounds, 1.0, 12)
    broad = hillshade(land_z, bounds, 4.0, 19)
    light = np.clip(44 * local + 30 * broad, -54, 34)
    land_print = palette(land_z, [
        (0, (232, 238, 222)), (180, (217, 231, 209)), (600, (192, 214, 185)),
        (1400, (172, 197, 168)), (2500, (183, 195, 174)), (4300, (214, 216, 201)),
        (6000, (237, 240, 230)),
    ], light)
    cover = terrain_colors(directory, bounds, size).astype("f4")
    # The difference distinguishes arid land from forest without baking in a second sun.
    warm = np.clip((cover[..., 0] - cover[..., 2] - 25) / 65, -0.33, 1)
    canopy = np.clip((175 - cover[..., 0]) / 100, 0, 1)
    earth = np.asarray(land_print).astype("f4")
    earth += warm[..., None] * np.array([18, 4, -10], dtype="f4")
    earth += canopy[..., None] * np.array([-19, -7, -12], dtype="f4")
    land_print = Image.fromarray(np.clip(earth, 0, 255).astype("uint8"))
    glacier = palette(land_z, [(0, (230, 242, 241)), (4000, (245, 249, 247))], light * .65)
    land_print.paste(glacier, mask=ice)
    land_print.paste((187, 178, 169), mask=urban.point(lambda n: round(n * .48)))
    # Mark the shelf break and the continental slope with two fine isobaths.
    # Width follows the local depth gradient, measured in metres per texel.
    depth = gaussian_filter(sea_z, 2.3)
    dy, dx = np.gradient(depth)
    contour_width = np.maximum(1, np.hypot(dx, dy) * 1.3)
    isobaths = sum(np.clip(1 - abs(depth + level) / contour_width, 0, 1) for level in (200, 2000))
    sea_light = hillshade(sea_z, bounds, 1.7, 8) * 21 - 8 * isobaths
    ocean_print = palette(sea_z, [
        (-8000, (149, 195, 217)), (-5500, (163, 207, 226)), (-3800, (170, 215, 231)),
        (-2000, (178, 218, 232)), (-600, (184, 222, 234)), (-180, (192, 226, 234)),
        (-35, (201, 232, 237)), (0, (207, 235, 238)),
    ], sea_light)
    # Shoreline ink follows the union of all land polygons, so source tile edges never print.
    coast = ImageChops.subtract(land.filter(ImageFilter.MaxFilter(3)), land.filter(ImageFilter.MinFilter(3)))
    paper = Image.composite(land_print, ocean_print, land)
    paper.paste((139, 173, 168), mask=coast.point(lambda n: round(n * .55)))
    paper.paste((123, 131, 116), mask=ImageChops.multiply(land, borders).point(lambda n: round(n * .43)))
    paper.paste((100, 163, 183), mask=ImageChops.multiply(land, rivers).point(lambda n: round(n * .82)))
    paper.paste((172, 211, 225), mask=lakes)
    return paper


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    args.output.mkdir(parents=True, exist_ok=True)
    layers = {name: vector_layer(args.cache, name) for name in VECTORS}
    for spec in PRINTS:
        paper = printed_map(args.cache, layers, *spec)
        path = args.output / (spec[0] + ".webp")
        paper.save(path, quality=91, method=6)
        print(path, path.stat().st_size, flush=True)


if __name__ == "__main__":
    main()
