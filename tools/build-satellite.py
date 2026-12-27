"""Crop a real Sentinel-2 true-colour image for the city introduction.

Requires rasterio, numpy and Pillow. Reads only the needed part of the public COG.
"""
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import reproject, Resampling, transform_bounds
from rasterio.windows import from_bounds as window_from_bounds
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
LAT, LON = -17.783113432394256, -63.180403122295616
METRES_PER_DEGREE = math.pi / 180 * 6371000
EAST_SCALE = METRES_PER_DEGREE * math.cos(math.radians(LAT))
WIDTH, HEIGHT, RESOLUTION = 40000, 32000, 10
URL = ("https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/"
       "20/K/MF/2026/9/S2C_20KMF_20260903_0_L2A/TCI.tif")
bounds = (LON-WIDTH/2/EAST_SCALE, LAT-HEIGHT/2/METRES_PER_DEGREE,
          LON+WIDTH/2/EAST_SCALE, LAT+HEIGHT/2/METRES_PER_DEGREE)
width, height = WIDTH//RESOLUTION, HEIGHT//RESOLUTION
destination = np.zeros((3, height, width), dtype=np.uint8)

with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="60"):
    with rasterio.open(URL) as source:
        projected = transform_bounds("EPSG:4326", source.crs, *bounds, densify_pts=21)
        window = window_from_bounds(*projected, transform=source.transform)
        window = window.round_offsets().round_lengths()
        pixels = source.read(window=window)
        for band in range(3):
            reproject(pixels[band], destination[band],
                      src_transform=source.window_transform(window), src_crs=source.crs,
                      dst_transform=from_bounds(*bounds, width, height), dst_crs="EPSG:4326",
                      resampling=Resampling.bilinear)

image = Image.fromarray(destination.transpose(1, 2, 0), "RGB")
image.save(ROOT / "assets" / "santa-cruz-sentinel.jpg", quality=92, subsampling=0, optimize=True)
metadata = {"source": URL, "scene": "S2C_20KMF_20260903_0_L2A",
            "date": "2026-09-03", "origin": [LAT, LON], "bounds": bounds,
            "widthMetres": WIDTH, "heightMetres": HEIGHT, "resolutionMetres": RESOLUTION,
            "attribution": "Contains modified Copernicus Sentinel data 2026"}
(ROOT / "assets" / "santa-cruz-sentinel.json").write_text(
    json.dumps(metadata, indent=2), encoding="utf-8")
