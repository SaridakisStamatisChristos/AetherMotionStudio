"""The new declared 2D mode preserves every legacy 3D difference gate."""
import copy
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

HAVE = bool(importlib.util.find_spec('numpy'))


@unittest.skipUnless(HAVE, 'comparison needs numpy')
class Shared2DComparison(unittest.TestCase):
    def scene(self, backend):
        p = json.loads((Path(__file__).resolve().parents[1] / 'examples/lemo01-bauhaus-area.json').read_text(encoding='utf-8'))
        for s in p['shots']:
            s['backend'] = backend
        return p

    def test_only_declared_opaque_compositions_qualify(self):
        from compare_release import shared_2d_scene
        self.assertTrue(shared_2d_scene(self.scene('cpu')))
        for change in (lambda p: p.update(renderProfile='cinematic-v1'),
                       lambda p: p.update(cinematic={}),
                       lambda p: p['shots'][0].update(assets=[{'id': 'hidden'}]),
                       lambda p: p['shots'][0].update(scene3d={}),
                       lambda p: p['shots'][0].update(layers='topic-v4'),
                       lambda p: p['shots'][0]['composition'].update(region='upper'),
                       lambda p: p['shots'][0]['composition'].update(theme='paper-v1')):
            p = self.scene('cpu')
            change(p)
            self.assertFalse(shared_2d_scene(p))

    def run_compare(self, shared, delta=0, identical_hash=False):
        import numpy as np
        import compare_release as c
        with tempfile.TemporaryDirectory() as folder:
            a, b = Path(folder) / 'cpu', Path(folder) / 'three'
            for p in (a, b):
                p.mkdir()
                (p / 'film.mp4').write_bytes(b'fixture')
            def load(p, name):
                return {'scene.json': self.scene(p.name),
                        'timeline.json': {'shots': [{'id': 'seed', 'startFrame': 0, 'endFrame': 90}]},
                        'probe.json': {'streams': [{'codec_type': 'video', 'width': 1080, 'height': 1920, 'nb_frames': '90', 'codec_name': 'h264', 'r_frame_rate': '30/1'}, {'codec_type': 'audio', 'codec_name': 'aac'}], 'format': {'duration': '3'}},
                        'render-timing.json': {'backend': p.name, 'renderSeconds': 1, 'gl': None},
                        'quality-report.json': {'errors': 0, 'warnings': 0, 'status': 'pass'}}[name]
            base = np.tile(np.arange(180, dtype=float), (320, 1))
            frame = np.stack([base, base, base], axis=2)
            with patch.object(c, 'check_shared', return_value=(90, {'mix.wav': 'pinned'}, True)), \
                 patch.object(c, 'load', side_effect=load), \
                 patch.object(c, 'sha', side_effect=lambda p: 'same' if identical_hash else str(p)), \
                 patch.object(c, 'frame', side_effect=lambda p, *args: frame + (delta if p == b else 0)):
                return c.compare(a, b, shared2d=shared)

    def test_shared_2d_accepts_pixel_parity_including_identical_encoded_output(self):
        report = self.run_compare(True, identical_hash=True)
        self.assertEqual(report['status'], 'pass')
        self.assertEqual(report['mode'], 'shared-2d')

    def test_shared_2d_refuses_picture_mismatch(self):
        with self.assertRaisesRegex(AssertionError, 'picture parity'):
            self.run_compare(True, delta=10)

    def test_legacy_difference_and_encoded_hash_assertions_remain_binding(self):
        with self.assertRaisesRegex(AssertionError, 'no meaningful sampled backend difference'):
            self.run_compare(False)
        with self.assertRaisesRegex(AssertionError, 'unexpected identical encoded film'):
            self.run_compare(False, identical_hash=True)
        self.assertEqual(self.run_compare(False, delta=10)['status'], 'pass')

    def test_flag_is_explicit(self):
        import compare_release as c
        seen = []
        with tempfile.TemporaryDirectory() as folder:
            c.main([folder, folder, str(Path(folder) / 'c.json'), '--shared-2d'], run=lambda a, b, **flags: seen.append(flags) or {'frames': 90})
        self.assertEqual(seen, [{'profiles': False, 'shared2d': True}])
