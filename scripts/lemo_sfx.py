"""Optional LEMO sound-effect adapter. Uses the release venv; no voice service or model.

python scripts/lemo_sfx.py --effect whoosh --out out/lemo-whoosh.wav
All effects: --effect all. Outputs are refused if they already exist.
"""
import argparse
import hashlib
import importlib.metadata
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EFFECTS = ('click', 'clack', 'crash', 'whoosh', 'creak', 'thump', 'step', 'ding', 'pop', 'quindar', 'rumble', 'ignite', 'roar', 'heartbeat')


def load_sfx(root=ROOT):
    lock = json.loads((root / 'lemo-lock.json').read_text(encoding='utf-8'))
    entry = next(f for f in lock['files'] if f['path'] == 'core/audio/sfx.py')
    file = root / 'node_modules/.cache/aether-lemo-opuscar/core/audio/sfx.py'
    if not file.is_file():
        raise ValueError('LEMO dependency missing; run npm run lemo:setup')
    base = root.resolve()
    for part in file.relative_to(root).parts:
        base = base / part
        if base.is_symlink():
            raise ValueError('LEMO cache contains a symlink')
    data = file.read_bytes()
    digest = hashlib.sha1(b'blob ' + str(len(data)).encode('ascii') + b'\0' + data).hexdigest()
    if len(data) != entry['bytes'] or digest != entry['gitBlob']:
        raise ValueError('LEMO checksum mismatch: core/audio/sfx.py')
    for name in ('numpy', 'scipy', 'soundfile'):
        if importlib.metadata.version(name) != lock['hostDependencies'][name]:
            raise ValueError('LEMO Python dependency drift: ' + name)
    # Execute verified bytes directly: ignore any stale or substituted .pyc. A fresh module per call resets
    # upstream's seeded RNG (7), so sound generation never depends on which effect was requested before it.
    spec = importlib.util.spec_from_file_location('aether_lemo_sfx', file)
    module = importlib.util.module_from_spec(spec)
    exec(compile(data, str(file), 'exec'), module.__dict__)
    return module, lock


def generate(effect, root=ROOT):
    if effect not in EFFECTS:
        raise ValueError('Unknown LEMO effect: ' + str(effect))
    module, lock = load_sfx(root)
    import numpy as np
    values = getattr(module, effect)(.8) if effect == 'roar' else getattr(module, effect)()
    values = np.asarray(values, dtype=np.float32)
    if values.ndim != 1 or not 1 <= len(values) <= 48000 * 2 or not np.isfinite(values).all():
        raise ValueError('Invalid LEMO waveform')
    peak = float(np.max(np.abs(values)))
    if not 0 < peak <= 1.00001:
        raise ValueError('LEMO waveform out of bounds')
    return values, {'source': lock['repository'], 'commit': lock['commit'], 'effect': effect,
                    'sampleRate': module.SR, 'samples': len(values), 'peak': peak,
                    'pcmSha256': hashlib.sha256(values.tobytes()).hexdigest(),
                    'dependencies': {n: importlib.metadata.version(n) for n in ('numpy', 'scipy', 'soundfile')}}


def fitted_effect(effect, available_samples, root=ROOT):
    values, report = generate(effect, root)
    if not isinstance(available_samples, int) or isinstance(available_samples, bool) or available_samples < len(values):
        raise ValueError('LEMO effect does not fit its shot; move the cue or lengthen the shot (no tail truncation)')
    return values, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--effect', choices=(*EFFECTS, 'all'), required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    effects = EFFECTS if args.effect == 'all' else (args.effect,)
    targets = [args.out / (name + '.wav') if args.effect == 'all' else args.out for name in effects]
    for target in targets:
        if target.suffix.lower() != '.wav' or target.exists() or target.with_suffix('.json').exists():
            raise ValueError('Choose a new WAV output: ' + str(target))
    for effect, target in zip(effects, targets):
        values, report = generate(effect)
        import soundfile as sf
        target.parent.mkdir(parents=True, exist_ok=True)
        sf.write(target, values, report['sampleRate'], subtype='PCM_16')
        decoded, rate = sf.read(target)
        if rate != report['sampleRate'] or len(decoded) != report['samples']:
            raise ValueError('LEMO WAV round-trip failed')
        report['wavSha256'] = hashlib.sha256(target.read_bytes()).hexdigest()
        target.with_suffix('.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
        print(str(target), report['samples'], 'samples @', rate)


if __name__ == '__main__':
    main()
