"""Pure adapter guards run in CI; waveform checks need the optional pinned source and release venv."""
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

import lemo_sfx

HAVE = all(importlib.util.find_spec(name) for name in ('numpy', 'scipy', 'soundfile'))
SOURCE = lemo_sfx.ROOT / 'node_modules/.cache/aether-lemo-opuscar/core/audio/sfx.py'


class LemoGuardTest(unittest.TestCase):
    def test_unknown_effects_never_import(self):
        for value in ('__dict__', '../pop', 'radio', '', None):
            with self.assertRaisesRegex(ValueError, 'Unknown LEMO'):
                lemo_sfx.generate(value)

    def test_missing_and_corrupt_source_fail_before_execution(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            data = b'raise RuntimeError("MUST NOT EXECUTE")\n'
            entry = {'path': 'core/audio/sfx.py', 'bytes': len(data), 'gitBlob': '0' * 40}
            (root / 'lemo-lock.json').write_text(json.dumps({'files': [entry]}), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'dependency missing'):
                lemo_sfx.load_sfx(root)
            target = root / 'node_modules/.cache/aether-lemo-opuscar/core/audio/sfx.py'
            target.parent.mkdir(parents=True)
            target.write_bytes(data)
            with self.assertRaisesRegex(ValueError, 'checksum mismatch'):
                lemo_sfx.load_sfx(root)


@unittest.skipUnless(HAVE and SOURCE.is_file(), 'optional LEMO source + release numpy/scipy/soundfile required')
class LemoWaveformTest(unittest.TestCase):
    def test_effect_tails_are_never_silently_truncated(self):
        values, _ = lemo_sfx.fitted_effect('ding', 76800)
        self.assertEqual(len(values), 76800)
        for count in (76799, 0, -1, True):
            with self.assertRaisesRegex(ValueError, 'no tail truncation'):
                lemo_sfx.fitted_effect('ding', count)

    def test_every_effect_has_finite_bounded_48khz_waveform(self):
        import numpy as np
        for effect in lemo_sfx.EFFECTS:
            with self.subTest(effect=effect):
                values, report = lemo_sfx.generate(effect)
                self.assertEqual(report['sampleRate'], 48000)
                self.assertEqual(report['samples'], len(values))
                self.assertTrue(np.isfinite(values).all())
                self.assertGreater(report['peak'], .1)
                self.assertLessEqual(report['peak'], 1.00001)
                self.assertLessEqual(len(values), 96000)

    def test_rng_is_independent_of_previous_effect_requests(self):
        import numpy as np
        for name in lemo_sfx.EFFECTS:
            a, ra = lemo_sfx.generate(name)
            lemo_sfx.generate('crash')
            b, rb = lemo_sfx.generate(name)
            self.assertTrue(np.array_equal(a, b), name)
            self.assertEqual(ra['pcmSha256'], rb['pcmSha256'])

    def test_wav_round_trip(self):
        import soundfile as sf
        values, report = lemo_sfx.generate('whoosh')
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder) / 'effect.wav'
            sf.write(target, values, report['sampleRate'], subtype='PCM_16')
            decoded, rate = sf.read(target)
            self.assertEqual(rate, 48000)
            self.assertEqual(len(decoded), report['samples'])


if __name__ == '__main__':
    unittest.main()
