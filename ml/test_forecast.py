import csv
import unittest
from pathlib import Path

from predict import run

CSV = Path(__file__).resolve().parents[1] / 'examples' / 'kitchen-history.csv'


def rows():
    with CSV.open() as f:
        return [
            dict(day=r['day'], prepared=int(r['prepared']), consumed=int(r['consumed']),
                 footfall=int(r['footfall']), rain_mm=float(r['rain_mm']),
                 event_scale=float(r['event_scale']), holiday=bool(int(r['holiday'])), synthetic=True)
            for r in csv.DictReader(f)
        ]


INPUT = dict(day='2026-12-15', planned=280, footfall=210, rain_mm=4,
             event_scale=1.2, holiday=False)


class ForecastTest(unittest.TestCase):
    def test_original_dataset(self):
        history = rows()
        result = run(dict(history=history, input=INPUT))
        self.assertEqual(len(history), 90)
        self.assertEqual(result['version'], 'daily-consumption-v3')
        self.assertEqual(result['model'], 'Gradient boosting')
        self.assertEqual(result['split'], dict(training=58, selection=18, untouched_test=14))
        self.assertEqual(len(result['features']), 9)
        self.assertEqual(result['predicted_consumption'] + result['predicted_surplus'], INPUT['planned'])
        self.assertTrue(result['synthetic'])
        self.assertLessEqual(result['low'], result['predicted_surplus'])
        self.assertGreaterEqual(result['high'], result['predicted_surplus'])
        self.assertNotEqual(run(dict(history=history, input={**INPUT, 'footfall': 140}))['predicted_surplus'],
                            result['predicted_surplus'])

    def test_sparse_history(self):
        self.assertFalse(run(dict(history=rows()[:13], input=INPUT))['available'])
        self.assertEqual(run(dict(history=rows()[:30], input=INPUT))['model'], 'Same-weekday baseline')

    def test_no_future_leakage(self):
        history = rows()
        future = {**history[-1], 'day': INPUT['day'], 'prepared': 100, 'consumed': 100}
        self.assertEqual(run(dict(history=history, input=INPUT)),
                         run(dict(history=history + [future], input=INPUT)))

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            run(dict(history=rows(), input={**INPUT, 'planned': -1}))
        with self.assertRaises(ValueError):
            run(dict(history=rows() + [rows()[0]], input=INPUT))


if __name__ == '__main__':
    unittest.main()
