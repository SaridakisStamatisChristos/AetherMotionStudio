"""Reviewed News Package image-only duotone preparation; no upstream tools run."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image

if __name__ == "__main__":
    source, output = map(Path, sys.argv[1:])
    output.mkdir(parents=True, exist_ok=True)
    for name in ("datacenter", "wafer"):
        g = np.asarray(Image.open(source / f"plate_{name}.jpg").convert("L"), float)
        lo, hi = np.percentile(g, .5), np.percentile(g, 99.6)
        g = np.clip((g - lo) / max(1, hi - lo), 0, 1) ** 1.05
        g = g * g * (3 - 2 * g) * .35 + g * .65
        g = 8 / 255 + g * (232 - 8) / 255
        shadow, light = np.array([14, 16, 19.]), np.array([236, 231, 216.])
        rgb = shadow[None, None] + (light - shadow)[None, None] * g[..., None]
        Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(output / f"plate_{name}.jpg", quality=92)
