"""Bounded reference values from allowlisted verified source model functions.

No Manim import, image/movie output, network or audio. Run after lemo:scenes check.
"""
import ast
import functools
import json
import math
from pathlib import Path
import sys
import numpy as np

if __name__ == "__main__":
    source, output = map(Path, sys.argv[1:])
    tl = json.loads((source / "timeline.json").read_text(encoding="utf-8"))
    allow = {"clamp", "seg", "ss", "eio", "eo", "lerp", "coef", "_terms", "gates", "S", "N_at", "trace", "peak", "chain", "ztween", "square_x", "tip", "cam", "dive_target"}
    tree = ast.parse((source / "film.py").read_text(encoding="utf-8"))
    functions = ast.Module(body=[n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name in allow], type_ignores=[])
    env = dict(np=np, math=math, functools=functools, TL=tl, R=200., PXS=400., X0=490., W=2 * math.pi,
               RUN=tl["run"], STOP=tl["stop"], GROW=tl["grow"], MATH=tl["mathmode"], B=tl["births"])
    exec(compile(functions, "verified-model-functions", "exec"), env)
    terms = env["_terms"]()
    env.update(TERMS=terms, NS=np.array([r[0] for r in terms], float), BS=np.array([r[1] for r in terms]), GS=np.array([r[2] for r in terms]))
    env["AS"] = 4 / (math.pi * env["NS"])
    points = []
    samples = np.array([0., .1234, .499, 20.01])
    for t in (0., 10.22, 25.55, 28.8, 35.65, 40.88, 48.4):
        chain, radii = env["chain"](t)
        points.append(dict(t=t, signal=env["S"](t), count=len(radii), tip=chain[-1].tolist(), camera=list(env["cam"](t)), trace=env["trace"](samples, t).tolist()))
    output.write_text(json.dumps({"version": 1, "source": "439b98af08b04400f8fd8a8dd19cd773c0c96532", "timeline": tl, "samples": samples.tolist(), "points": points}, indent=2) + "\n", encoding="utf-8")
