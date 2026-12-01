"""Export only the reviewed, pinned City Symphony declarative shot list."""
import importlib.util
import json
from pathlib import Path
import sys

if __name__ == "__main__":
    source, output = map(lambda x: Path(x).resolve(), sys.argv[1:])
    sys.path.insert(0, str(source))
    spec = importlib.util.spec_from_file_location("lemo_city_shots", source / "shots.py")
    shots = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(shots)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps({"version": 1, "shots": shots.SHOTS, "clips": shots.CLIPS, "videoSources": shots.V,
                                 "grid": shots.GRID_STAGES, "flashSources": shots.FLASH_SRC,
                                 "flashLengths": shots.FLASH_LEN}, indent=2) + "\n", encoding="utf-8")
