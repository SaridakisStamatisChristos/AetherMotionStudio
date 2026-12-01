"""Export verified Firefly geometry, never images/films or upstream audio.

Called only by lemo-ports.mjs after all source hashes have been checked. The
analytic model is sampled at its original 60 Hz into lossless float32 chunks.
The host Canvas adapter owns rasterization; this is not a Python movie render.
"""
import gzip
import importlib.util
import json
import math
from pathlib import Path
import sys

import numpy as np


def export(source, font, output):
    source, font, output = Path(source).resolve(), Path(font).resolve(), Path(output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    sys.path.insert(0, str(source))
    spec = importlib.util.spec_from_file_location("lemo_firefly_geometry", source / "film.py")
    film = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(film)
    film.FONT = str(font)
    model = film.get_model()
    fps, duration = 60, float(film.DUR)
    index = {"version": 1, "fps": fps, "duration": duration, "stride": 7,
             "format": "float32-le-gzip", "sampling": "original analytic model at 60 Hz; linear interpolation",
             "rasterizer": "aether-canvas-points-v1", "chunks": []}
    total = math.ceil(duration * fps)
    # One-second chunks share the boundary sample, so arbitrary source time can
    # be prepared with one bounded read. No cumulative simulation state.
    for first in range(0, total, fps):
        last = min(first + fps, total)
        name = f"particles-{first // fps:03}.f32.gz"
        path = output / name
        if not path.exists():
            rows = []
            for frame in range(first, last + 1):
                t = min(frame / fps, duration)
                state = model.evaluate(t)
                pos = film.to_screen(state["pos"], state["dz"], t)
                row = np.column_stack((pos, state["lvl"], state["lum"], state["col"]))
                if not np.isfinite(row).all():
                    raise ValueError(f"Non-finite model at {t}")
                rows.append(row.astype("<f4"))
            data = np.stack(rows)
            with path.open("wb") as raw:
                with gzip.GzipFile(filename="", mode="wb", fileobj=raw, mtime=0, compresslevel=5) as stream:
                    stream.write(data.tobytes())
            print(json.dumps({"chunk": name, "points": data.shape[1], "samples": len(rows)}), flush=True)
        # Dimensions are fixed by the model, not inferred from compressed size.
        index["chunks"].append({"file": name, "first": first, "last": last})
    index["points"] = len(model.evaluate(0)["pos"])
    (output / "particles.json").write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        raise SystemExit("lemo-particles.py VERIFIED_SOURCE PINNED_FONT OUTPUT")
    export(*sys.argv[1:])
